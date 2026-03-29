import {
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type TextChannel,
  type ThreadChannel,
  type GuildMember,
  type Client,
} from "discord.js"
import { Ticket, type ITicket } from "../models/Ticket"
import { GuildConfig, type IGuildConfig } from "../models/GuildConfig"
import { EMBED_COLOR, EMOJIS, TICKET_STATUS, TICKET_TYPES, CATEGORY_NAMES } from "../config/constants"
import { generateFinalSummary } from "./aiService"
import { createTranscript } from "./transcriptService"

export async function sendToSupport(interaction: ButtonInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  // Only owner can send to support
  if (interaction.user.id !== ticket.ownerId) {
    await interaction.editReply({
      content: "Nur der Ticket-Ersteller kann das Ticket absenden.",
    })
    return
  }

  // Check status
  if (ticket.status === TICKET_STATUS.READY_FOR_CLAIM || ticket.status === TICKET_STATUS.CLAIMED) {
    await interaction.editReply({
      content: "Das Ticket wurde bereits abgesendet.",
    })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  if (!config || !config.claimChannelId) {
    await interaction.editReply({
      content: "Das System ist nicht korrekt konfiguriert.",
    })
    return
  }

  // Generate final AI summary
  const thread = interaction.channel as ThreadChannel
  await thread.send({
    embeds: [new EmbedBuilder().setDescription(`${EMOJIS.LOADING} Erstelle Zusammenfassung...`).setColor(EMBED_COLOR)],
  })

  const summary = await generateFinalSummary(ticket)
  ticket.aiSummary = summary
  ticket.status = TICKET_STATUS.READY_FOR_CLAIM
  await ticket.save()

  const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION
  const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Nicht kategorisiert"

  const summaryEmbed = new EmbedBuilder()
    .setTitle(`${EMOJIS.CHECK} Zusammenfassung erstellt`)
    .setColor(EMBED_COLOR)
    .setDescription(summary)
    .setFooter({
      text: `Dein ${isApplication ? "Bewerbungs-Ticket" : "Support-Ticket"} kann nun übernommen werden.`,
    })
    .setTimestamp()

  await thread.send({ embeds: [summaryEmbed] })

  // Post in claim channel
  const claimChannel = interaction.guild?.channels.cache.get(config.claimChannelId) as TextChannel
  if (claimChannel) {
    const claimEmbed = new EmbedBuilder()
      .setTitle(
        `${isApplication ? EMOJIS.APPLICATION : EMOJIS.TICKET} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber}`,
      )
      .setColor(EMBED_COLOR)
      .addFields(
        { name: "Erstellt von", value: `<@${ticket.ownerId}>`, inline: true },
        { name: "Typ", value: isApplication ? "Bewerbung" : "Support", inline: true },
        { name: "Kategorie", value: categoryName, inline: true },
        { name: "Erstellt am", value: `<t:${Math.floor(ticket.createdAt.getTime() / 1000)}:R>`, inline: true },
        { name: "Zusammenfassung", value: summary.length > 1000 ? summary.substring(0, 997) + "..." : summary },
      )
      .setFooter({ text: `Ticket-ID: ${ticket.ticketId}` })
      .setTimestamp()

    const claimButton = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_claim_${ticket.ticketId}`)
        .setLabel("Ticket übernehmen")
        .setEmoji(EMOJIS.CLAIM)
        .setStyle(ButtonStyle.Primary),
    )

    const claimMessage = await claimChannel.send({
      embeds: [claimEmbed],
      components: [claimButton],
    })

    ticket.claimMessageId = claimMessage.id
    await ticket.save()
  }

  await interaction.editReply({
    content: `Dein ${isApplication ? "Bewerbungs-Ticket" : "Support-Ticket"} wurde abgesendet. Ein Teammitglied wird sich bald melden.`,
  })
}

export async function performCloseTicket(
  interaction: ButtonInteraction | ChatInputCommandInteraction,
  ticket: ITicket,
  config: IGuildConfig | null,
) {
  const thread = interaction.channel as ThreadChannel

  // Create transcript
  const transcriptData = await createTranscript(ticket, thread)

  // Update ticket
  ticket.status = TICKET_STATUS.CLOSED
  ticket.closedAt = new Date()
  ticket.closeRequestedAt = null
  ticket.closeRequestedBy = null
  ticket.closeScheduledAt = null
  ticket.transcript = {
    transcriptId: transcriptData.transcriptId,
    token: transcriptData.token,
    fileName: transcriptData.fileName,
    expiresAt: transcriptData.expiresAt,
  }
  await ticket.save()

  const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION
  const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Nicht kategorisiert"

  // Update claim message if exists
  if (ticket.claimMessageId && config?.claimChannelId) {
    const claimChannel = interaction.guild?.channels.cache.get(config.claimChannelId) as TextChannel
    if (claimChannel) {
      try {
        const claimMessage = await claimChannel.messages.fetch(ticket.claimMessageId)
        await claimMessage.edit({
          embeds: [
            EmbedBuilder.from(claimMessage.embeds[0])
              .setColor(EMBED_COLOR)
              .setTitle(
                `${EMOJIS.CLOSE} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} (Geschlossen)`,
              ),
          ],
          components: [],
        })
      } catch (e) {
        // Message might be deleted
      }
    }
  }

  // Generate transcript URL
  const transcriptUrl = `${process.env.TRANSCRIPT_PUBLIC_BASE}/transcripts/${transcriptData.transcriptId}?t=${transcriptData.token}`

  const transcriptButton = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setLabel("Transkript öffnen")
      .setEmoji(EMOJIS.WEB)
      .setStyle(ButtonStyle.Link)
      .setURL(transcriptUrl),
  )

  if (config?.transcriptChannelId) {
    const transcriptChannel = interaction.guild?.channels.cache.get(config.transcriptChannelId) as TextChannel
    if (transcriptChannel) {
      const transcriptEmbed = new EmbedBuilder()
        .setTitle(`${EMOJIS.CLOSE} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} geschlossen`)
        .setColor(EMBED_COLOR)
        .addFields(
          { name: "Erstellt von", value: `<@${ticket.ownerId}>`, inline: true },
          { name: "Geschlossen von", value: `<@${interaction.user.id}>`, inline: true },
          { name: "Bearbeitet von", value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : "Niemand", inline: true },
          { name: "Typ", value: isApplication ? "Bewerbung" : "Support", inline: true },
          { name: "Kategorie", value: categoryName, inline: true },
          { name: "Erstellt am", value: `<t:${Math.floor(ticket.createdAt.getTime() / 1000)}:F>`, inline: true },
        )
        .setFooter({ text: `Ticket-ID: ${ticket.ticketId}` })
        .setTimestamp()

      if (ticket.aiSummary) {
        transcriptEmbed.addFields({
          name: "Zusammenfassung",
          value: ticket.aiSummary.length > 1000 ? ticket.aiSummary.substring(0, 997) + "..." : ticket.aiSummary,
        })
      }

      await transcriptChannel.send({
        embeds: [transcriptEmbed],
        components: [transcriptButton],
      })
    }
  }

  // Delete thread after interaction is complete
  setTimeout(async () => {
    try {
      await thread.delete()
    } catch (e) {
      // Fallback: archive if delete fails
      try {
        await thread.setArchived(true)
      } catch (e2) {
        console.error("Fehler beim Schließen des Threads:", e2)
      }
    }
  }, 1000)
}

export async function closeTicket(interaction: ButtonInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })

  const member = interaction.member as GuildMember | null
  const isOwner = interaction.user.id === ticket.ownerId
  const isClaimer = interaction.user.id === ticket.claimedBy
  const isSupport = config?.supportRoleId && member ? member.roles.cache.has(config.supportRoleId) : false
  const isApplicationRole =
    config?.applicationRoleId && member ? member.roles.cache.has(config.applicationRoleId) : false
  const isAdmin = member ? member.permissions.has("Administrator") : false

  if (!isOwner && !isClaimer && !isSupport && !isApplicationRole && !isAdmin) {
    await interaction.editReply({
      content: "Du hast keine Berechtigung, dieses Ticket zu schließen.",
    })
    return
  }

  if (ticket.status === TICKET_STATUS.CLOSED) {
    await interaction.editReply({ content: "Das Ticket ist bereits geschlossen." })
    return
  }

  await performCloseTicket(interaction, ticket, config)
  await interaction.editReply({ content: "Das Ticket wurde geschlossen." })
}

export async function reopenTicket(interaction: ButtonInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })

  const member = interaction.member as GuildMember | null
  const isSupport = config?.supportRoleId && member ? member.roles.cache.has(config.supportRoleId) : false
  const isApplicationRole =
    config?.applicationRoleId && member ? member.roles.cache.has(config.applicationRoleId) : false
  const isAdmin = member ? member.permissions.has("Administrator") : false

  if (!isSupport && !isApplicationRole && !isAdmin) {
    await interaction.editReply({
      content: "Nur Teammitglieder können Tickets wieder öffnen.",
    })
    return
  }

  if (ticket.status !== TICKET_STATUS.CLOSED) {
    await interaction.editReply({ content: "Das Ticket ist nicht geschlossen." })
    return
  }

  // Reopen
  ticket.status = ticket.claimedBy ? TICKET_STATUS.CLAIMED : TICKET_STATUS.OPEN
  ticket.closedAt = null
  await ticket.save()

  const thread = interaction.channel as ThreadChannel
  await thread.setArchived(false)

  const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION

  const reopenEmbed = new EmbedBuilder()
    .setTitle(`Ticket wieder geöffnet ${EMOJIS.REOPEN}`)
    .setDescription(
      `Dieses ${isApplication ? "Bewerbungs-Ticket" : "Support-Ticket"} wurde von <@${interaction.user.id}> wieder geöffnet.`,
    )
    .setColor(EMBED_COLOR)

  await thread.send({ embeds: [reopenEmbed] })

  await interaction.editReply({ content: "Das Ticket wurde wieder geöffnet." })
}

export async function cancelCloseRequest(interaction: ButtonInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  // Only ticket owner can cancel
  if (interaction.user.id !== ticket.ownerId) {
    await interaction.editReply({ content: "Nur der Ticket-Ersteller kann die Schließung abbrechen." })
    return
  }

  if (ticket.status !== TICKET_STATUS.CLOSE_REQUESTED) {
    await interaction.editReply({ content: "Es wurde keine Schließung angefordert." })
    return
  }

  ticket.status = ticket.claimedBy ? TICKET_STATUS.CLAIMED : TICKET_STATUS.OPEN
  ticket.closeRequestedAt = null
  ticket.closeRequestedBy = null
  ticket.closeScheduledAt = null
  await ticket.save()

  const thread = interaction.channel as ThreadChannel

  const cancelEmbed = new EmbedBuilder()
    .setTitle(`Schließung abgebrochen ${EMOJIS.REOPEN}`)
    .setDescription(`<@${interaction.user.id}> hat die geplante Schließung abgebrochen. Das Ticket bleibt offen.`)
    .setColor(EMBED_COLOR)

  await thread.send({ embeds: [cancelEmbed] })
  await interaction.editReply({ content: "Die Schließung wurde abgebrochen." })
}

export async function confirmCloseRequest(interaction: ButtonInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const ticket = await Ticket.findOne({ threadId: interaction.channelId })
  if (!ticket) {
    await interaction.editReply({ content: "Ticket nicht gefunden." })
    return
  }

  // Only ticket owner can confirm early close
  if (interaction.user.id !== ticket.ownerId) {
    await interaction.editReply({ content: "Nur der Ticket-Ersteller kann die Schließung bestätigen." })
    return
  }

  const config = await GuildConfig.findOne({ guildId: ticket.guildId })
  await performCloseTicket(interaction, ticket, config)
  await interaction.editReply({ content: "Das Ticket wurde geschlossen." })
}

export async function checkScheduledCloses(client: Client) {
  const now = new Date()

  const ticketsToClose = await Ticket.find({
    status: TICKET_STATUS.CLOSE_REQUESTED,
    closeScheduledAt: { $lte: now },
  })

  for (const ticket of ticketsToClose) {
    try {
      const guild = client.guilds.cache.get(ticket.guildId)
      if (!guild) continue

      const thread = guild.channels.cache.get(ticket.threadId) as ThreadChannel
      if (!thread) continue

      const config = await GuildConfig.findOne({ guildId: ticket.guildId })

      // Create transcript
      const transcriptData = await createTranscript(ticket, thread)

      // Update ticket
      ticket.status = TICKET_STATUS.CLOSED
      ticket.closedAt = new Date()
      ticket.closeRequestedAt = null
      ticket.closeRequestedBy = null
      ticket.closeScheduledAt = null
      ticket.transcript = {
        transcriptId: transcriptData.transcriptId,
        token: transcriptData.token,
        fileName: transcriptData.fileName,
        expiresAt: transcriptData.expiresAt,
      }
      await ticket.save()

      const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION
      const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Nicht kategorisiert"

      // Update claim message
      if (ticket.claimMessageId && config?.claimChannelId) {
        const claimChannel = guild.channels.cache.get(config.claimChannelId) as TextChannel
        if (claimChannel) {
          try {
            const claimMessage = await claimChannel.messages.fetch(ticket.claimMessageId)
            await claimMessage.edit({
              embeds: [
                EmbedBuilder.from(claimMessage.embeds[0])
                  .setColor(EMBED_COLOR)
                  .setTitle(
                    `${EMOJIS.CLOSE} ${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} (Geschlossen)`,
                  ),
              ],
              components: [],
            })
          } catch (e) {}
        }
      }

      // Post transcript
      const transcriptUrl = `${process.env.TRANSCRIPT_PUBLIC_BASE}/transcripts/${transcriptData.transcriptId}?t=${transcriptData.token}`

      if (config?.transcriptChannelId) {
        const transcriptChannel = guild.channels.cache.get(config.transcriptChannelId) as TextChannel
        if (transcriptChannel) {
          const transcriptEmbed = new EmbedBuilder()
            .setTitle(`${isApplication ? "Bewerbung" : "Ticket"} #${ticket.ticketNumber} geschlossen ${EMOJIS.CLOSE}`)
            .setColor(EMBED_COLOR)
            .setDescription("Automatisch geschlossen nach Zeitablauf.")
            .addFields(
              { name: "Erstellt von", value: `<@${ticket.ownerId}>`, inline: true },
              { name: "Bearbeitet von", value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : "Niemand", inline: true },
              { name: "Kategorie", value: categoryName, inline: true },
            )
            .setTimestamp()

          const transcriptButton = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setLabel("Transkript öffnen")
              .setEmoji(EMOJIS.WEB)
              .setStyle(ButtonStyle.Link)
              .setURL(transcriptUrl),
          )

          await transcriptChannel.send({ embeds: [transcriptEmbed], components: [transcriptButton] })
        }
      }

      // Delete thread after transcript is posted
      setTimeout(async () => {
        try {
          await thread.delete()
          console.log(`[Ticket] Ticket #${ticket.ticketNumber} automatisch geschlossen und Thread gelöscht`)
        } catch (e) {
          // Fallback: archive if delete fails
          try {
            await thread.setArchived(true)
          } catch (e2) {
            console.error("Fehler beim Schließen des Threads:", e2)
          }
        }
      }, 1000)
    } catch (error) {
      console.error(`Fehler beim automatischen Schließen von Ticket ${ticket.ticketId}:`, error)
    }
  }
}
