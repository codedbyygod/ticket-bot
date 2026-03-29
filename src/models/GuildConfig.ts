import mongoose, { Schema, type Document } from "mongoose"

export interface IGuildConfig extends Document {
  guildId: string
  ticketChannelId: string | null
  panelChannelId: string | null
  claimChannelId: string | null
  transcriptChannelId: string | null
  supportRoleId: string | null
  applicationRoleId: string | null
  ticketCounter: number
  createdAt: Date
  updatedAt: Date
}

const GuildConfigSchema = new Schema<IGuildConfig>(
  {
    guildId: { type: String, required: true, unique: true },
    ticketChannelId: { type: String, default: null },
    panelChannelId: { type: String, default: null },
    claimChannelId: { type: String, default: null },
    transcriptChannelId: { type: String, default: null },
    supportRoleId: { type: String, default: null },
    applicationRoleId: { type: String, default: null },
    ticketCounter: { type: Number, default: 0 },
  },
  { timestamps: true },
)

export const GuildConfig = mongoose.model<IGuildConfig>("GuildConfig", GuildConfigSchema)
