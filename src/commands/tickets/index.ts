import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
} from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild, requireTextChannel } from "../helpers.js";
import { getDb } from "../../database/index.js";
import { baseEmbed } from "../../embeds/builder.js";
import { Theme } from "../../config/theme.js";

export const ticketCommands: Command[] = [
  {
    name: "tickets",
    aliases: ["ticket", "tix"],
    category: "Tickets",
    description: "Ticket system management.",
    usage: "tickets <panel|list|close|add|remove> [args]",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const db = getDb();

      if (sub === "panel") {
        const name = ctx.args[1] ?? "support";
        const embed = baseEmbed(Theme.primary)
          .setTitle("🎫 Support Tickets")
          .setDescription(
            "Need help? Click below to open a private ticket.\n\n" +
              "• Be respectful to staff\n• One ticket per issue\n• Do not ping unnecessarily",
          );
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`gluttony:ticket:open:${name}`)
            .setLabel("Open Ticket")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("🎫"),
        );
        const ch = requireTextChannel(ctx);
        const msg = await ch.send({ embeds: [embed], components: [row] });
        db.prepare(
          `INSERT INTO ticket_panels (guild_id, name, channel_id, message_id) VALUES (?, ?, ?, ?)
           ON CONFLICT(guild_id, name) DO UPDATE SET channel_id = excluded.channel_id, message_id = excluded.message_id`,
        ).run(guild.id, name, ctx.message?.channelId, msg?.id);
        return reply(ctx, `Ticket panel **${name}** deployed.`);
      }

      if (sub === "list") {
        const open = db
          .prepare("SELECT channel_id, owner_id FROM tickets WHERE guild_id = ? AND status = 'open'")
          .all(guild.id) as { channel_id: string; owner_id: string }[];
        if (!open.length) return reply(ctx, "No open tickets.");
        const list = open.map((t) => `<#${t.channel_id}> — <@${t.owner_id}>`).join("\n");
        return reply(ctx, `**Open tickets**\n${list}`);
      }

      if (sub === "close") {
        const ticket = db
          .prepare("SELECT * FROM tickets WHERE channel_id = ? AND status = 'open'")
          .get(ctx.message?.channelId) as { id: number } | undefined;
        if (!ticket) return replyError(ctx, "This is not an open ticket channel.");
        db.prepare("UPDATE tickets SET status = 'closed' WHERE id = ?").run(ticket.id);
        const ch = requireTextChannel(ctx);
        await ch.send({ embeds: [baseEmbed().setDescription("Ticket closed.")] });
        setTimeout(() => ch.delete().catch(() => null), 5000);
        return;
      }

      if (sub === "add") {
        const userId = ctx.args[1]?.match(/\d+/)?.[0];
        if (!userId) return replyError(ctx, "Mention a user.");
        const ch = requireTextChannel(ctx);
        await ch.permissionOverwrites.edit(userId, {
          ViewChannel: true,
          SendMessages: true,
        });
        return reply(ctx, `Added <@${userId}> to this ticket.`);
      }

      if (sub === "remove") {
        const userId = ctx.args[1]?.match(/\d+/)?.[0];
        if (!userId) return replyError(ctx, "Mention a user.");
        await requireTextChannel(ctx).permissionOverwrites.delete(userId);
        return reply(ctx, `Removed <@${userId}> from this ticket.`);
      }

      await reply(
        ctx,
        "**Tickets** — `panel`, `list`, `close`, `add`, `remove`\nExample: `,tickets panel support`",
      );
    },
  },
];
