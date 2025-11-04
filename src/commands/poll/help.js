import { SlashCommandBuilder, EmbedBuilder } from "discord.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-help")
    .setDescription("투표 봇의 모든 명령어와 사용법을 안내합니다."),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle("🗳️ PollBot 사용 가이드")
      .setColor(0x5865f2)
      .setDescription(
        "모든 명령어는 `/poll-` 로 시작합니다.\n\n" +
          "아래는 각 명령어의 기능 요약입니다 👇"
      )
      .addFields(
        {
          name: "🎯 `/poll-create`",
          value:
            "새로운 투표를 생성합니다.\n" +
            "```/poll-create question:<제목> options:<선택지1,선택지2,...> duration:<시간>```\n" +
            "예: `/poll-create question:오늘 5인큐 할 사람? options:참여,미참여 duration:10m`",
        },
        {
          name: "🗂️ `/poll-list`",
          value:
            "오늘 열린 투표 목록을 확인합니다.\n" +
            "어제 시작해서 오늘 종료되는 투표도 포함됩니다.",
        },
        {
          name: "📊 `/poll-result`",
          value:
            "특정 투표의 결과를 확인합니다.\n" +
            "```/poll-result id:<투표ID>```\n" +
            "ID를 생략하면 오늘 열린 투표가 1개일 경우 자동으로 표시됩니다.",
        },
        {
          name: "⏰ `/poll-edit`",
          value:
            "투표 종료 시간을 수정합니다.\n" +
            "```/poll-edit id:<투표ID> duration:<시간>```\n" +
            "예: `/poll-edit id:123456789 duration:30m`",
        },
        {
          name: "🗑️ `/poll-delete`",
          value: "특정 투표를 삭제합니다.\n" + "```/poll-delete id:<투표ID>```",
        }
      )
      .setFooter({
        text: "PollBot v0.1 | 개발자: kdhqwe1030",
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
