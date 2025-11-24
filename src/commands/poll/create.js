import {
  SlashCommandBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ActionRowBuilder,
  ButtonStyle,
} from "discord.js";
import { parseDuration } from "../../utils/parseDuration.js";
import { supabase } from "../../lib/supabaseClient.js";
import { v4 as uuidv4 } from "uuid";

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
        .setDescription("투표 유지 시간 (예: 5m, 10m, 1h, 10h)")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const question = interaction.options.getString("question");
    const optionsInput = interaction.options.getString("options");
    const durationInput = interaction.options.getString("duration") || "12h";
    const durationMs = parseDuration(durationInput);

    const optionLabels = optionsInput.split(",").map((o) => o.trim());
    const endTime = new Date(Date.now() + durationMs);

    // 서버/채널 정보
    const guildId = interaction.guild.id;
    const guildName = interaction.guild.name;
    const channelId = interaction.channel.id;
    const channelName = interaction.channel.name;

    // 길드/채널 저장 (없으면 생성)
    await supabase.from("guilds").upsert([{ id: guildId, name: guildName }]);
    await supabase
      .from("channels")
      .upsert([{ id: channelId, guild_id: guildId, name: channelName }]);

    // Poll 생성
    const { data: pollData, error: pollError } = await supabase
      .from("polls")
      .insert([
        {
          channel_id: channelId,
          guild_id: guildId,
          title: question,
          created_by: interaction.user.id,
          end_time: endTime.toISOString(),
        },
      ])
      .select()
      .single();

    if (pollError) {
      console.error("❌ Poll insert error:", pollError);
      await interaction.editReply({
        content: "⚠️ 투표 생성 중 오류가 발생했습니다.",
        flags: 64, // deprecated된 ephemeral 대체
      });
      return;
    }

    // Poll Option 생성
    const pollId = pollData.id;
    const optionsToInsert = optionLabels.map((label) => ({
      id: uuidv4(),
      poll_id: pollId,
      label,
    }));

    const { error: optionError } = await supabase
      .from("poll_options")
      .insert(optionsToInsert);

    if (optionError) {
      console.error("❌ Poll options insert error:", optionError);
      await interaction.editReply({
        content: "⚠️ 투표 항목 생성 중 오류가 발생했습니다.",
        flags: 64,
      });
      return;
    }

    // Embed & 버튼 생성
    const buttons = optionsToInsert.map((opt, i) =>
      new ButtonBuilder()
        .setCustomId(opt.id)
        .setLabel(opt.label)
        .setStyle(
          [
            ButtonStyle.Primary,
            ButtonStyle.Danger,
            ButtonStyle.Success,
            ButtonStyle.Secondary,
          ][i % 4]
        )
    );

    const row = new ActionRowBuilder().addComponents(buttons);
    const endTimeString = endTime.toLocaleTimeString("ko-KR", {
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
      );

    // ✅ 메시지 전송 후 message.id 저장
    const message = await interaction.editReply({
      embeds: [embed],
      components: [row],
      fetcheditReply: true,
    });

    await supabase
      .from("polls")
      .update({ message_id: message.id })
      .eq("id", pollId);

    // 자동 종료 예약
    setTimeout(async () => {
      const disabledRow = new ActionRowBuilder().addComponents(
        row.components.map((btn) => ButtonBuilder.from(btn).setDisabled(true))
      );

      const closedEmbed = EmbedBuilder.from(embed)
        .setColor(0x808080)
        .setFooter({ text: "🛑 투표가 종료되었습니다." });

      await message.edit({ embeds: [closedEmbed], components: [disabledRow] });

      await supabase
        .from("polls")
        .update({ is_active: false })
        .eq("id", pollId);
    }, durationMs);
  },
};
