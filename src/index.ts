import { Client, GatewayIntentBits, Partials } from "discord.js"
import mongoose from "mongoose"
import dotenv from "dotenv"
import { registerCommands } from "./commands"
import { registerEvents } from "./events"
import { startHttpServer } from "./http/server"

dotenv.config()

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.ThreadMember],
})

async function main() {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://mongo:27017/supreme_ticket_bot"
    console.log("Verbinde mit MongoDB:", mongoUri)
    await mongoose.connect(mongoUri)
    console.log("MongoDB verbunden")

    // Register commands and events
    registerCommands(client)
    registerEvents(client)

    // Start HTTP server for transcripts
    const httpPort = Number.parseInt(process.env.TRANSCRIPT_HTTP_PORT || process.env.HTTP_PORT || "8080")
    startHttpServer(httpPort)

    // Login to Discord
    console.log("🤖 Starte Discord Bot...")
    await client.login(process.env.DISCORD_TOKEN)
    console.log("✅ Bot ist online!")
  } catch (error) {
    console.error("❌ Fehler beim Starten:", error)
    process.exit(1)
  }
}

main()
