import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { supabase } from "../../lib/supabaseClient.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-list")
    .setDescription("오늘 열린 투표 목록을 보여줍니다."),

  async execute(interaction) {
    const now = new Date();
    const todayStr = now.toDateString();

    // DB에서 오늘 열린 투표 조회
    const { data: polls, error } = await supabase
      .from("polls")
      .select("*")
      .eq("channel_id", interaction.channel.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ Poll select error:", error);
      return interaction.reply({
        content: "⚠️  투표 목록을 불러오는 중 오류가 발생했습니다.",
        ephemeral: true,
      });
    }

    // 오늘 시작 or 어제 시작해서 오늘까지 진행 중인 투표만
    const todayPolls = polls
      .filter((poll) => {
        const startStr = new Date(poll.created_at).toDateString();
        const endStr = new Date(poll.end_time).toDateString();
        return (
          startStr === todayStr ||
          (startStr !== todayStr && endStr === todayStr)
        );
      })
      .map((poll, idx) => ({
        idx: idx + 1,
        id: poll.id,
        question: poll.title,
        endTime: new Date(poll.end_time).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      }));

    if (todayPolls.length === 0) {
      return interaction.reply({
        content: "📭  오늘 열린 투표가 없습니다.",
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
      .setTitle("📅  오늘 열린 투표 목록")
      .setColor(0x00a8ff)
      .setDescription(listText)
      .setFooter({
        text: "poll-result 명령어로 ID를 지정해 결과를 확인할 수 있습니다.",
      });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
