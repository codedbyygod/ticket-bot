import {
  type ButtonInteraction,
  type StringSelectMenuInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  type TextChannel,
  ChannelType,
  ThreadAutoArchiveDuration,
} from "discord.js"
import { v4 as uuidv4 } from "uuid"
import { GuildConfig } from "../models/GuildConfig"
import { Ticket } from "../models/Ticket"
import {
  TICKET_STATUS,
  TICKET_TYPES,
  SUPPORT_CATEGORIES,
  APPLICATION_CATEGORIES,
  CATEGORY_NAMES,
  CATEGORY_EMOJIS,
  BEEBLOCKS_LOGO,
  EMBED_COLOR,
  type TicketType,
  type TicketCategory,
} from "../config/constants"

export async function showSupportCategorySelect(interaction: ButtonInteraction) {
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("ticket_category_support")
    .setPlaceholder("Wähle eine Support-Kategorie...")
    .addOptions([
      {
        label: CATEGORY_NAMES[SUPPORT_CATEGORIES.REPORT],
        value: SUPPORT_CATEGORIES.REPORT,
        description: "Melde einen Spieler wegen Regelverstoß",
        emoji: CATEGORY_EMOJIS[SUPPORT_CATEGORIES.REPORT],
      },
      {
        label: CATEGORY_NAMES[SUPPORT_CATEGORIES.BUG],
        value: SUPPORT_CATEGORIES.BUG,
        description: "Melde einen technischen Fehler",
        emoji: CATEGORY_EMOJIS[SUPPORT_CATEGORIES.BUG],
      },
      {
        label: CATEGORY_NAMES[SUPPORT_CATEGORIES.GENERAL],
        value: SUPPORT_CATEGORIES.GENERAL,
        description: "Allgemeine Fragen und Hilfe",
        emoji: CATEGORY_EMOJIS[SUPPORT_CATEGORIES.GENERAL],
      },
      {
        label: CATEGORY_NAMES[SUPPORT_CATEGORIES.UNBAN],
        value: SUPPORT_CATEGORIES.UNBAN,
        description: "Beantrage eine Entbannung",
        emoji: CATEGORY_EMOJIS[SUPPORT_CATEGORIES.UNBAN],
      },
    ])

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu)

  await interaction.reply({
    content: "**Wähle eine Support-Kategorie:**",
    components: [row],
    flags: ["Ephemeral"],
  })
}

export async function showApplicationCategorySelect(interaction: ButtonInteraction) {
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("ticket_category_application")
    .setPlaceholder("Wähle eine Bewerbungs-Kategorie...")
    .addOptions([
      {
        label: CATEGORY_NAMES[APPLICATION_CATEGORIES.HELPER],
        value: APPLICATION_CATEGORIES.HELPER,
        description: "Bewirb dich als Helfer im Team",
        emoji: CATEGORY_EMOJIS[APPLICATION_CATEGORIES.HELPER],
      },
      {
        label: CATEGORY_NAMES[APPLICATION_CATEGORIES.CONTENT],
        value: APPLICATION_CATEGORIES.CONTENT,
        description: "Bewirb dich als Content Creator",
        emoji: CATEGORY_EMOJIS[APPLICATION_CATEGORIES.CONTENT],
      },
      {
        label: CATEGORY_NAMES[APPLICATION_CATEGORIES.MEDIA],
        value: APPLICATION_CATEGORIES.MEDIA,
        description: "Bewirb dich als Media Team Mitglied",
        emoji: CATEGORY_EMOJIS[APPLICATION_CATEGORIES.MEDIA],
      },
    ])

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu)

  await interaction.reply({
    content: "**Wähle eine Bewerbungs-Kategorie:**",
    components: [row],
    flags: ["Ephemeral"],
  })
}

export async function createTicketWithCategory(
  interaction: StringSelectMenuInteraction,
  ticketType: TicketType,
  category: TicketCategory,
) {
  await interaction.deferUpdate()

  const config = await GuildConfig.findOne({ guildId: interaction.guildId })

  if (!config || !config.ticketChannelId) {
    await interaction.followUp({
      content: "Das Ticket-System wurde noch nicht eingerichtet. Bitte kontaktiere einen Administrator.",
      flags: ["Ephemeral"],
    })
    return
  }

  const isApplication = ticketType === TICKET_TYPES.APPLICATION

  const existingTicket = await Ticket.findOne({
    guildId: interaction.guildId,
    ownerId: interaction.user.id,
    ticketType: ticketType,
    status: { $ne: TICKET_STATUS.CLOSED },
  })

  if (existingTicket) {
    await interaction.followUp({
      content: `Du hast bereits ein offenes ${isApplication ? "Bewerbungs" : "Support"}-Ticket: <#${existingTicket.threadId}>`,
      flags: ["Ephemeral"],
    })
    return
  }

  const ticketChannel = interaction.guild?.channels.cache.get(config.ticketChannelId) as TextChannel
  if (!ticketChannel) {
    await interaction.followUp({
      content: "Der Ticket-Channel wurde nicht gefunden. Bitte kontaktiere einen Administrator.",
      flags: ["Ephemeral"],
    })
    return
  }

  // Increment ticket counter
  config.ticketCounter += 1
  await config.save()

  const ticketNumber = config.ticketCounter
  const ticketId = uuidv4()
  const categoryName = CATEGORY_NAMES[category]
  const categoryEmoji = CATEGORY_EMOJIS[category]

  try {
    // Create private thread
    const threadName = `${isApplication ? "bewerbung" : "ticket"}-${ticketNumber.toString().padStart(4, "0")}-${category}`
    const thread = await ticketChannel.threads.create({
      name: threadName,
      type: ChannelType.PrivateThread,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
      reason: `${isApplication ? "Bewerbung" : "Ticket"} #${ticketNumber} erstellt von ${interaction.user.tag}`,
    })

    // Add only the ticket owner
    await thread.members.add(interaction.user.id)

    // Create ticket in database
    const ticket = new Ticket({
      ticketId,
      ticketNumber,
      guildId: interaction.guildId,
      ownerId: interaction.user.id,
      ownerName: interaction.user.displayName || interaction.user.username,
      threadId: thread.id,
      status: TICKET_STATUS.OPEN,
      ticketType,
      category,
    })
    await ticket.save()

    const welcomeEmbed = new EmbedBuilder()
      .setColor(EMBED_COLOR)
      .setDescription(
        `## Ticket #${ticketNumber} - ${categoryName} ${categoryEmoji}\n` +
          `Willkommen im **BeeBlocks Support** <@${interaction.user.id}>!\n\n` +
          `Beschreibe dein Anliegen. Die KI stellt dir gezielte Rückfragen, damit wir dir schneller helfen können.\n` +
          `-# Umso mehr Details du gibst desto schneller können wir dir helfen.`,
      )
      .setThumbnail(BEEBLOCKS_LOGO)

    const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("ticket_send_support")
        .setLabel(isApplication ? "Bewerbung absenden" : "An Support senden")
        .setEmoji("📩")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId("ticket_close")
        .setLabel("Ticket schliessen")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger),
    )

    await thread.send({ embeds: [welcomeEmbed], components: [buttons] })

    await interaction.followUp({
      content: `Dein ${isApplication ? "Bewerbungs-Ticket" : "Support-Ticket"} wurde erstellt: <#${thread.id}>`,
      flags: ["Ephemeral"],
    })
  } catch (error) {
    console.error("Ticket-Erstellung Fehler:", error)
    await interaction.followUp({
      content: "Fehler beim Erstellen des Tickets. Bitte versuche es später erneut.",
      flags: ["Ephemeral"],
    })
  }
}

// Legacy function for old button
export async function createTicket(interaction: ButtonInteraction) {
  await showSupportCategorySelect(interaction)
}
