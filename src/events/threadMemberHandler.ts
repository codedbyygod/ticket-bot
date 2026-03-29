import type { ThreadMember, AnyThreadChannel, PartialThreadMember } from "discord.js"
import { Ticket } from "../models/Ticket"
import { GuildConfig } from "../models/GuildConfig"
import { TICKET_STATUS } from "../config/constants"

export async function handleThreadMemberUpdate(
  addedMembers: (ThreadMember<boolean> | PartialThreadMember)[],
  _removedMembers: (ThreadMember<boolean> | PartialThreadMember)[],
  thread: AnyThreadChannel,
) {
  // Check if this thread is a ticket
  const ticket = await Ticket.findOne({ threadId: thread.id })
  if (!ticket) return

  // If ticket is claimed, enforce claim-lock
  if (ticket.status === TICKET_STATUS.CLAIMED && ticket.claimedBy) {
    const config = await GuildConfig.findOne({ guildId: ticket.guildId })
    if (!config) return

    for (const member of addedMembers) {
      const memberId = member.id

      // Skip the owner, claimed supporter, and bots
      if (memberId === ticket.ownerId || memberId === ticket.claimedBy) {
        continue
      }

      if (ticket.additionalMembers.includes(memberId)) {
        continue
      }

      // Check if user exists and is a bot
      if ("user" in member && member.user?.bot) {
        continue
      }

      // Check if member has support role
      const guildMember = await thread.guild?.members.fetch(memberId).catch(() => null)
      if (guildMember?.roles.cache.has(config.supportRoleId || "")) {
        // This is another supporter trying to join a claimed ticket - remove them!
        try {
          await thread.members.remove(memberId)
          console.log(`Claim-Lock: Supporter ${memberId} wurde aus Ticket ${ticket.ticketNumber} entfernt`)
        } catch (error) {
          console.error("Fehler beim Entfernen des Supporters:", error)
        }
      }
    }
  }
}
