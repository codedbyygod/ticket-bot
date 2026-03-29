import mongoose, { Schema, type Document } from "mongoose"
import {
  type TicketStatus,
  type TicketType,
  type TicketCategory,
  TICKET_STATUS,
  TICKET_TYPES,
} from "../config/constants"

export interface ITicketMessage {
  authorId: string
  authorName: string
  authorAvatar: string | null
  content: string
  attachments: string[]
  timestamp: Date
  isBot: boolean
}

export interface ITicket extends Document {
  ticketId: string
  ticketNumber: number
  guildId: string
  ownerId: string
  ownerName: string
  threadId: string
  status: TicketStatus
  ticketType: TicketType
  category: TicketCategory | null
  claimedBy: string | null
  claimedByName: string | null
  additionalMembers: string[]
  closeRequestedAt: Date | null
  closeRequestedBy: string | null
  closeScheduledAt: Date | null
  aiSummary: string | null
  aiConversationHistory: { role: string; content: string }[]
  messages: ITicketMessage[]
  transcript: {
    transcriptId: string | null
    token: string | null
    fileName: string | null
    expiresAt: Date | null
  }
  claimMessageId: string | null
  createdAt: Date
  updatedAt: Date
  closedAt: Date | null
}

const TicketMessageSchema = new Schema<ITicketMessage>({
  authorId: { type: String, required: true },
  authorName: { type: String, required: true },
  authorAvatar: { type: String, default: null },
  content: { type: String, default: "" },
  attachments: { type: [String], default: [] },
  timestamp: { type: Date, default: Date.now },
  isBot: { type: Boolean, default: false },
})

const TicketSchema = new Schema<ITicket>(
  {
    ticketId: { type: String, required: true, unique: true },
    ticketNumber: { type: Number, required: true },
    guildId: { type: String, required: true },
    ownerId: { type: String, required: true },
    ownerName: { type: String, required: true },
    threadId: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.OPEN,
    },
    ticketType: {
      type: String,
      enum: Object.values(TICKET_TYPES),
      default: TICKET_TYPES.SUPPORT,
    },
    category: { type: String, default: null },
    claimedBy: { type: String, default: null },
    claimedByName: { type: String, default: null },
    additionalMembers: { type: [String], default: [] },
    closeRequestedAt: { type: Date, default: null },
    closeRequestedBy: { type: String, default: null },
    closeScheduledAt: { type: Date, default: null },
    aiSummary: { type: String, default: null },
    aiConversationHistory: { type: [{ role: String, content: String }], default: [] },
    messages: { type: [TicketMessageSchema], default: [] },
    transcript: {
      transcriptId: { type: String, default: null },
      token: { type: String, default: null },
      fileName: { type: String, default: null },
      expiresAt: { type: Date, default: null },
    },
    claimMessageId: { type: String, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

// Indexes for efficient queries
TicketSchema.index({ guildId: 1, status: 1 })
TicketSchema.index({ threadId: 1 })
TicketSchema.index({ "transcript.transcriptId": 1 })
TicketSchema.index({ closeScheduledAt: 1 })

export const Ticket = mongoose.model<ITicket>("Ticket", TicketSchema)
