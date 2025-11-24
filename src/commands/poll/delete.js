import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
} from "discord.js";
import { supabase } from "../../lib/supabaseClient.js";

export default {
  data: new SlashCommandBuilder()
    .setName("poll-delete")
    .setDescription("특정 투표를 삭제합니다.")
    .addStringOption((opt) =>
      opt
        .setName("id")
        .setDescription("삭제할 투표의 ID (poll-list에서 확인 가능)")
        .setRequired(true)
    ),

  async execute(interaction) {
    const id = interaction.options.getString("id");

    await interaction.deferReply({ ephemeral: true }); // 먼저 에페멀로 대기 응답

    //Supabase에서 투표 데이터 조회
    const { data: poll, error: pollError } = await supabase
      .from("polls")
      .select("*")
      .eq("id", id)
      .single();

    if (pollError || !poll) {
      console.error("❌ Poll fetch error:", pollError);
      return interaction.editReply({
        content: "❌ 해당 ID의 투표를 찾을 수 없습니다.",
        flags: 64, // ephemeral 대체
      });
    }

    if (!poll.message_id || !poll.channel_id) {
      return interaction.editReply({
        content: "⚠️ 이 투표는 메시지 정보가 없어 삭제할 수 없습니다.",
        flags: 64,
      });
    }

    //Supabase에서 삭제 (ON DELETE CASCADE 설정 시 자동 정리됨)
    const { error: deleteError } = await supabase
      .from("polls")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("❌ Poll delete error:", deleteError);
      return interaction.editReply({
        content: "⚠️ 투표 삭제 중 오류가 발생했습니다.",
        flags: 64,
      });
    }

    //Discord 메시지 비활성화 (버튼 비활성화 + 회색 embed)
    try {
      // ✅ 문자열 캐스팅을 확실히 적용
      const channel = await interaction.client.channels
        .fetch(String(poll.channel_id))
        .catch(() => null);

      if (!channel)
        return interaction.editReply({
          content:
            "⚠️ 채널을 찾을 수 없습니다. (이미 삭제된 채널일 수 있습니다)",
          flags: 64,
        });

      const message = await channel.messages
        .fetch(String(poll.message_id))
        .catch(() => null);

      if (!message)
        return interaction.editReply({
          content:
            "⚠️ 메시지를 찾을 수 없습니다. (이미 삭제된 메시지일 수 있습니다)",
          flags: 64,
        });

      const disabledRow = new ActionRowBuilder().addComponents(
        message.components[0].components.map((btn) =>
          ButtonBuilder.from(btn).setDisabled(true)
        )
      );

      const embed = new EmbedBuilder()
        .setTitle("🗑️ 투표가 삭제되었습니다")
        .setColor(0x808080)
        .setDescription(`삭제된 투표: **${poll.title}**`)
        .setFooter({ text: `요청자: ${interaction.user.displayName}` });

      await message.edit({ embeds: [embed], components: [disabledRow] });
    } catch (err) {
      console.warn("⚠️ 메시지 업데이트 실패 (이미 삭제됐을 수 있음)", err);
    }

    //삭제 완료 알림
    await interaction.editReply({
      content: `✅ **${poll.title}** 투표를 삭제했습니다.`,
      flags: 64,
    });
  },
};
