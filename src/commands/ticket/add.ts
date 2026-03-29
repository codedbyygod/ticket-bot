import type { ChatInputCommandInteraction, ThreadChannel, GuildMember } from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { TICKET_STATUS } from "../../config/constants"

export async function handleAdd(interaction: ChatInputCommandInteraction) {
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

  // Check permissions - only support/application roles and admins can add users
  const isSupport = config?.supportRoleId && member?.roles.cache.has(config.supportRoleId)
  const isApplicationRole = config?.applicationRoleId && member?.roles.cache.has(config.applicationRoleId)
  const isAdmin = member?.permissions.has("Administrator")

  if (!isSupport && !isApplicationRole && !isAdmin) {
    await interaction.editReply({ content: "Nur Supporter können Benutzer zum Ticket hinzufügen." })
    return
  }

  const userToAdd = interaction.options.getUser("user", true)

  // Check if user is already in ticket
  if (ticket.additionalMembers.includes(userToAdd.id) || userToAdd.id === ticket.ownerId) {
    await interaction.editReply({ content: "Dieser Benutzer ist bereits im Ticket." })
    return
  }

  // This ensures the threadMemberHandler sees the user in additionalMembers
  ticket.additionalMembers.push(userToAdd.id)
  await ticket.save()

  // Add user to thread AFTER database is updated
  const thread = interaction.channel as ThreadChannel
  await thread.members.add(userToAdd.id)

  await interaction.editReply({ content: `${userToAdd.displayName} wurde zum Ticket hinzugefügt.` })
}
