import { type ChatInputCommandInteraction, EmbedBuilder } from "discord.js"
import { GuildConfig } from "../../models/GuildConfig"
import { Ticket } from "../../models/Ticket"
import { COLORS, EMOJIS, TICKET_STATUS, TICKET_TYPES } from "../../config/constants"

export async function handleInfo(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const config = await GuildConfig.findOne({ guildId: interaction.guildId })

  if (!config) {
    await interaction.editReply({
      content: "Das Ticket-System wurde noch nicht eingerichtet. Nutze `/ticket setup` zuerst.",
    })
    return
  }

  // Get ticket statistics
  const [openTickets, claimedTickets, closedTickets, supportTickets, applicationTickets] = await Promise.all([
    Ticket.countDocuments({
      guildId: interaction.guildId,
      status: { $in: [TICKET_STATUS.OPEN, TICKET_STATUS.WAITING_FOR_AI, TICKET_STATUS.READY_FOR_CLAIM] },
    }),
    Ticket.countDocuments({ guildId: interaction.guildId, status: TICKET_STATUS.CLAIMED }),
    Ticket.countDocuments({ guildId: interaction.guildId, status: TICKET_STATUS.CLOSED }),
    Ticket.countDocuments({ guildId: interaction.guildId, ticketType: TICKET_TYPES.SUPPORT }),
    Ticket.countDocuments({ guildId: interaction.guildId, ticketType: TICKET_TYPES.APPLICATION }),
  ])

  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.TICKET} Ticket-System Konfiguration`)
    .setColor(COLORS.INFO)
    .addFields(
      {
        name: "Ticket-Channel",
        value: config.ticketChannelId ? `<#${config.ticketChannelId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Panel-Channel",
        value: config.panelChannelId ? `<#${config.panelChannelId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Claim-Channel",
        value: config.claimChannelId ? `<#${config.claimChannelId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Transkript-Channel",
        value: config.transcriptChannelId ? `<#${config.transcriptChannelId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Support-Rolle",
        value: config.supportRoleId ? `<@&${config.supportRoleId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Bewerbungs-Rolle",
        value: config.applicationRoleId ? `<@&${config.applicationRoleId}>` : "*Nicht gesetzt*",
        inline: true,
      },
      {
        name: "Ticket-Counter",
        value: `${config.ticketCounter}`,
        inline: true,
      },
      {
        name: "Statistiken",
        value:
          `Offen: **${openTickets}**\n` +
          `In Bearbeitung: **${claimedTickets}**\n` +
          `Geschlossen: **${closedTickets}**`,
        inline: true,
      },
      {
        name: "Nach Typ",
        value: `Support: **${supportTickets}**\nBewerbungen: **${applicationTickets}**`,
        inline: true,
      },
    )
    .setFooter({ text: "BeeBlocks.net Ticket System" })
    .setTimestamp()

  await interaction.editReply({ embeds: [embed] })
}
