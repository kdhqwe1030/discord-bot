import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { polls } from "../../state/polls.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-result")
    .setDescription("특정 투표 결과를 확인합니다.")
    .addStringOption((opt) =>
      opt
        .setName("id")
        .setDescription("확인할 투표의 ID (poll-list에서 확인 가능)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const id = interaction.options.getString("id");

    const now = new Date();
    const today = now.toDateString();

    // 오늘 기준 투표 필터링 (poll-list와 동일 로직)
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

    // ID 없고 여러 개면 list 안내
    if (!id && todayPolls.length > 1) {
      return interaction.reply({
        content:
          "⚠️ 오늘 열린 투표가 여러 개입니다.\n`/poll-list` 명령어로 ID를 확인한 뒤 `/poll-result id:<투표ID>`로 조회하세요.",
        ephemeral: true,
      });
    }

    // ID가 없고 투표 1개면 자동 선택
    const [targetId, targetPoll] = id ? [id, polls.get(id)] : todayPolls[0];

    if (!targetPoll) {
      return interaction.reply({
        content: "❌ 해당 ID의 투표를 찾을 수 없습니다.",
        ephemeral: true,
      });
    }

    // 결과 계산
    const totalVotes = Object.values(targetPoll.options).reduce(
      (sum, o) => sum + o.voters.size,
      0
    );

    const resultText = Object.values(targetPoll.options)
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
      .setTitle("🗳️ " + targetPoll.question)
      .setColor(0x5865f2)
      .setDescription(resultText)
      .setFooter({
        text: `총 ${totalVotes}명 참여 | 종료 예정: ${new Date(
          targetPoll.endTime
        ).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        })}`,
      });

    await interaction.reply({ embeds: [embed] });
  },
};
