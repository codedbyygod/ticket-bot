export const COLORS = {
  PRIMARY: null as unknown as number, // No color (gray/transparent)
  SUCCESS: null as unknown as number, // No color
  ERROR: null as unknown as number, // No color
  WARNING: null as unknown as number, // No color
  INFO: null as unknown as number, // No color
} as const

export const EMBED_COLOR = 0x38383b

export const EMOJIS = {
  TICKET: "🎫",
  SEND: "📨",
  CLOSE: "🔒",
  REOPEN: "🔓",
  TRANSCRIPT: "📝",
  CLAIM: "✋",
  WEB: "🌐",
  AI: "🤖",
  LOADING: "⏳",
  CHECK: "✅",
  SUPPORT: "💬",
  APPLICATION: "📋",
  REPORT: "🚨",
  BUG: "🐛",
  GENERAL: "❓",
  UNBAN: "⚖️",
  HELPER: "🤝",
  CONTENT: "🎬",
  MEDIA: "📸",
  USER_ADD: "➕",
  USER_REMOVE: "➖",
  RENAME: "✏️",
  CLOCK: "⏰",
} as const

export const TICKET_STATUS = {
  OPEN: "OPEN",
  WAITING_FOR_AI: "WAITING_FOR_AI",
  READY_FOR_CLAIM: "READY_FOR_CLAIM",
  CLAIMED: "CLAIMED",
  CLOSED: "CLOSED",
  CLOSE_REQUESTED: "CLOSE_REQUESTED",
} as const

export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS]

export const TICKET_TYPES = {
  SUPPORT: "SUPPORT",
  APPLICATION: "APPLICATION",
} as const

export type TicketType = (typeof TICKET_TYPES)[keyof typeof TICKET_TYPES]

export const SUPPORT_CATEGORIES = {
  REPORT: "report",
  BUG: "bug",
  GENERAL: "general",
  UNBAN: "unban",
} as const

export const APPLICATION_CATEGORIES = {
  HELPER: "helper",
  CONTENT: "content",
  MEDIA: "media",
} as const

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[keyof typeof SUPPORT_CATEGORIES]
export type ApplicationCategory = (typeof APPLICATION_CATEGORIES)[keyof typeof APPLICATION_CATEGORIES]
export type TicketCategory = SupportCategory | ApplicationCategory

export const CATEGORY_NAMES: Record<string, string> = {
  report: "Spieler melden",
  bug: "Fehler melden",
  general: "Allgemeiner Support",
  unban: "Entbannungsantrag",
  helper: "Helfer Bewerbung",
  content: "Content Creator Bewerbung",
  media: "Media Bewerbung",
}

export const CATEGORY_EMOJIS: Record<string, string> = {
  report: "🚨",
  bug: "🐛",
  general: "❓",
  unban: "⚖️",
  helper: "🤝",
  content: "🎬",
  media: "📸",
}

const PUBLIC_BASE = process.env.TRANSCRIPT_PUBLIC_BASE || "http://localhost:8089"

export const BEEBLOCKS_LOGO = `${PUBLIC_BASE}/images/beeblockslogo.jpg`
export const BEEBLOCKS_BANNER = `${PUBLIC_BASE}/images/beeblocksbanner2.jpg`
