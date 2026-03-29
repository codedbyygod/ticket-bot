import type { ChatInputCommandInteraction, GuildMember } from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { TICKET_STATUS } from "../../config/constants"
import { performCloseTicket } from "../../services/ticketActions"

export async function handleClose(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Dieser Befehl kann nur in einem Ticket verwendet werden." })
    return
  }

  if (ticket.status === TICKET_STATUS.CLOSED) {
    await interaction.editReply({ content: "Das Ticket ist bereits geschlossen." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  const member = interaction.member as GuildMember | null

  // Check permissions
  const isOwner = interaction.user.id === ticket.ownerId
  const isClaimer = interaction.user.id === ticket.claimedBy
  const isSupport = config?.supportRoleId && member?.roles.cache.has(config.supportRoleId)
  const isApplicationRole = config?.applicationRoleId && member?.roles.cache.has(config.applicationRoleId)
  const isAdmin = member?.permissions.has("Administrator")

  if (!isOwner && !isClaimer && !isSupport && !isApplicationRole && !isAdmin) {
    await interaction.editReply({ content: "Du hast keine Berechtigung, dieses Ticket zu schließen." })
    return
  }

  await performCloseTicket(interaction, ticket, config)
  await interaction.editReply({ content: "Das Ticket wurde geschlossen." })
}
