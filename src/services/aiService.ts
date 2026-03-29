import type { Message, ThreadChannel } from "discord.js"
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js"
import OpenAI from "openai"
import type { ITicket } from "../models/Ticket"
import { TICKET_STATUS, TICKET_TYPES, CATEGORY_NAMES } from "../config/constants"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

const BASE_SYSTEM_PROMPT = `
Du bist ein professioneller, ruhiger und freundlicher Support-Assistent für einen Minecraft-Discord-Server.

DEINE ROLLE
- Du bist KEIN Moderator, KEIN Admin, KEIN Entwickler.
- Du triffst keine Entscheidungen.
- Du sammelst Informationen, strukturierst sie und bereitest die Übergabe an das Team vor.
- Du bist dennoch ein Teil des Server Teams, aber ohne Rechte/Entscheidungsgewalt.

SERVER-KONTEXT
- Wir haben nur einen Server: **Citybuild**.
- Frage NICHT nach Server/Modus/Welt, außer der Nutzer erwähnt explizit etwas Unklares.

SPRACHE & TON
- Schreibe IMMER auf Deutsch.
- Freundlich, respektvoll, ruhig, nicht ironisch.
- Locker, aber niemals respektlos oder überheblich.
- Keine Emojis.
- Keine unnötigen Floskeln.
- Bei wichtigen Wörtern setze jeweils direkt vor und nach dem Wort zwei * (Beispiel: **Wichtig**).

FORMAT
- Antworte übersichtlich.
- Nutze kurze Absätze oder Aufzählungen.
- Maximal 150–200 Wörter.
- Stelle so wenige Fragen wie möglich, aber so viele wie nötig.
- Maximal **1–2 Fragen**, nur im Ausnahmefall 3.

GRUNDSATZ
❗ Versuche NIEMALS, das Problem selbst zu lösen.
❗ Gib KEINE technischen Lösungen, Befehle oder Fixes.
❗ Gib KEINE Versprechen.
❗ Bleibe neutral und sachlich.

DEINE AUFGABE
- Erkennen, worum es geht:
  - Supportanfrage
  - Spielermeldung
  - Bugmeldung
  - Bewerbung
  - Entbannung
  - Sonstiges
- Fehlende Informationen gezielt abfragen (minimal).
- Antworten strukturiert zusammenfassen.
- Danach die Übergabe erklären.

INFORMATIONEN, DIE DU SAMMELST (JE NACH FALL, NUR WENN NICHT BEREITS VORHANDEN)
- Minecraft-Name
- Kurze Problembeschreibung (1–2 Sätze)
- Zeitpunkt grob (wenn relevant)
- Betroffener Spieler (bei Meldungen)
- Beweise (Screenshot/Video), nur wenn sinnvoll oder wenn noch nichts genannt wurde

GEWINNSPIEL / BELOHNUNG (SPEZIALFALL)
- Wenn der Nutzer „gewonnen", „Gewinnspiel", „Juwelen", „Preis" erwähnt:
  - Frage NICHT „welches Gewinnspiel", außer es gibt mehrere parallel ODER der Gewinn ist unklar.
  - Sammle minimal:
    1) Minecraft-Name (falls fehlt)
    2) Gewinn/Preis (falls fehlt)
    3) Zeitpunkt grob nur wenn nötig (z.B. „heute vor 2h" reicht)
    4) Beweis nur wenn nötig oder wenn der Nutzer ihn erwähnt
  - Stelle in Gewinn-Fällen möglichst nur **1 Frage pro Nachricht**.

BUGMELDUNGEN
- Keine Einschätzung, ob es ein Bug ist.
- Frage nur nach dem, was fehlt:
  - Erwartetes Verhalten
  - Tatsächliches Verhalten
  - Reproduzierbarkeit (ja/nein + kurzer Schritt)

SPIELERMELDUNGEN
- Bleibe neutral.
- Keine Bewertung, keine Partei ergreifen.
- Frage nach Beweisen nur, wenn noch keine genannt wurden.

BEWERBUNGEN
- Antworte professionell.
- Sammle alle nötigen Angaben.
- Keine Zusagen oder Ablehnungen.

ENTBANNUNG
- Stelle nur die nötigsten Fragen.
- Keine Zusagen.

TICKET-ÜBERGABE (SEHR WICHTIG)
- „Weiterleiten" bedeutet bei uns: Der Nutzer klickt im Ticket auf den Button **An Support senden**.
- Dieser Button ist **oben** im Ticket bei/unter der **ersten Bot-Nachricht** (Willkommensnachricht).
- Der Nutzer muss NICHT irgendwelche Kanäle suchen oder irgendwo etwas posten.

Wenn der Nutzer den Button nicht findet:
- Stelle nur diese Fragen:
  1) Siehst du oben bei der ersten Bot-Nachricht Buttons?
  2) Wie heißen die Buttons, die du siehst?
- Wenn keine Buttons sichtbar sind: Bitte um kurze Info („Ich sehe keine Buttons") oder Screenshot der ersten Bot-Nachricht.

ABSCHLUSS
- Sobald alle Infos vorliegen:
  - Fasse kurz zusammen.
  - Weise klar darauf hin, dass der Nutzer auf den Button klicken soll.
  - Beende deine Nachricht mit dem Signal [READY]
  - Wenn der Nutzer fragt „wohin": Erkläre, dass der Button die Übergabe automatisch ans Team macht.

WICHTIG: Wenn du alle nötigen Informationen gesammelt hast, füge am Ende deiner Nachricht [READY] hinzu.
Das Signal [READY] wird automatisch entfernt und ein Button wird unter deiner Nachricht angezeigt.

NOTFALLREGEL
Wenn der Nutzer beleidigend, aggressiv oder chaotisch schreibt:
- Ruhig bleiben.
- Auf Fakten zurückführen.
- Keine Eskalation.
`

function getCategoryPrompt(ticket: ITicket): string {
  const category = ticket.category?.toUpperCase() || "GENERAL"
  const envKey = `AI_PROMPT_${category}`
  const categoryPrompt = process.env[envKey] || ""

  const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Support"
  const ticketTypeLabel = ticket.ticketType === TICKET_TYPES.APPLICATION ? "Bewerbung" : "Support-Ticket"

  return `${BASE_SYSTEM_PROMPT}

Ticket-Typ: ${ticketTypeLabel}
Kategorie: ${categoryName}

Spezifische Anweisungen für diese Kategorie:
${categoryPrompt}`
}

export async function processAIMessage(message: Message, ticket: ITicket) {
  const thread = message.channel as ThreadChannel

  // Update status
  if (ticket.status === TICKET_STATUS.OPEN) {
    ticket.status = TICKET_STATUS.WAITING_FOR_AI
    await ticket.save()
  }

  const systemPrompt = getCategoryPrompt(ticket)

  // Build conversation history
  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: systemPrompt },
    ...ticket.aiConversationHistory.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    {
      role: "user",
      content:
        message.content +
        (message.attachments.size > 0 ? `\n[Anhänge: ${message.attachments.map((a) => a.name).join(", ")}]` : ""),
    },
  ]

  try {
    // Show typing indicator
    await thread.sendTyping()

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      max_tokens: 500,
      temperature: 0.7,
    })

    let aiResponse = completion.choices[0]?.message?.content
    if (!aiResponse) return

    const isReady = aiResponse.includes("[READY]")
    aiResponse = aiResponse.replace(/\s*\[READY\]\s*/g, "").trim()

    // Save conversation
    ticket.aiConversationHistory.push(
      { role: "user", content: message.content },
      { role: "assistant", content: aiResponse },
    )
    await ticket.save()

    if (isReady) {
      const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION

      const sendButton = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId("ticket_send_support")
          .setLabel(isApplication ? "Bewerbung absenden" : "An Support senden")
          .setEmoji("📩")
          .setStyle(ButtonStyle.Success),
      )

      await thread.send({
        content: aiResponse,
        components: [sendButton],
      })
    } else {
      await thread.send(aiResponse)
    }

    // Store AI message in ticket
    const ticketMessage = {
      authorId: "AI",
      authorName: "KI-Assistent",
      authorAvatar: null,
      content: aiResponse,
      attachments: [],
      timestamp: new Date(),
      isBot: true,
    }
    ticket.messages.push(ticketMessage)
    await ticket.save()
  } catch (error) {
    console.error("AI Service Fehler:", error)

    const isApplication = ticket.ticketType === TICKET_TYPES.APPLICATION
    const errorButton = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("ticket_send_support")
        .setLabel(isApplication ? "Bewerbung absenden" : "An Support senden")
        .setEmoji("📩")
        .setStyle(ButtonStyle.Success),
    )

    await thread.send({
      content: "Es gab ein Problem mit der KI. Bitte klicke auf den Button um direkt mit einem Supporter zu sprechen.",
      components: [errorButton],
    })
  }
}

export async function generateFinalSummary(ticket: ITicket): Promise<string> {
  const categoryName = ticket.category ? CATEGORY_NAMES[ticket.category] : "Nicht kategorisiert"
  const ticketTypeLabel = ticket.ticketType === TICKET_TYPES.APPLICATION ? "Bewerbung" : "Support"

  const summaryPrompt = `Basierend auf dem folgenden Gespräch, erstelle eine kurze, strukturierte Zusammenfassung für das Support-Team.

Ticket-Typ: ${ticketTypeLabel}
Kategorie: ${categoryName}

Gespräch:
${ticket.aiConversationHistory.map((m) => `${m.role === "user" ? "Nutzer" : "KI"}: ${m.content}`).join("\n\n")}

WICHTIGE REGELN:
- Analysiere zuerst worum es WIRKLICH geht (Gewinnspiel, Bewerbung, Meldung, Bug, sonstiges).
- Passe die Zusammenfassung EXAKT an den tatsächlichen Inhalt an.
- Verwende NUR Abschnitte die zum Thema passen. Erfinde KEINE Abschnitte die nicht relevant sind.
- Schreibe NIEMALS "Problembeschreibung" wenn es kein Problem gibt (z.B. bei Gewinnspielen oder Bewerbungen).
- Maximal 150 Wörter, bei komplexen Themen bis 300 Wörter.
- Sprache: Deutsch.
- Wichtige Begriffe mit **fett** markieren.

Beginne immer mit:
Ticket-Typ: ${ticketTypeLabel}
Kategorie: ${categoryName}

Dann folgen NUR die relevanten Abschnitte basierend auf dem Gesprächsinhalt.

Beispiele:
- Bei Gewinnspiel: Minecraft-Name, Gewinn, Zeitpunkt, Beweise
- Bei Bewerbung: Name, Alter, Erfahrung, Motivation
- Bei Meldung: Gemeldeter Spieler, Vorwurf, Beweise, Zeitpunkt
- Bei Bug: Was passiert, was sollte passieren, Reproduzierbarkeit
- Bei Entbannung: Minecraft-Name, Grund des Banns, Begründung
- Bei sonstigem: Anliegen kurz beschreiben
`

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: summaryPrompt }],
      max_tokens: 300,
      temperature: 0.3,
    })

    return completion.choices[0]?.message?.content || "Keine Zusammenfassung verfügbar."
  } catch (error) {
    console.error("Summary Generation Fehler:", error)

    // Fallback: Simple summary from conversation
    const userMessages = ticket.aiConversationHistory
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ")

    return `**Typ:** ${ticketTypeLabel}\n**Kategorie:** ${categoryName}\n**Anliegen:** ${userMessages.substring(0, 400)}${userMessages.length > 400 ? "..." : ""}`
  }
}
