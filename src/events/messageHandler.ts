import type { Message } from "discord.js"
import { Ticket } from "../models/Ticket"
import { TICKET_STATUS } from "../config/constants"
import { processAIMessage } from "../services/aiService"

export async function handleMessageCreate(message: Message) {
  // Ignore bot messages
  if (message.author.bot) return

  // Check if message is in a thread
  if (!message.channel.isThread()) return

  // Check if this thread is a ticket
  const ticket = await Ticket.findOne({ threadId: message.channel.id })
  if (!ticket) return

  // Store message in ticket
  const ticketMessage = {
    authorId: message.author.id,
    authorName: message.author.displayName || message.author.username,
    authorAvatar: message.author.displayAvatarURL(),
    content: message.content,
    attachments: message.attachments.map((a) => a.url),
    timestamp: new Date(),
    isBot: false,
  }

  ticket.messages.push(ticketMessage)
  await ticket.save()

  // Process with AI if ticket is in AI phase
  if (ticket.status === TICKET_STATUS.OPEN || ticket.status === TICKET_STATUS.WAITING_FOR_AI) {
    // Only process messages from the ticket owner during AI phase
    if (message.author.id === ticket.ownerId) {
      await processAIMessage(message, ticket)
    }
  }
}
