import {
  type ChatInputCommandInteraction,
  EmbedBuilder,
  type ThreadChannel,
  type TextChannel,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js"
import { Ticket } from "../../models/Ticket"
import { GuildConfig } from "../../models/GuildConfig"
import { EMBED_COLOR, EMOJIS, TICKET_STATUS, TICKET_TYPES } from "../../config/constants"

export async function handleUnclaim(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const channel = interaction.channel
  if (!channel || !("isThread" in channel) || !channel.isThread()) {
    await interaction.editReply({
      content: "Dieser Befehl kann nur in einem Ticket-Thread verwendet werden.",
    })
    return
  }

  const ticket = await Ticket.findOne({ threadId: channel.id })
  if (!ticket) {
    await interaction.editReply({
      content: "Kein Ticket für diesen Thread gefunden.",
    })
    return
  }

  // Check if ticket is claimed
  if (ticket.status !== TICKET_STATUS.CLAIMED) {
    await interaction.editReply({
      content: "Dieses Ticket wurde noch nicht übernommen.",
    })
    return
  }

  // Check if user is the claimer
  if (ticket.claimedBy !== interaction.user.id) {
    await interaction.editReply({
      content: `Nur <@${ticket.claimedBy}> kann dieses Ticket abgeben.`,
    })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  if (!config) {
    await interaction.editReply({ content: "Server-Konfiguration nicht gefunden." })
    return
  }

  const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION

  // Update ticket status
  ticket.status = TICKET_STATUS.READY_FOR_CLAIM
  ticket.claimedBy = null
  ticket.claimedByName = null
  await ticket.save()

  // Remove user from thread
  const thread = channel as ThreadChannel
  try {
    await thread.members.remove(interaction.user.id)
  } catch (e) {
    // User might already be removed
  }

  // Update claim channel message if exists
  const guild = interaction.guild
  if (guild && config.claimChannelId && ticket.claimMessageId) {
    const claimChannel = guild.channels.cache.get(config.claimChannelId) as TextChannel
    if (claimChannel) {
      try {
        const claimMessage = await claimChannel.messages.fetch(ticket.claimMessageId)
        // Remove the "Übernommen von" field and restore button
        const embed = EmbedBuilder.from(claimMessage.embeds[0])
          .setColor(EMBED_COLOR)
          .setTitle(`${EMOJIS.CLAIM} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber}`)
          .setFields(claimMessage.embeds[0].fields.filter((f) => f.name !== "Übernommen von"))

        const claimButton = new ButtonBuilder()
          .setCustomId(`ticket_claim_${ticket.ticketId}`)
          .setLabel("Übernehmen")
          .setStyle(ButtonStyle.Success)
          .setEmoji("✋")

        await claimMessage.edit({
          embeds: [embed],
          components: [new ActionRowBuilder<ButtonBuilder>().addComponents(claimButton)],
        })
      } catch (e) {
        // Message might be deleted
      }
    }
  }

  // Send message in ticket
  const unclaimEmbed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setDescription(
      `## Ticket abgegeben 🔄\n<@${interaction.user.id}> hat ${isApplication ? "diese Bewerbung" : "dieses Ticket"} abgegeben. Es kann jetzt von einem anderen Teammitglied übernommen werden.`,
    )

  await thread.send({ embeds: [unclaimEmbed] })

  await interaction.editReply({
    content: `Du hast ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} abgegeben.`,
  })
}
