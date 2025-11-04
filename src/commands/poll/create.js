import {
  SlashCommandBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ActionRowBuilder,
  ButtonStyle,
} from "discord.js";
import { parseDuration } from "../../utils/parseDuration.js";
import { polls } from "../../state/polls.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-create")
    .setDescription("새로운 투표를 생성합니다.")
    .addStringOption((opt) =>
      opt.setName("question").setDescription("투표 제목").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("options")
        .setDescription("콤마(,)로 구분된 선택지 예: 피자,치킨,초밥")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("duration")
        .setDescription("투표 유지 시간 (예: 5m, 10m, 1h)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const question = interaction.options.getString("question");
    const optionsInput = interaction.options.getString("options");
    const durationInput = interaction.options.getString("duration") || "5m";
    const durationMs = parseDuration(durationInput);

    const optionLabels = optionsInput.split(",").map((o) => o.trim());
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
      .setDescription(
        `⏰ **투표 종료 예정:** ${endTimeString}\n\n버튼을 눌러 투표하세요!`
      )
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
      components: [row],
    });
    const message = await interaction.fetchReply();

    // 저장
    polls.set(message.id, {
      question,
      options: pollOptions,
      endTime,
      active: true,
      message,
    });

    // 자동 종료 예약
    setTimeout(async () => {
      const poll = polls.get(message.id);
      if (!poll || !poll.active) return;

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
  },
};
