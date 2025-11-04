import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { polls } from "../../state/polls.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-delete")
    .setDescription("특정 투표를 삭제합니다.")
    .addStringOption((opt) =>
      opt
        .setName("id")
        .setDescription("삭제할 투표의 ID (poll-list에서 확인 가능)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const id = interaction.options.getString("id");

    const now = new Date();
    const today = now.toDateString();

    // 오늘 기준 투표 필터링 (poll-list와 동일)
    const todayPolls = [...polls.entries()].filter(([_, poll]) => {
      const start = new Date(poll.message.createdTimestamp);
      const end = new Date(poll.endTime);
      const startStr = start.toDateString();
      const endStr = end.toDateString();

      return (
        startStr === today || // 오늘 시작
        (startStr !== today && endStr === today)
      );
    });

    if (todayPolls.length === 0)
      return interaction.reply({
        content: "📭 오늘 열린 투표가 없습니다.",
        ephemeral: true,
      });

    // ID 없고 여러 개면 안내
    if (!id && todayPolls.length > 1) {
      return interaction.reply({
        content:
          "⚠️ 오늘 열린 투표가 여러 개입니다.\n`/poll-list` 명령어로 ID를 확인한 뒤 `/poll-delete id:<투표ID>`로 삭제하세요.",
        ephemeral: true,
      });
    }

    // ID 없고 하나면 자동 선택
    const [targetId, targetPoll] = id ? [id, polls.get(id)] : todayPolls[0];

    if (!targetPoll) {
      return interaction.reply({
        content: "❌ 해당 ID의 투표를 찾을 수 없습니다.",
        ephemeral: true,
      });
    }

    // 실제 삭제
    polls.delete(targetId);

    // 메시지도 회색 처리 및 비활성화
    try {
      const disabledRow = targetPoll.message.components.map(
        (row) => new EmbedBuilder()
      );
      const disabledButtons = targetPoll.message.components[0].components.map(
        (btn) => ({
          ...btn,
          disabled: true,
        })
      );

      const embed = new EmbedBuilder()
        .setTitle("🗑️ 투표가 삭제되었습니다")
        .setColor(0x808080)
        .setDescription(`삭제된 투표: **${targetPoll.question}**`)
        .setFooter({ text: `요청자: ${interaction.user.displayName}` });

      await targetPoll.message.edit({
        embeds: [embed],
        components: [
          {
            type: 1,
            components: disabledButtons,
          },
        ],
      });
    } catch (err) {
      console.warn("⚠️ 메시지 업데이트 실패 (이미 삭제됐을 수 있음)");
    }

    await interaction.reply({
      content: `✅ **${targetPoll.question}** 투표를 삭제했습니다.`,
      ephemeral: true,
    });
  },
};
