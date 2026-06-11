import { PermissionFlagsBits } from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild } from "../helpers.js";
import { getGuild, updateGuild, getDb } from "../../database/index.js";

export const securityCommands: Command[] = [
  {
    name: "antinuke",
    category: "Security",
    description: "Configure anti-nuke protection.",
    usage: "antinuke <on|off|threshold> [value]",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const config = getGuild(guild.id);

      if (sub === "on") {
        updateGuild(guild.id, { antinuke_enabled: 1 });
        return reply(ctx, "Antinuke **enabled**. Threshold: " + config.antinuke_threshold);
      }
      if (sub === "off") {
        updateGuild(guild.id, { antinuke_enabled: 0 });
        return reply(ctx, "Antinuke **disabled**.");
      }
      if (sub === "threshold") {
        const n = parseInt(ctx.args[1] ?? "", 10);
        if (!n || n < 1) return replyError(ctx, "Provide threshold 1–20.");
        updateGuild(guild.id, { antinuke_threshold: n });
        return reply(ctx, `Antinuke threshold set to **${n}** actions.`);
      }

      const status = config.antinuke_enabled ? "enabled" : "disabled";
      await reply(
        ctx,
        `Antinuke is **${status}** (threshold: ${config.antinuke_threshold}).\nUse \`,antinuke on\`, \`,antinuke off\`, \`,antinuke threshold 3\``,
      );
    },
  },
  {
    name: "antiraid",
    aliases: ["joingate"],
    category: "Security",
    description: "Configure anti-raid / join gate.",
    usage: "antiraid <on|off|threshold|age> [value]",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const config = getGuild(guild.id);

      if (sub === "on") {
        updateGuild(guild.id, { antiraid_enabled: 1 });
        return reply(ctx, "Antiraid **enabled**.");
      }
      if (sub === "off") {
        updateGuild(guild.id, { antiraid_enabled: 0 });
        return reply(ctx, "Antiraid **disabled**.");
      }
      if (sub === "threshold") {
        const n = parseInt(ctx.args[1] ?? "", 10);
        if (!n) return replyError(ctx, "Provide join threshold.");
        updateGuild(guild.id, { antiraid_threshold: n });
        return reply(ctx, `Mass-join threshold: **${n}** joins/minute.`);
      }
      if (sub === "age") {
        const n = parseInt(ctx.args[1] ?? "", 10);
        if (!n) return replyError(ctx, "Provide minimum account age in days.");
        updateGuild(guild.id, { antiraid_min_age_days: n });
        return reply(ctx, `Minimum account age: **${n}** days.`);
      }

      await reply(
        ctx,
        `Antiraid: **${config.antiraid_enabled ? "on" : "off"}** | threshold ${config.antiraid_threshold} | min age ${config.antiraid_min_age_days}d`,
      );
    },
  },
  {
    name: "filter",
    aliases: ["automod"],
    category: "Security",
    description: "Configure auto-moderation filters.",
    usage: "filter <setup|invites|links|spam|caps> [on|off]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const db = getDb();

      if (sub === "setup") {
        for (const type of ["invites", "links", "spam", "caps"]) {
          db.prepare(
            `INSERT INTO filters (guild_id, type, enabled) VALUES (?, ?, 1)
             ON CONFLICT(guild_id, type) DO UPDATE SET enabled = 1`,
          ).run(guild.id, type);
        }
        return reply(ctx, "Auto-mod filters enabled: invites, links, spam, caps.");
      }

      const types = ["invites", "links", "spam", "caps"];
      if (!types.includes(sub ?? "")) {
        const rows = db.prepare("SELECT type, enabled FROM filters WHERE guild_id = ?").all(guild.id) as {
          type: string;
          enabled: number;
        }[];
        const list = rows.length
          ? rows.map((r) => `• **${r.type}**: ${r.enabled ? "on" : "off"}`).join("\n")
          : "No filters configured. Run `,filter setup`.";
        return reply(ctx, list);
      }

      const state = ctx.args[1]?.toLowerCase() !== "off";
      db.prepare(
        `INSERT INTO filters (guild_id, type, enabled) VALUES (?, ?, ?)
         ON CONFLICT(guild_id, type) DO UPDATE SET enabled = excluded.enabled`,
      ).run(guild.id, sub, state ? 1 : 0);
      await reply(ctx, `Filter **${sub}** is now **${state ? "on" : "off"}**.`);
    },
  },
  {
    name: "stripstaff",
    category: "Security",
    description: "Remove all bound staff roles from a member.",
    usage: "stripstaff <member>",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const { resolveMember } = await import("../../utils/args.js");
      const { getStaffRoles } = await import("../../database/index.js");
      const member = await resolveMember(guild, ctx.args[0] ?? "");
      if (!member) return replyError(ctx, "Member not found.");
      const roles = getStaffRoles(guild.id).filter((id) => member.roles.cache.has(id));
      if (!roles.length) return replyError(ctx, "Member has no bound staff roles.");
      await member.roles.remove(roles);
      await reply(ctx, `Stripped **${roles.length}** staff role(s) from ${member}.`);
    },
  },
];
