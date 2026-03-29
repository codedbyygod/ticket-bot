import type { ButtonInteraction, StringSelectMenuInteraction } from "discord.js"
import {
  showSupportCategorySelect,
  showApplicationCategorySelect,
  createTicketWithCategory,
} from "../services/ticketService"
import {
  sendToSupport,
  closeTicket,
  reopenTicket,
  cancelCloseRequest,
  confirmCloseRequest,
} from "../services/ticketActions"
import { claimTicket } from "../services/claimService"
import { TICKET_TYPES, SUPPORT_CATEGORIES, APPLICATION_CATEGORIES, type TicketCategory } from "../config/constants"

export async function handleButtonInteraction(interaction: ButtonInteraction) {
  const { customId } = interaction

  try {
    if (customId === "ticket_create") {
      // Legacy - show support category select
      await showSupportCategorySelect(interaction)
    } else if (customId === "ticket_type_support") {
      await showSupportCategorySelect(interaction)
    } else if (customId === "ticket_type_application") {
      await showApplicationCategorySelect(interaction)
    } else if (customId === "ticket_send_support") {
      await sendToSupport(interaction)
    } else if (customId === "ticket_close") {
      await closeTicket(interaction)
    } else if (customId === "ticket_reopen") {
      await reopenTicket(interaction)
    } else if (customId === "ticket_cancel_close") {
      await cancelCloseRequest(interaction)
    } else if (customId === "ticket_confirm_close") {
      await confirmCloseRequest(interaction)
    } else if (customId.startsWith("ticket_claim_")) {
      const ticketId = customId.replace("ticket_claim_", "")
      await claimTicket(interaction, ticketId)
    }
  } catch (error) {
    console.error("Button-Handler Fehler:", error)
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
}

export async function handleSelectMenuInteraction(interaction: StringSelectMenuInteraction) {
  const { customId, values } = interaction
  const selectedValue = values[0] as TicketCategory

  try {
    if (customId === "ticket_category_support") {
      const validCategories = Object.values(SUPPORT_CATEGORIES)
      if (validCategories.includes(selectedValue as any)) {
        await createTicketWithCategory(interaction, TICKET_TYPES.SUPPORT, selectedValue)
      }
    } else if (customId === "ticket_category_application") {
      const validCategories = Object.values(APPLICATION_CATEGORIES)
      if (validCategories.includes(selectedValue as any)) {
        await createTicketWithCategory(interaction, TICKET_TYPES.APPLICATION, selectedValue)
      }
    }
  } catch (error) {
    console.error("Select-Menu-Handler Fehler:", error)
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
}
