import type { ThreadChannel, Message } from "discord.js"
import type { ITicket } from "../models/Ticket"
import { randomBytes } from "crypto"
import fs from "fs"
import path from "path"

interface TranscriptData {
  transcriptId: string
  token: string
  fileName: string
  expiresAt: Date
}

export async function createTranscript(ticket: ITicket, thread: ThreadChannel): Promise<TranscriptData> {
  // Generate unique IDs
  const transcriptId = `${ticket.ticketId}-${Date.now()}`
  const token = randomBytes(32).toString("hex")
  const fileName = `${transcriptId}.html`

  // Fetch all messages from thread
  const messages: Message[] = []
  let lastId: string | undefined

  while (true) {
    const fetchedMessages = await thread.messages.fetch({
      limit: 100,
      before: lastId,
    })

    if (fetchedMessages.size === 0) break

    messages.push(...fetchedMessages.values())
    lastId = fetchedMessages.last()?.id
  }

  // Sort by timestamp (oldest first)
  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp)

  // Generate HTML
  const html = generateHtml(ticket, messages)

  // Ensure directory exists
  const transcriptsDir = path.join(process.cwd(), "data", "transcripts")
  if (!fs.existsSync(transcriptsDir)) {
    fs.mkdirSync(transcriptsDir, { recursive: true })
  }

  // Write file
  const filePath = path.join(transcriptsDir, fileName)
  fs.writeFileSync(filePath, html, "utf-8")

  console.log(`[Transcript] Transkript erstellt: ${filePath}`)

  // Set expiration (30 days)
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 30)

  return {
    transcriptId,
    token,
    fileName,
    expiresAt,
  }
}

function generateHtml(ticket: ITicket, messages: Message[]): string {
  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat("de-DE", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  }

  const escapeHtml = (text: string): string => {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;")
  }

  const formatContent = (content: string): string => {
    let formatted = escapeHtml(content)
    // Convert Discord markdown
    formatted = formatted.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    formatted = formatted.replace(/\*(.+?)\*/g, "<em>$1</em>")
    formatted = formatted.replace(/`(.+?)`/g, "<code>$1</code>")
    formatted = formatted.replace(/\n/g, "<br>")
    return formatted
  }

  const messagesHtml = messages
    .map((msg) => {
      const user = msg.author
      const isBot = user.bot
      const avatarUrl = user.displayAvatarURL({ size: 64 })
      const timestamp = formatDate(msg.createdAt)

      let attachmentsHtml = ""
      if (msg.attachments.size > 0) {
        attachmentsHtml = `
        <div class="attachments">
          ${msg.attachments.map((att) => `<a href="${att.url}" target="_blank" class="attachment">${escapeHtml(att.name || "Anhang")}</a>`).join("")}
        </div>
      `
      }

      let embedsHtml = ""
      if (msg.embeds.length > 0) {
        embedsHtml = msg.embeds
          .map((embed) => {
            return `
          <div class="embed" style="border-left-color: ${embed.color ? `#${embed.color.toString(16).padStart(6, "0")}` : "#5865f2"}">
            ${embed.title ? `<div class="embed-title">${escapeHtml(embed.title)}</div>` : ""}
            ${embed.description ? `<div class="embed-description">${formatContent(embed.description)}</div>` : ""}
            ${
              embed.fields.length > 0
                ? `
              <div class="embed-fields">
                ${embed.fields.map((f) => `<div class="embed-field ${f.inline ? "inline" : ""}"><div class="field-name">${escapeHtml(f.name)}</div><div class="field-value">${formatContent(f.value)}</div></div>`).join("")}
              </div>
            `
                : ""
            }
          </div>
        `
          })
          .join("")
      }

      return `
      <div class="message ${isBot ? "bot" : ""}">
        <img src="${avatarUrl}" alt="${escapeHtml(user.username)}" class="avatar">
        <div class="content">
          <div class="header">
            <span class="username" style="color: ${isBot ? "#5865f2" : "#ffffff"}">${escapeHtml(user.username)}</span>
            ${isBot ? '<span class="bot-tag">BOT</span>' : ""}
            <span class="timestamp">${timestamp}</span>
          </div>
          ${msg.content ? `<div class="text">${formatContent(msg.content)}</div>` : ""}
          ${attachmentsHtml}
          ${embedsHtml}
        </div>
      </div>
    `
    })
    .join("")

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Transkript - Ticket #${ticket.ticketNumber}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Segoe UI', 'Helvetica Neue', sans-serif;
      background-color: #36393f;
      color: #dcddde;
      line-height: 1.5;
    }
    
    .container {
      max-width: 1000px;
      margin: 0 auto;
      padding: 20px;
    }
    
    .header-section {
      background: linear-gradient(135deg, #5865f2 0%, #3b44a8 100%);
      padding: 30px;
      border-radius: 12px;
      margin-bottom: 20px;
      color: white;
    }
    
    .header-section h1 {
      font-size: 24px;
      margin-bottom: 15px;
    }
    
    .meta {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 10px;
      font-size: 14px;
    }
    
    .meta-item {
      background: rgba(255,255,255,0.1);
      padding: 10px 15px;
      border-radius: 6px;
    }
    
    .meta-label {
      color: rgba(255,255,255,0.7);
      font-size: 12px;
      margin-bottom: 3px;
    }
    
    .messages {
      background: #36393f;
      border-radius: 12px;
      overflow: hidden;
    }
    
    .message {
      display: flex;
      padding: 12px 20px;
      transition: background 0.1s;
    }
    
    .message:hover {
      background: #32353b;
    }
    
    .message.bot {
      background: rgba(88, 101, 242, 0.05);
    }
    
    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      margin-right: 15px;
      flex-shrink: 0;
    }
    
    .content {
      flex: 1;
      min-width: 0;
    }
    
    .content .header {
      background: none;
      padding: 0;
      margin: 0 0 5px 0;
      border-radius: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .username {
      font-weight: 600;
      font-size: 15px;
    }
    
    .bot-tag {
      background: #5865f2;
      color: white;
      font-size: 10px;
      padding: 2px 5px;
      border-radius: 3px;
      font-weight: 600;
    }
    
    .timestamp {
      color: #72767d;
      font-size: 12px;
    }
    
    .text {
      word-wrap: break-word;
    }
    
    .text code {
      background: #2f3136;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Consolas', monospace;
      font-size: 13px;
    }
    
    .attachments {
      margin-top: 10px;
    }
    
    .attachment {
      display: inline-block;
      background: #2f3136;
      padding: 8px 12px;
      border-radius: 6px;
      color: #00aff4;
      text-decoration: none;
      margin-right: 8px;
      margin-bottom: 8px;
    }
    
    .attachment:hover {
      text-decoration: underline;
    }
    
    .embed {
      background: #2f3136;
      border-left: 4px solid #5865f2;
      border-radius: 4px;
      padding: 12px;
      margin-top: 10px;
      max-width: 520px;
    }
    
    .embed-title {
      font-weight: 600;
      margin-bottom: 8px;
    }
    
    .embed-description {
      font-size: 14px;
      color: #b9bbbe;
    }
    
    .embed-fields {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 10px;
    }
    
    .embed-field {
      flex: 1 1 100%;
    }
    
    .embed-field.inline {
      flex: 1 1 calc(33% - 10px);
      min-width: 150px;
    }
    
    .field-name {
      font-weight: 600;
      font-size: 13px;
      margin-bottom: 4px;
    }
    
    .field-value {
      font-size: 14px;
      color: #b9bbbe;
    }
    
    .footer {
      text-align: center;
      padding: 30px;
      color: #72767d;
      font-size: 13px;
    }
    
    .summary-section {
      background: #2f3136;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 20px;
    }
    
    .summary-section h2 {
      color: #ffffff;
      font-size: 18px;
      margin-bottom: 15px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .summary-content {
      white-space: pre-wrap;
      line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header-section">
      <h1>Ticket #${ticket.ticketNumber}</h1>
      <div class="meta">
        <div class="meta-item">
          <div class="meta-label">Erstellt von</div>
          <div>${escapeHtml(ticket.ownerName)}</div>
          <div style="font-size: 11px; color: rgba(255,255,255,0.5);">ID: ${ticket.ownerId}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Erstellt am</div>
          <div>${formatDate(ticket.createdAt)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Geschlossen am</div>
          <div>${ticket.closedAt ? formatDate(ticket.closedAt) : "-"}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Bearbeitet von</div>
          <div>${ticket.claimedByName ? escapeHtml(ticket.claimedByName) : "-"}</div>
          ${ticket.claimedBy ? `<div style="font-size: 11px; color: rgba(255,255,255,0.5);">ID: ${ticket.claimedBy}</div>` : ""}
        </div>
      </div>
    </div>
    
    ${
      ticket.aiSummary
        ? `
    <div class="summary-section">
      <h2>KI-Zusammenfassung</h2>
      <div class="summary-content">${formatContent(ticket.aiSummary)}</div>
    </div>
    `
        : ""
    }
    
    <div class="messages">
      ${messagesHtml}
    </div>
    
    <div class="footer">
      <p>Transkript generiert am ${formatDate(new Date())}</p>
      <p>Powered by Discord Ticket Bot</p>
    </div>
  </div>
</body>
</html>`
}
