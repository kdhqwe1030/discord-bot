import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
} from "discord.js";
import { polls } from "../../state/polls.js";
import { parseDuration } from "../../utils/parseDuration.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-edit")
    .setDescription("투표 종료 시간을 수정합니다.")
    .addStringOption((opt) =>
      opt
        .setName("id")
        .setDescription("수정할 투표의 ID (poll-list에서 확인 가능)")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("duration")
        .setDescription("새로운 종료 시간 (예: 5m, 10m, 1h)")
        .setRequired(true)
    ),

  async execute(interaction) {
    const id = interaction.options.getString("id");
    const durationInput = interaction.options.getString("duration");

    const poll = polls.get(id);
    if (!poll) {
      return interaction.reply({
        content: "❌ 해당 ID의 투표를 찾을 수 없습니다.",
        ephemeral: true,
      });
    }

    const newDurationMs = parseDuration(durationInput);
    if (!newDurationMs) {
      return interaction.reply({
        content: "⚠️ 올바른 시간 형식이 아닙니다. 예: 5m, 10m, 1h",
        ephemeral: true,
      });
    }

    // 종료 시간 갱신
    const newEndTime = Date.now() + newDurationMs;
    poll.endTime = newEndTime;

    const endTimeString = new Date(newEndTime).toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // embed 수정
    const updatedEmbed = EmbedBuilder.from(poll.message.embeds[0])
      .setColor(0x00a8ff)
      .setDescription(
        `⏰ **투표 종료 예정:** ${endTimeString}\n\n버튼을 눌러 투표하세요!`
      )
      .setFooter({ text: `🕓 종료 시간이 수정되었습니다.` });

    await poll.message.edit({
      embeds: [updatedEmbed],
      components: poll.message.components,
    });

    // 기존 타이머를 새로 설정 (기존 timeout 무효화)
    if (poll.timer) clearTimeout(poll.timer);

    poll.timer = setTimeout(async () => {
      const targetPoll = polls.get(id);
      if (!targetPoll || !targetPoll.active) return;

      targetPoll.active = false;

      const disabledRow = new ActionRowBuilder().addComponents(
        targetPoll.message.components[0].components.map((btn) =>
          ButtonBuilder.from(btn).setDisabled(true)
        )
      );

      const closedEmbed = EmbedBuilder.from(targetPoll.message.embeds[0])
        .setColor(0x808080)
        .setFooter({ text: `🛑 투표가 종료되었습니다.` });

      await targetPoll.message.edit({
        embeds: [closedEmbed],
        components: [disabledRow],
      });
    }, newDurationMs);

    await interaction.reply({
      content: `✅ 투표 **"${poll.question}"** 의 종료 시간을 ${durationInput} 후 (${endTimeString})로 수정했습니다.`,
      ephemeral: true,
    });
  },
};
