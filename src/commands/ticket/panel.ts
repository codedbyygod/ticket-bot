import {
  type ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type TextChannel,
} from "discord.js"
import { GuildConfig } from "../../models/GuildConfig"
import { BEEBLOCKS_LOGO, BEEBLOCKS_BANNER, EMBED_COLOR } from "../../config/constants"

export async function handlePanel(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: ["Ephemeral"] })

  const config = await GuildConfig.findOne({ guildId: interaction.guildId })

  if (!config || !config.panelChannelId) {
    await interaction.editReply({
      content: "Das Ticket-System wurde noch nicht eingerichtet. Nutze `/ticket setup` zuerst.",
    })
    return
  }

  const panelChannel = interaction.guild?.channels.cache.get(config.panelChannelId) as TextChannel

  if (!panelChannel) {
    await interaction.editReply({
      content: "Der Panel-Channel wurde nicht gefunden. Bitte konfiguriere das System erneut.",
    })
    return
  }

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setDescription(
      `## BeeBlocks Support & Bewerbungen\n\n` +
        `Willkommen beim **BeeBlocks.net** Support!\n\n` +
        `Wähle unten aus, was du benötigst:\n\n` +
        `🎫 **Support** - Bei Fragen, Problemen oder Meldungen\n` +
        `📝 **Bewerbung** - Um Teil unseres Teams zu werden\n\n` +
        `**Wie funktioniert es?**\n` +
        `1. Wähle eine Kategorie\n` +
        `2. Beschreibe dein Anliegen unserer KI\n` +
        `3. Die KI sammelt alle wichtigen Infos\n` +
        `4. Ein Teammitglied übernimmt dein Ticket\n\n` +
        `-# Bitte erstelle nur ein Ticket pro Anliegen.`,
    )
    .setThumbnail(BEEBLOCKS_LOGO)
    .setImage(BEEBLOCKS_BANNER)

  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_type_support")
      .setLabel("Support")
      .setEmoji("🎫")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("ticket_type_application")
      .setLabel("Bewerbung")
      .setEmoji("📝")
      .setStyle(ButtonStyle.Primary),
  )

  try {
    await panelChannel.send({ embeds: [embed], components: [buttons] })
    await interaction.editReply({
      content: `Das Ticket-Panel wurde in <#${panelChannel.id}> gepostet.`,
    })
  } catch (error) {
    console.error("Panel-Fehler:", error)
    await interaction.editReply({
      content: "Fehler beim Posten des Panels. Überprüfe die Bot-Berechtigungen.",
    })
  }
}
