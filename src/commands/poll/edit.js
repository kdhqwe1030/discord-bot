import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
} from "discord.js";
import { supabase } from "../../lib/supabaseClient.js";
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
    const newDurationMs = parseDuration(durationInput);

    if (!newDurationMs) {
      return interaction.reply({
        content: "⚠️ 올바른 시간 형식이 아닙니다. 예: 5m, 10m, 1h",
        flags: 64,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    //Supabase에서 투표 조회
    const { data: poll, error: pollError } = await supabase
      .from("polls")
      .select("*")
      .eq("id", id)
      .single();

    if (pollError || !poll) {
      console.error("❌ Poll fetch error:", pollError);
      return interaction.editReply({
        content: "❌ 해당 ID의 투표를 찾을 수 없습니다.",
        flags: 64,
      });
    }

    if (!poll.guild_id || !poll.channel_id || !poll.message_id) {
      return interaction.editReply({
        content: "⚠️ 투표 메시지 정보가 불완전하여 수정할 수 없습니다.",
        flags: 64,
      });
    }

    //종료 시간 갱신
    const newEndTime = new Date(Date.now() + newDurationMs).toISOString();
    const { error: updateError } = await supabase
      .from("polls")
      .update({ end_time: newEndTime })
      .eq("id", id);

    if (updateError) {
      console.error("❌ Poll update error:", updateError);
      return interaction.editReply({
        content: "⚠️ 종료 시간 수정 중 오류가 발생했습니다.",
        flags: 64,
      });
    }

    //Discord 메시지 수정
    try {
      const guild = await interaction.client.guilds
        .fetch(String(poll.guild_id))
        .catch(() => null);
      if (!guild)
        return interaction.editReply({
          content: "⚠️ 서버(guild)를 찾을 수 없습니다.",
          flags: 64,
        });

      const channel = await guild.channels
        .fetch(String(poll.channel_id))
        .catch(() => null);
      if (!channel)
        return interaction.editReply({
          content: "⚠️ 채널을 찾을 수 없습니다.",
          flags: 64,
        });

      const message = await channel.messages
        .fetch(String(poll.message_id))
        .catch(() => null);
      if (!message)
        return interaction.editReply({
          content: "⚠️ 메시지를 찾을 수 없습니다.",
          flags: 64,
        });

      const endTimeString = new Date(newEndTime).toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const updatedEmbed = EmbedBuilder.from(message.embeds[0])
        .setColor(0x00a8ff)
        .setDescription(
          `⏰ **투표 종료 예정:** ${endTimeString}\n\n버튼을 눌러 투표하세요!`
        )
        .setFooter({ text: "🕓 종료 시간이 수정되었습니다." });

      await message.edit({
        embeds: [updatedEmbed],
        components: message.components,
      });
    } catch (err) {
      console.warn("⚠️ 메시지 수정 실패:", err);
    }

    //수정 완료 안내
    const endTimeString = new Date(newEndTime).toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    await interaction.editReply({
      content: `✅ **${poll.title}** 투표의 종료 시간을 ${durationInput} 후 (${endTimeString})로 수정했습니다.`,
      flags: 64,
    });

    //자동 종료 예약
    setTimeout(async () => {
      await supabase.from("polls").update({ is_active: false }).eq("id", id);

      try {
        const guild = await interaction.client.guilds
          .fetch(String(poll.guild_id))
          .catch(() => null);
        if (!guild) return;

        const channel = await guild.channels
          .fetch(String(poll.channel_id))
          .catch(() => null);
        if (!channel) return;

        const message = await channel.messages
          .fetch(String(poll.message_id))
          .catch(() => null);
        if (!message) return;

        const disabledRow = new ActionRowBuilder().addComponents(
          message.components[0].components.map((btn) =>
            ButtonBuilder.from(btn).setDisabled(true)
          )
        );

        const closedEmbed = EmbedBuilder.from(message.embeds[0])
          .setColor(0x808080)
          .setFooter({ text: "🛑 투표가 종료되었습니다." });

        await message.edit({
          embeds: [closedEmbed],
          components: [disabledRow],
        });
      } catch (err) {
        console.warn("⚠️ 자동 종료 중 메시지 수정 실패:", err);
      }
    }, newDurationMs);
  },
};
