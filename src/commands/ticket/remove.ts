import type { ChatInputCommandInteraction, ThreadChannel, GuildMember } from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { TICKET_STATUS } from "../../config/constants"

export async function handleRemove(interaction: ChatInputCommandInteraction) {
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
    await interaction.editReply({ content: "Du hast keine Berechtigung, Benutzer zu entfernen." })
    return
  }

  const userToRemove = interaction.options.getUser("user", true)

  // Cannot remove ticket owner
  if (userToRemove.id === ticket.ownerId) {
    await interaction.editReply({ content: "Der Ticket-Ersteller kann nicht entfernt werden." })
    return
  }

  // Cannot remove claimer
  if (userToRemove.id === ticket.claimedBy) {
    await interaction.editReply({ content: "Der Ticket-Bearbeiter kann nicht entfernt werden." })
    return
  }

  // Check if user is in ticket
  if (!ticket.additionalMembers.includes(userToRemove.id)) {
    await interaction.editReply({ content: "Dieser Benutzer ist nicht im Ticket." })
    return
  }

  // Remove user from thread
  const thread = interaction.channel as ThreadChannel
  await thread.members.remove(userToRemove.id)

  // Remove from database
  ticket.additionalMembers = ticket.additionalMembers.filter((id) => id !== userToRemove.id)
  await ticket.save()

  await interaction.editReply({ content: `${userToRemove.displayName} wurde aus dem Ticket entfernt.` })
}
