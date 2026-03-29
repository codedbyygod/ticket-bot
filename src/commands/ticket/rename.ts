import { type ChatInputCommandInteraction, EmbedBuilder, type ThreadChannel, type GuildMember } from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { COLORS, EMOJIS, TICKET_STATUS } from "../../config/constants"

export async function handleRename(interaction: ChatInputCommandInteraction) {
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
    await interaction.editReply({ content: "Du hast keine Berechtigung, das Ticket umzubenennen." })
    return
  }

  const newName = interaction.options.getString("name", true)
  const sanitizedName = newName.replace(/[^a-zA-Z0-9äöüÄÖÜß\-_\s]/g, "").substring(0, 100)

  if (!sanitizedName) {
    await interaction.editReply({ content: "Ungültiger Name. Bitte verwende nur Buchstaben, Zahlen und Bindestriche." })
    return
  }

  const thread = interaction.channel as ThreadChannel
  const oldName = thread.name
  const formattedName = `ticket-${ticket.ticketNumber.toString().padStart(4, "0")}-${sanitizedName.toLowerCase().replace(/\s+/g, "-")}`

  await thread.setName(formattedName)

  const embed = new EmbedBuilder()
    .setDescription(`${EMOJIS.RENAME} Ticket umbenannt von **${oldName}** zu **${formattedName}**`)
    .setColor(COLORS.INFO)
    .setFooter({ text: `Von ${interaction.user.displayName}` })
    .setTimestamp()

  await thread.send({ embeds: [embed] })
  await interaction.editReply({ content: `Ticket wurde zu "${formattedName}" umbenannt.` })
}
