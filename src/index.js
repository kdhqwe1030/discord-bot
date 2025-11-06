import fs from "fs";
import path from "path";
import {
  Client,
  Collection,
  GatewayIntentBits,
  Events,
  EmbedBuilder,
} from "discord.js";
import "dotenv/config";
import { supabase } from "./lib/supabaseClient.js";

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

// 명령어 등록용 컬렉션
client.commands = new Collection();

// ===== 명령어 자동 로드 =====
const foldersPath = path.join(process.cwd(), "src/commands");
const commandFolders = fs.readdirSync(foldersPath);

for (const folder of commandFolders) {
  const commandsPath = path.join(foldersPath, folder);
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = (await import(`file://${filePath}`)).default;
    if ("data" in command && "execute" in command) {
      client.commands.set(command.data.name, command);
    } else {
      console.warn(
        `[⚠️] ${filePath} 명령어는 data 또는 execute 속성이 없습니다.`
      );
    }
  }
}

// ===== 봇 실행 =====
client.once(Events.ClientReady, async (c) => {
  console.log(`✅ 로그인 완료: ${c.user.tag}`);
});

// ===== 명령어 실행 처리 =====
client.on(Events.InteractionCreate, async (interaction) => {
  // Slash Command 처리
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(error);
      const errorMsg = "⚠️ 명령어 실행 중 오류가 발생했습니다.";

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: errorMsg, flags: 64 });
      } else {
        await interaction.reply({ content: errorMsg, flags: 64 });
      }
    }
  }

  // 버튼 클릭 처리 (투표)
  else if (interaction.isButton()) {
    const selectedOptionId = interaction.customId;
    const messageId = interaction.message.id;

    //투표 정보 조회
    const { data: poll, error: pollError } = await supabase
      .from("polls")
      .select("id, title, is_active, end_time")
      .eq("message_id", messageId)
      .single();

    if (pollError || !poll) {
      console.error("❌ Poll fetch error:", pollError);
      return interaction.reply({
        content: "⚠️ 투표 정보를 찾을 수 없습니다.",
        flags: 64,
      });
    }

    // 종료된 투표인지 확인
    if (!poll.is_active) {
      return interaction.reply({
        content: "🛑 이 투표는 이미 종료되었습니다.",
        flags: 64,
      });
    }

    // 선택된 항목 조회
    const { data: option, error: optionError } = await supabase
      .from("poll_options")
      .select("id, label, poll_id")
      .eq("id", selectedOptionId)
      .single();

    if (optionError || !option) {
      console.error("❌ Option fetch error:", optionError);
      return interaction.reply({
        content: "⚠️ 유효하지 않은 투표 항목입니다.",
        flags: 64,
      });
    }

    // 기존 투표 삭제 후 새 투표 추가
    await supabase
      .from("votes")
      .delete()
      .eq("poll_id", poll.id)
      .eq("user_id", interaction.user.id);

    const { error: voteError } = await supabase.from("votes").insert([
      {
        poll_id: poll.id,
        option_id: selectedOptionId,
        user_id: interaction.user.id,
        user_name: interaction.user.globalName || interaction.user.username,
      },
    ]);

    if (voteError) {
      console.error("❌ Vote insert error:", voteError);
      return interaction.reply({
        content: "⚠️ 투표 처리 중 오류가 발생했습니다.",
        flags: 64,
      });
    }

    // 전체 투표 현황 조회
    const { data: allVotes, error: allVotesError } = await supabase
      .from("votes")
      .select("option_id, user_id, user_name")
      .eq("poll_id", poll.id);

    if (allVotesError) {
      console.error("❌ Votes fetch error:", allVotesError);
      return interaction.reply({
        content: "⚠️ 결과 집계 중 오류가 발생했습니다.",
        flags: 64,
      });
    }

    // 옵션 목록 조회
    const { data: options } = await supabase
      .from("poll_options")
      .select("id, label")
      .eq("poll_id", poll.id);

    //옵션별 투표자 목록 구성
    const groupedVotes = {};
    for (const opt of options) groupedVotes[opt.id] = [];

    for (const v of allVotes) {
      groupedVotes[v.option_id].push({
        id: v.user_id,
        name: v.user_name,
      });
    }

    // 참여자 이름을 Discord에서 조회
    const fetchUsernames = async (userIds, guild) => {
      const results = await Promise.all(
        userIds.map(async (id) => {
          try {
            const member = await guild.members.fetch(id).catch(() => null);
            if (member) return member.displayName || member.user.username;

            const user = await client.users.fetch(id).catch(() => null);
            return user?.username || "Unknown";
          } catch {
            return "Unknown";
          }
        })
      );
      return results;
    };

    //임베드 구성
    const totalVotes = allVotes.length;
    const parts = [];

    for (const opt of options) {
      const voters = groupedVotes[opt.id] || [];
      const count = voters.length;
      const percent = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
      const bar = "🟩".repeat(percent / 10) + "⬜".repeat(10 - percent / 10);

      // 참여자 이름 조회
      const voterNames = voters.map((v) => v.name || "Unknown");
      const voterList = voterNames.length ? voterNames.join(", ") : "-";

      parts.push(
        `**${opt.label} (${count}명 / ${percent}%)**\n${bar}\n👥 ${voterList}`
      );
    }
    const endTimeString = new Date(poll.end_time).toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const embed = new EmbedBuilder()
      .setTitle("🗳️ " + poll.title)
      .setColor(0x5865f2)
      .setDescription(parts.join("\n\n"))
      .setFooter({
        text: `\n\n⏰ 투표 종료 예정: ${endTimeString}\n총 ${totalVotes}명 참여`,
      });

    // 메시지 업데이트
    await interaction.update({ embeds: [embed] });
  }
});

client.login(process.env.DISCORD_TOKEN);
