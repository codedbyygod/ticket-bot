import { type ChatInputCommandInteraction, EmbedBuilder } from "discord.js"
import { GuildConfig } from "../../models/GuildConfig"
import { COLORS, EMOJIS } from "../../config/constants"

export async function handleSetup(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticketChannel = interaction.options.getChannel("ticket_channel", true)
  const panelChannel = interaction.options.getChannel("panel_channel", true)
  const claimChannel = interaction.options.getChannel("claim_channel", true)
  const transcriptChannel = interaction.options.getChannel("transcript_channel", true)
  const supportRole = interaction.options.getRole("support_role", true)
  const applicationRole = interaction.options.getRole("application_role", false)

  try {
    const updateData: Record<string, string | number> = {
      guildId: interaction.guildId!,
      ticketChannelId: ticketChannel.id,
      panelChannelId: panelChannel.id,
      claimChannelId: claimChannel.id,
      transcriptChannelId: transcriptChannel.id,
      supportRoleId: supportRole.id,
    }

    if (applicationRole) {
      updateData.applicationRoleId = applicationRole.id
    }

    const config = await GuildConfig.findOneAndUpdate({ guildId: interaction.guildId }, updateData, {
      upsert: true,
      new: true,
    })

    const fields = [
      { name: "Ticket-Channel", value: `<#${ticketChannel.id}>`, inline: true },
      { name: "Panel-Channel", value: `<#${panelChannel.id}>`, inline: true },
      { name: "Claim-Channel", value: `<#${claimChannel.id}>`, inline: true },
      { name: "Transkript-Channel", value: `<#${transcriptChannel.id}>`, inline: true },
      { name: "Support-Rolle", value: `<@&${supportRole.id}>`, inline: true },
    ]

    if (applicationRole) {
      fields.push({ name: "Bewerbungs-Rolle", value: `<@&${applicationRole.id}>`, inline: true })
    } else {
      fields.push({ name: "Bewerbungs-Rolle", value: `*Nicht konfiguriert (nutzt Support-Rolle)*`, inline: true })
    }

    fields.push({ name: "Ticket-Counter", value: `${config.ticketCounter}`, inline: true })

    const embed = new EmbedBuilder()
      .setTitle(`${EMOJIS.CHECK} Ticket-System konfiguriert`)
      .setColor(COLORS.SUCCESS)
      .setDescription("Die Konfiguration wurde erfolgreich gespeichert.")
      .addFields(fields)
      .setFooter({ text: "Nutze /ticket panel um das Panel zu posten" })
      .setTimestamp()

    await interaction.editReply({ embeds: [embed] })
  } catch (error) {
    console.error("Setup-Fehler:", error)
    await interaction.editReply({
      content: "Fehler beim Speichern der Konfiguration.",
    })
  }
}
