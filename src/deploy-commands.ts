import { REST, Routes } from "discord.js"
import dotenv from "dotenv"
import { commands } from "./commands"

dotenv.config()

const rest = new REST().setToken(process.env.DISCORD_TOKEN!)

async function deployCommands() {
  try {
    console.log("🔄 Starte Registrierung der Slash-Commands...")

    if (process.env.GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID!, process.env.GUILD_ID), {
        body: commands,
      })
      console.log("✅ Guild-Commands erfolgreich registriert!")
    } else {
      // Globale Commands (kann bis zu 1 Stunde dauern)
      await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID!), {
        body: commands,
      })
      console.log("✅ Globale Slash-Commands erfolgreich registriert!")
    }
  } catch (error) {
    console.error("❌ Fehler bei der Command-Registrierung:", error)
  }
}

deployCommands()
