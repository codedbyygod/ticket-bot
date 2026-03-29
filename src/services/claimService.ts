import {
  type ButtonInteraction,
  EmbedBuilder,
  type ThreadChannel,
  type TextChannel,
  type GuildMember,
} from "discord.js"
import { Ticket } from "../models/Ticket"
import { GuildConfig } from "../models/GuildConfig"
import { EMBED_COLOR, EMOJIS, TICKET_STATUS, TICKET_TYPES, CATEGORY_NAMES } from "../config/constants"

export async function claimTicket(interaction: ButtonInteraction, ticketId: string) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ ticketId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  if (!config) {
    await interaction.editReply({ content: "Server-Konfiguration nicht gefunden." })
    return
  }

  const member = interaction.member as GuildMember | null
  const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION

  // Check role based on ticket type
  let hasRole = false
  if (isApplication) {
    // Application tickets require application role
    hasRole = !!(config.applicationRoleId && member?.roles.cache.has(config.applicationRoleId))
  } else {
    // Support tickets require support role
    hasRole = !!(config.supportRoleId && member?.roles.cache.has(config.supportRoleId))
  }

  const isAdmin = member && member.permissions.has("Administrator")

  if (!hasRole && !isAdmin) {
    await interaction.editReply({
      content: isApplication
        ? "Du hast keine Berechtigung, Bewerbungen zu übernehmen. Du benötigst die Bewerbungs-Rolle."
        : "Du hast keine Berechtigung, Support-Tickets zu übernehmen. Du benötigst die Support-Rolle.",
    })
    return
  }

  // Check if already claimed
  if (ticket.status === TICKET_STATUS.CLAIMED) {
    await interaction.editReply({
      content: `Dieses Ticket wurde bereits von <@${ticket.claimedBy}> übernommen.`,
    })
    return
  }

  // Check if ticket is closed
  if (ticket.status === TICKET_STATUS.CLOSED) {
    await interaction.editReply({
      content: "Dieses Ticket ist bereits geschlossen.",
    })
    return
  }

  // Claim the ticket
  ticket.status = TICKET_STATUS.CLAIMED
  ticket.claimedBy = interaction.user.id
  ticket.claimedByName = interaction.user.displayName || interaction.user.username
  await ticket.save()

  // Add supporter to thread
  const guild = interaction.guild
  if (!guild) {
    await interaction.editReply({ content: "Server nicht gefunden." })
    return
  }

  const thread = guild.channels.cache.get(ticket.threadId) as ThreadChannel
  if (!thread) {
    await interaction.editReply({ content: "Ticket-Thread nicht gefunden." })
    return
  }

  await thread.members.add(interaction.user.id)

  const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Nicht kategorisiert"

  // Update claim message
  const claimChannel = guild.channels.cache.get(config.claimChannelId!) as TextChannel
  if (claimChannel && ticket.claimMessageId) {
    try {
      const claimMessage = await claimChannel.messages.fetch(ticket.claimMessageId)
      await claimMessage.edit({
        embeds: [
          EmbedBuilder.from(claimMessage.embeds[0])
            .setColor(EMBED_COLOR)
            .setTitle(
              `${EMOJIS.CLAIM} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} (In Bearbeitung)`,
            )
            .addFields({
              name: "Übernommen von",
              value: `<@${interaction.user.id}>`,
              inline: true,
            }),
        ],
        components: [],
      })
    } catch (e) {
      // Message might be deleted
    }
  }

  const claimEmbed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setDescription(
      `## Ticket übernommen ✅\n<@${interaction.user.id}> hat ${isApplication ? "deine Bewerbung" : "dein Ticket"} übernommen und wird dir jetzt helfen.`,
    )

  await thread.send({ embeds: [claimEmbed] })

  await interaction.editReply({
    content: `Du hast ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} übernommen. Zum Ticket: <#${thread.id}>`,
  })
}
