import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { polls } from "../../state/polls.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-list")
    .setDescription("오늘 열린 투표 목록을 보여줍니다."),

  async execute(interaction) {
    const now = new Date();
    const today = now.toDateString();

    // 오늘 또는 어제 시작해서 오늘까지 진행 중인 투표만
    const todayPolls = [...polls.entries()]
      .filter(([id, poll]) => {
        const start = new Date(poll.message.createdTimestamp);
        const end = new Date(poll.endTime);
        const startStr = start.toDateString();
        const endStr = end.toDateString();

        return (
          startStr === today || // 오늘 시작
          (startStr !== today && endStr === today) // 어제 시작했지만 오늘까지 유효
        );
      })
      .map(([id, poll], idx) => ({
        idx: idx + 1,
        id,
        question: poll.question,
        endTime: new Date(poll.endTime).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      }));

    if (todayPolls.length === 0) {
      return interaction.reply({
        content: "📭 오늘 열린 투표가 없습니다.",
        ephemeral: true,
      });
    }

    const listText = todayPolls
      .map(
        (p) =>
          `**${p.idx}. ${p.question}** (ID: \`${p.id}\`)\n⏰ 종료 예정: ${p.endTime}`
      )
      .join("\n\n");

    const embed = new EmbedBuilder()
      .setTitle("📅 오늘 열린 투표 목록")
      .setColor(0x00a8ff)
      .setDescription(listText)
      .setFooter({
        text: "poll-result 명령어로 ID를 지정해 결과를 확인할 수 있습니다.",
      });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
