import type { Client } from "discord.js"
import { handleButtonInteraction, handleSelectMenuInteraction } from "./buttonHandler"
import { handleThreadMemberUpdate } from "./threadMemberHandler"
import { handleMessageCreate } from "./messageHandler"
import { checkScheduledCloses } from "../services/ticketActions"

export function registerEvents(client: Client) {
  client.once("ready", () => {
    console.log(`Bot eingeloggt als ${client.user?.tag}`)
    console.log(`Auf ${client.guilds.cache.size} Server(n) aktiv`)

    // Check for scheduled closes every minute
    setInterval(() => {
      checkScheduledCloses(client)
    }, 60 * 1000)
  })

  // Button interactions
  client.on("interactionCreate", async (interaction) => {
    if (interaction.isButton()) {
      await handleButtonInteraction(interaction)
    } else if (interaction.isStringSelectMenu()) {
      await handleSelectMenuInteraction(interaction)
    }
  })

  client.on("threadMembersUpdate", async (addedMembers, removedMembers, thread) => {
    await handleThreadMemberUpdate([...addedMembers.values()], [...removedMembers.values()], thread)
  })

  // Message handling for AI
  client.on("messageCreate", async (message) => {
    await handleMessageCreate(message)
  })

  // Error handling
  client.on("error", (error) => {
    console.error("Discord Client Error:", error)
  })

  process.on("unhandledRejection", (error) => {
    console.error("Unhandled Promise Rejection:", error)
  })
}
