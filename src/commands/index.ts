import { type Client, type ChatInputCommandInteraction, SlashCommandBuilder, ChannelType } from "discord.js"
import { handleSetup } from "./ticket/setup"
import { handlePanel } from "./ticket/panel"
import { handleInfo } from "./ticket/info"
import { handleAdd } from "./ticket/add"
import { handleRemove } from "./ticket/remove"
import { handleClose } from "./ticket/close"
import { handleCloseRequest } from "./ticket/closerequest"
import { handleRename } from "./ticket/rename"
import { handleUnclaim } from "./ticket/unclaim"

export function registerCommands(client: Client) {
  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return

    try {
      switch (interaction.commandName) {
        case "ticket":
          await handleTicketCommand(interaction)
          break
      }
    } catch (error) {
      console.error("Fehler bei Command-Ausführung:", error)
      const reply = {
        content: "Ein Fehler ist aufgetreten. Bitte versuche es später erneut.",
        flags: ["Ephemeral"] as const,
      }
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(reply)
      } else {
        await interaction.reply(reply)
      }
    }
  })
}

async function handleTicketCommand(interaction: ChatInputCommandInteraction) {
  const subcommand = interaction.options.getSubcommand()

  switch (subcommand) {
    case "setup":
      await handleSetup(interaction)
      break
    case "panel":
      await handlePanel(interaction)
      break
    case "info":
      await handleInfo(interaction)
      break
    case "add":
      await handleAdd(interaction)
      break
    case "remove":
      await handleRemove(interaction)
      break
    case "close":
      await handleClose(interaction)
      break
    case "closerequest":
      await handleCloseRequest(interaction)
      break
    case "rename":
      await handleRename(interaction)
      break
    case "unclaim":
      await handleUnclaim(interaction)
      break
    default:
      await interaction.reply({
        content: "Unbekannter Befehl.",
        flags: ["Ephemeral"],
      })
  }
}

// Command definitions for deployment
export const commands = [
  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Ticket-System Verwaltung")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("setup")
        .setDescription("Konfiguriere das Ticket-System für diesen Server")
        .addChannelOption((option) =>
          option
            .setName("ticket_channel")
            .setDescription("Channel für Ticket-Threads")
            .setRequired(true)
            .addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((option) =>
          option
            .setName("panel_channel")
            .setDescription("Channel für das Ticket-Panel")
            .setRequired(true)
            .addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((option) =>
          option
            .setName("claim_channel")
            .setDescription("Channel für Übernahme-Nachrichten")
            .setRequired(true)
            .addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((option) =>
          option
            .setName("transcript_channel")
            .setDescription("Channel für Transkript-Links nach Ticket-Schließung")
            .setRequired(true)
            .addChannelTypes(ChannelType.GuildText),
        )
        .addRoleOption((option) =>
          option.setName("support_role").setDescription("Rolle für Support-Mitarbeiter").setRequired(true),
        )
        .addRoleOption((option) =>
          option.setName("application_role").setDescription("Rolle für Bewerbungs-Bearbeiter").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("panel").setDescription("Poste das Ticket-Panel im konfigurierten Channel"),
    )
    .addSubcommand((subcommand) => subcommand.setName("info").setDescription("Zeige die aktuelle Konfiguration an"))
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Füge einen Benutzer zum aktuellen Ticket hinzu")
        .addUserOption((option) =>
          option.setName("user").setDescription("Der Benutzer, der hinzugefügt werden soll").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("remove")
        .setDescription("Entferne einen Benutzer aus dem aktuellen Ticket")
        .addUserOption((option) =>
          option.setName("user").setDescription("Der Benutzer, der entfernt werden soll").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) => subcommand.setName("close").setDescription("Schließe das aktuelle Ticket sofort"))
    .addSubcommand((subcommand) =>
      subcommand
        .setName("closerequest")
        .setDescription("Fordere die Schließung des Tickets an (mit Bestätigung)")
        .addStringOption((option) =>
          option
            .setName("time")
            .setDescription("Zeit bis zur automatischen Schließung (z.B. 1h, 30m, 1d)")
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("rename")
        .setDescription("Benenne das aktuelle Ticket um")
        .addStringOption((option) =>
          option.setName("name").setDescription("Der neue Name für das Ticket").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) => subcommand.setName("unclaim").setDescription("Gib das übernommene Ticket wieder ab"))
    .toJSON(),
]
