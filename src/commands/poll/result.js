import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { supabase } from "../../lib/supabaseClient.js";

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
    const todayStr = now.toDateString();

    // DB에서 오늘 열린 투표 조회
    const { data: polls, error } = await supabase
      .from("polls")
      .select("*")
      .eq("channel_id", interaction.channel.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌  Poll select error:", error);
      return interaction.reply({
        content: "⚠️  투표를 불러오는 중 오류가 발생했습니다.",
        ephemeral: true,
      });
    }

    // 오늘 시작 or 어제 시작해서 오늘까지 유효한 투표만
    const todayPolls = polls.filter((poll) => {
      const startStr = new Date(poll.created_at).toDateString();
      const endStr = new Date(poll.end_time).toDateString();
      return (
        startStr === todayStr || (startStr !== todayStr && endStr === todayStr)
      );
    });

    if (todayPolls.length === 0)
      return interaction.reply({
        content: "📭  오늘 열린 투표가 없습니다.",
        ephemeral: true,
      });

    // ID 없고 여러 개면 list 안내
    if (!id && todayPolls.length > 1)
      return interaction.reply({
        content:
          "⚠️ 오늘 열린 투표가 여러 개입니다.\n`/poll-list` 명령어로 ID를 확인한 뒤 `/poll-result id:<투표ID>`로 조회하세요.",
        ephemeral: true,
      });

    // ID 없고 1개면 자동 선택
    const targetPoll = id ? todayPolls.find((p) => p.id === id) : todayPolls[0];

    if (!targetPoll)
      return interaction.reply({
        content: "❌  해당 ID의 투표를 찾을 수 없습니다.",
        ephemeral: true,
      });

    // 투표 옵션 불러오기
    const { data: options, error: optionError } = await supabase
      .from("poll_options")
      .select("*")
      .eq("poll_id", targetPoll.id);

    if (optionError || !options?.length) {
      console.error("❌  Poll options load error:", optionError);
      return interaction.reply({
        content: "⚠️  투표 항목을 불러오는 중 오류가 발생했습니다.",
        ephemeral: true,
      });
    }

    // votes 테이블에서 실제 투표 데이터 가져오기
    const { data: votes, error: votesError } = await supabase
      .from("votes")
      .select("option_id, user_id, user_name")
      .eq("poll_id", targetPoll.id);

    if (votesError) {
      console.error("❌ Votes fetch error:", votesError);
      return interaction.reply({
        content: "⚠️  투표 결과를 불러오는 중 오류가 발생했습니다.",
        ephemeral: true,
      });
    }

    const totalVotes = votes.length;

    // 옵션별로 투표자 묶기
    const groupedVotes = {};
    for (const opt of options) {
      groupedVotes[opt.id] = [];
    }

    for (const v of votes) {
      if (!groupedVotes[v.option_id]) groupedVotes[v.option_id] = [];
      groupedVotes[v.option_id].push(v);
    }

    // 인원 + 이름 리스트 구성
    const resultText = options
      .map((opt) => {
        const voters = groupedVotes[opt.id] || [];
        const count = voters.length;
        const percent = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
        const filled = Math.round(percent / 10);
        const bar = "🟩".repeat(filled) + "⬜".repeat(10 - filled);

        const names =
          voters.length > 0
            ? voters.map((v) => v.user_name || "Unknown").join(", ")
            : "-";

        return `**${opt.label} (${count}명 / ${percent}%)**\n${bar}\n👥 ${names}`;
      })
      .join("\n\n");

    const endTimeString = new Date(targetPoll.end_time).toLocaleTimeString(
      "ko-KR",
      {
        hour: "2-digit",
        minute: "2-digit",
      }
    );

    const embed = new EmbedBuilder()
      .setTitle("🗳️ " + targetPoll.title)
      .setColor(0x5865f2)
      .setDescription(resultText)
      .setFooter({
        text: `⏰ 투표 종료 예정: ${endTimeString}\n총 ${totalVotes}명 참여`,
      });

    await interaction.reply({ embeds: [embed] });
  },
};
