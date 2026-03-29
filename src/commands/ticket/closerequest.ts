import {
  type ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type ThreadChannel,
  type GuildMember,
} from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { EMBED_COLOR, EMOJIS, TICKET_STATUS } from "../../config/constants"

function parseTime(timeString: string): number | null {
  const match = timeString.match(/^(\d+)(m|h|d)$/)
  if (!match) return null

  const value = Number.parseInt(match[1])
  const unit = match[2]

  switch (unit) {
    case "m":
      return value * 60 * 1000
    case "h":
      return value * 60 * 60 * 1000
    case "d":
      return value * 24 * 60 * 60 * 1000
    default:
      return null
  }
}

export async function handleCloseRequest(interaction: ChatInputCommandInteraction) {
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

  if (ticket.status === TICKET_STATUS.CLOSE_REQUESTED) {
    await interaction.editReply({ content: "Es wurde bereits eine Schließung angefordert." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  const member = interaction.member as GuildMember | null

  // Check permissions - only support/application role or admin
  const isClaimer = interaction.user.id === ticket.claimedBy
  const isSupport = config?.supportRoleId && member?.roles.cache.has(config.supportRoleId)
  const isApplicationRole = config?.applicationRoleId && member?.roles.cache.has(config.applicationRoleId)
  const isAdmin = member?.permissions.has("Administrator")

  if (!isClaimer && !isSupport && !isApplicationRole && !isAdmin) {
    await interaction.editReply({ content: "Du hast keine Berechtigung, eine Schließung anzufordern." })
    return
  }

  const timeString = interaction.options.getString("time", true)
  const timeMs = parseTime(timeString)

  if (!timeMs) {
    await interaction.editReply({
      content: "Ungültiges Zeitformat. Verwende z.B. `30m`, `1h`, oder `1d`.",
    })
    return
  }

  const closeAt = new Date(Date.now() + timeMs)

  // Update ticket status
  ticket.status = TICKET_STATUS.CLOSE_REQUESTED
  ticket.closeRequestedAt = new Date()
  ticket.closeRequestedBy = interaction.user.id
  ticket.closeScheduledAt = closeAt
  await ticket.save()

  const thread = interaction.channel as ThreadChannel

  const embed = new EmbedBuilder()
    .setTitle(`Schließung angefordert ${EMOJIS.CLOCK}`)
    .setColor(EMBED_COLOR)
    .setDescription(
      `<@${ticket.ownerId}>\n` +
        `<@${interaction.user.id}> hat die Schließung dieses Tickets angefordert.\n\n` +
        `Das Ticket wird automatisch <t:${Math.floor(closeAt.getTime() / 1000)}:R> geschlossen,\n` +
        `es sei denn, du klickst auf **"Ticket behalten"**.`,
    )
    .setFooter({ text: `Schließung geplant für: ${closeAt.toLocaleString("de-DE")}` })
    .setTimestamp()

  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_cancel_close")
      .setLabel("Ticket behalten")
      .setEmoji(EMOJIS.REOPEN)
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("ticket_confirm_close")
      .setLabel("Jetzt schließen")
      .setEmoji(EMOJIS.CLOSE)
      .setStyle(ButtonStyle.Danger),
  )

  await thread.send({
    embeds: [embed],
    components: [buttons],
  })

  await interaction.editReply({
    content: `Schließung angefordert. Das Ticket wird <t:${Math.floor(closeAt.getTime() / 1000)}:R> geschlossen.`,
  })
}
