import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ButtonBuilder,
  ActionRowBuilder,
  ButtonStyle,
  Events,
} from "discord.js";
import "dotenv/config";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// 서버별 투표 저장소
const polls = new Map();
function parseDuration(input) {
  if (!input) return 1 * 60 * 60 * 1000; // 기본 1시간
  const match = input.match(/^(\d+)(s|m|h)$/);
  if (!match) return 1 * 60 * 60 * 1000;
  const value = parseInt(match[1]);
  const unit = match[2];
  if (unit === "s") return value * 1000;
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  return 1 * 60 * 60 * 1000;
}

client.once(Events.ClientReady, () => {
  console.log(`✅ 로그인 완료: ${client.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() && !interaction.isButton()) return;

  // ---------------------------
  // /poll-create 명령어
  // ---------------------------
  if (interaction.commandName === "poll-create") {
    const question = interaction.options.getString("question");
    const optionsInput = interaction.options.getString("options");
    const optionLabels = optionsInput.split(",").map((o) => o.trim());
    const durationInput = interaction.options.getString("duration") || "5m";
    const durationMs = parseDuration(durationInput);

    const guildId = interaction.guildId;
    const pollOptions = {};
    const buttons = [];

    optionLabels.forEach((label, i) => {
      const id = `opt_${i}`;
      pollOptions[id] = { label, voters: new Set() };

      const buttonStyles = [
        ButtonStyle.Primary,
        ButtonStyle.Danger,
        ButtonStyle.Success,
        ButtonStyle.Secondary,
      ];

      buttons.push(
        new ButtonBuilder()
          .setCustomId(id)
          .setLabel(label)
          .setStyle(buttonStyles[i % buttonStyles.length])
      );
    });

    const row = new ActionRowBuilder().addComponents(buttons);

    const endTime = Date.now() + durationMs;
    const endTimeString = new Date(endTime).toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const embed = new EmbedBuilder()
      .setAuthor({
        name: `${interaction.user.displayName} 님이 투표를 만들었어요!`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTitle("🗳️   " + question)
      .setColor(0x5865f2)
      .setThumbnail("https://i.imgur.com/lSHO6Ib.png")
      .setDescription(
        `⏰  **투표 종료 예정:** ${endTimeString}\n\n👇🏻버튼을 눌러 투표하세요!`
      )
      .setTimestamp();

    const message = await interaction.reply({
      embeds: [embed],
      components: [row],
      fetchReply: true,
    });

    // ====== Map에 저장 ======
    if (!polls.has(guildId)) polls.set(guildId, {});
    polls.get(guildId)[message.id] = {
      question,
      options: pollOptions,
      endTime,
      active: true,
      message,
    };

    // ====== 자동 종료 예약 ======
    setTimeout(async () => {
      const poll = polls.get(guildId)?.[message.id];
      if (!poll || !poll.active) return; // 이미 종료됨

      poll.active = false;

      const disabledRow = new ActionRowBuilder().addComponents(
        message.components[0].components.map((btn) =>
          ButtonBuilder.from(btn).setDisabled(true)
        )
      );

      const closedEmbed = EmbedBuilder.from(message.embeds[0])
        .setColor(0x808080)
        .setFooter({ text: `🛑 투표가 종료되었습니다.` });

      await message.edit({ embeds: [closedEmbed], components: [disabledRow] });
    }, durationMs);
  }

  // ---------------------------
  // 버튼 클릭 시 투표 처리
  // ---------------------------
  if (interaction.isButton()) {
    const guildId = interaction.guildId;
    const pollSet = polls.get(guildId);
    if (!pollSet) return;

    const messageId = interaction.message.id;
    const poll = pollSet[messageId];
    if (!poll) return;
    if (!poll.active)
      return interaction.reply({
        content: "🛑 이 투표는 이미 종료되었습니다.",
        ephemeral: true,
      });

    const user = interaction.user.displayName;
    const selectedId = interaction.customId;

    // 모든 옵션에서 유저 제거 후 선택한 곳에 추가
    Object.values(poll.options).forEach((opt) => opt.voters.delete(user));
    poll.options[selectedId].voters.add(user);

    // 퍼센트 계산
    const totalVotes = Object.values(poll.options).reduce(
      (sum, o) => sum + o.voters.size,
      0
    );

    const resultText = Object.entries(poll.options)
      .map(([id, opt]) => {
        const percent = totalVotes
          ? Math.round((opt.voters.size / totalVotes) * 100)
          : 0;
        const bar = "🟩".repeat(percent / 10) + "⬜".repeat(10 - percent / 10);
        const voters = [...opt.voters].join(", ") || "-";
        return `**${opt.label} (${opt.voters.size}명 / ${percent}%)**\n${bar}\n👥 ${voters}`;
      })
      .join("\n\n\n");

    const embed = new EmbedBuilder()
      .setTitle("🗳️   " + poll.question)
      .setColor("#00A8FF")
      .setDescription(resultText)
      .setFooter({ text: `총 ${totalVotes}명 참여` });

    await interaction.update({ embeds: [embed] });
  }
});

client.login(process.env.DISCORD_TOKEN);
