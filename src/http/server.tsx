import express from "express"
import path from "path"
import fs from "fs"
import { Ticket } from "../models/Ticket"

const app = express()

// Middleware
app.use(express.json())

app.use("/images", express.static(path.join(process.cwd(), "public", "images")))

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() })
})

// Transcript endpoint
app.get("/transcripts/:transcriptId", async (req, res) => {
  try {
    const { transcriptId } = req.params
    const token = req.query.t as string | undefined

    console.log(`[v0] Transkript angefordert: ${transcriptId}, token: ${token ? "vorhanden" : "fehlt"}`)

    const transcriptsDir = path.join(process.cwd(), "data", "transcripts")
    const filePath = path.join(transcriptsDir, `${transcriptId}.html`)

    console.log(`[v0] Suche Datei: ${filePath}`)
    console.log(`[v0] Datei existiert: ${fs.existsSync(filePath)}`)

    // Always try to serve the file directly first (simplest approach)
    if (fs.existsSync(filePath)) {
      // File exists - try DB validation if token provided
      if (token) {
        const ticket = await Ticket.findOne({ "transcript.transcriptId": transcriptId })
        console.log(`[v0] DB-Eintrag gefunden: ${ticket ? "ja" : "nein"}`)

        if (ticket?.transcript?.token && ticket.transcript.token !== token) {
          res.status(403).send(`
            <!DOCTYPE html>
            <html>
            <head><title>Zugriff verweigert</title></head>
            <body style="font-family: sans-serif; padding: 40px; text-align: center;">
              <h1 style="color: #e74c3c;">Zugriff verweigert</h1>
              <p>Ungültiger Token.</p>
            </body>
            </html>
          `)
          return
        }

        if (ticket?.transcript?.expiresAt && new Date() > ticket.transcript.expiresAt) {
          res.status(410).send(`
            <!DOCTYPE html>
            <html>
            <head><title>Abgelaufen</title></head>
            <body style="font-family: sans-serif; padding: 40px; text-align: center;">
              <h1 style="color: #f39c12;">Transkript abgelaufen</h1>
              <p>Dieses Transkript ist nicht mehr verfügbar.</p>
            </body>
            </html>
          `)
          return
        }
      }

      const htmlContent = fs.readFileSync(filePath, "utf-8")
      res.setHeader("Content-Type", "text/html; charset=utf-8")
      res.send(htmlContent)
      return
    }

    console.log(`[v0] Datei nicht gefunden: ${filePath}`)

    // File not found - list what IS in the directory for debugging
    if (fs.existsSync(transcriptsDir)) {
      const files = fs.readdirSync(transcriptsDir)
      console.log(`[v0] Dateien im Verzeichnis: ${files.join(", ")}`)
    } else {
      console.log(`[v0] Verzeichnis existiert nicht: ${transcriptsDir}`)
    }

    res.status(404).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Nicht gefunden</title></head>
      <body style="font-family: sans-serif; padding: 40px; text-align: center;">
        <h1 style="color: #e74c3c;">Transkript nicht gefunden</h1>
        <p>Das angeforderte Transkript existiert nicht oder wurde gelöscht.</p>
        <p style="color: #888; font-size: 12px;">ID: ${transcriptId}</p>
      </body>
      </html>
    `)
  } catch (error) {
    console.error("Fehler beim Laden des Transkripts:", error)
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Fehler</title></head>
      <body style="font-family: sans-serif; padding: 40px; text-align: center;">
        <h1 style="color: #e74c3c;">Serverfehler</h1>
        <p>Beim Laden des Transkripts ist ein Fehler aufgetreten.</p>
      </body>
      </html>
    `)
  }
})

export function startHttpServer(port: number): void {
  app.listen(port, "0.0.0.0", () => {
    console.log(`HTTP Server gestartet auf Port ${port}`)
  })
}
