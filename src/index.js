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
import { polls } from "./state/polls.js";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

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
client.once(Events.ClientReady, (c) => {
  console.log(`✅ 로그인 완료: ${c.user.tag}`);
});

// ===== 명령어 실행 처리 =====
client.on(Events.InteractionCreate, async (interaction) => {
  // Slash Command (채팅 입력)
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(error);

      const errorMsg = "⚠️ 명령어 실행 중 오류가 발생했습니다.";

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: errorMsg, ephemeral: true });
      } else {
        await interaction.reply({ content: errorMsg, ephemeral: true });
      }
    }
  }

  // Button Interaction (버튼 클릭)
  else if (interaction.isButton()) {
    // 투표 Map에서 찾기
    const poll = [...polls.values()].find(
      (p) => p.message.id === interaction.message.id
    );
    if (!poll || !poll.active)
      return interaction.reply({
        content: "🛑 이 투표는 이미 종료되었습니다.",
        ephemeral: true,
      });

    const user = interaction.user.displayName;
    const selectedId = interaction.customId;

    // 모든 옵션에서 유저 제거 후 선택한 곳에 추가
    Object.values(poll.options).forEach((opt) => opt.voters.delete(user));
    poll.options[selectedId].voters.add(user);

    const totalVotes = Object.values(poll.options).reduce(
      (sum, o) => sum + o.voters.size,
      0
    );

    const resultText = Object.values(poll.options)
      .map((opt) => {
        const percent = totalVotes
          ? Math.round((opt.voters.size / totalVotes) * 100)
          : 0;
        const bar = "🟩".repeat(percent / 10) + "⬜".repeat(10 - percent / 10);
        const voters = [...opt.voters].join(", ") || "-";
        return `**${opt.label} (${opt.voters.size}명 / ${percent}%)**\n${bar}\n👥 ${voters}`;
      })
      .join("\n\n");

    const embed = new EmbedBuilder()
      .setTitle("🗳️ " + poll.question)
      .setColor(0x5865f2)
      .setDescription(resultText)
      .setFooter({ text: `총 ${totalVotes}명 참여` });

    await interaction.update({ embeds: [embed] });
  }
});

client.login(process.env.DISCORD_TOKEN);
