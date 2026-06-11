import { ChannelType, PermissionFlagsBits } from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild } from "../helpers.js";
import { getGuild, updateGuild } from "../../database/index.js";
import { resolveVariables } from "../../utils/variables.js";

export const configCommands: Command[] = [
  {
    name: "welcome",
    category: "Config",
    description: "Configure welcome messages.",
    usage: "welcome <channel|message|test> [value]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const config = getGuild(guild.id);

      if (sub === "channel") {
        const id = ctx.args[1]?.match(/\d+/)?.[0];
        const ch = id ? guild.channels.cache.get(id) : null;
        if (!ch?.isTextBased()) return replyError(ctx, "Mention a text channel.");
        updateGuild(guild.id, { welcome_channel_id: ch.id });
        return reply(ctx, `Welcome channel set to ${ch}.`);
      }
      if (sub === "message") {
        const msg = ctx.args.slice(1).join(" ");
        if (!msg) return replyError(ctx, "Provide a message. Variables: {user.mention} {guild}");
        updateGuild(guild.id, { welcome_message: msg });
        return reply(ctx, "Welcome message updated.");
      }
      if (sub === "test") {
        const template = config.welcome_message ?? "Welcome {user.mention} to **{guild}**!";
        const text = resolveVariables(template, {
          user: ctx.message?.member ?? null,
          guildName: guild.name,
        });
        return reply(ctx, text);
      }

      await reply(
        ctx,
        `Welcome: ${config.welcome_channel_id ? `<#${config.welcome_channel_id}>` : "not set"}\nMessage: ${config.welcome_message ?? "default"}`,
      );
    },
  },
  {
    name: "leave",
    category: "Config",
    description: "Configure leave messages.",
    usage: "leave <channel|message> [value]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();

      if (sub === "channel") {
        const id = ctx.args[1]?.match(/\d+/)?.[0];
        const ch = id ? guild.channels.cache.get(id) : null;
        if (!ch?.isTextBased()) return replyError(ctx, "Mention a text channel.");
        updateGuild(guild.id, { leave_channel_id: ch.id });
        return reply(ctx, `Leave channel set to ${ch}.`);
      }
      if (sub === "message") {
        const msg = ctx.args.slice(1).join(" ");
        updateGuild(guild.id, { leave_message: msg });
        return reply(ctx, "Leave message updated.");
      }

      const config = getGuild(guild.id);
      await reply(ctx, `Leave channel: ${config.leave_channel_id ? `<#${config.leave_channel_id}>` : "not set"}`);
    },
  },
  {
    name: "starboard",
    category: "Config",
    description: "Configure starboard.",
    usage: "starboard <channel|threshold> [value]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();

      if (sub === "channel") {
        const id = ctx.args[1]?.match(/\d+/)?.[0];
        const ch = id ? guild.channels.cache.get(id) : null;
        if (!ch?.isTextBased()) return replyError(ctx, "Mention a text channel.");
        updateGuild(guild.id, { starboard_channel_id: ch.id });
        return reply(ctx, `Starboard channel: ${ch}`);
      }
      if (sub === "threshold") {
        const n = parseInt(ctx.args[1] ?? "", 10);
        if (!n || n < 1) return replyError(ctx, "Threshold must be ≥ 1.");
        updateGuild(guild.id, { starboard_threshold: n });
        return reply(ctx, `Starboard threshold: **${n}** ⭐`);
      }

      const config = getGuild(guild.id);
      await reply(
        ctx,
        `Starboard: ${config.starboard_channel_id ? `<#${config.starboard_channel_id}>` : "off"} · threshold ${config.starboard_threshold}`,
      );
    },
  },
  {
    name: "levels",
    aliases: ["leveling"],
    category: "Config",
    description: "Toggle XP leveling.",
    usage: "levels <on|off>",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      if (sub === "on") {
        updateGuild(guild.id, { level_enabled: 1 });
        return reply(ctx, "Leveling **enabled**.");
      }
      if (sub === "off") {
        updateGuild(guild.id, { level_enabled: 0 });
        return reply(ctx, "Leveling **disabled**.");
      }
      const config = getGuild(guild.id);
      await reply(ctx, `Leveling is **${config.level_enabled ? "on" : "off"}**.`);
    },
  },
  {
    name: "rank",
    category: "Config",
    description: "View your or another member's level.",
    usage: "rank [member]",
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const id = ctx.args[0]?.match(/\d+/)?.[0] ?? ctx.message?.author.id;
      const { getLevel, levelFromXp } = await import("../../database/index.js");
      const data = getLevel(guild.id, id!);
      const level = levelFromXp(data.xp);
      await reply(ctx, `<@${id}> — Level **${level}** · **${data.xp}** XP · **${data.messages}** messages`);
    },
  },
  {
    name: "leaderboard",
    aliases: ["lb", "top"],
    category: "Config",
    description: "Server XP leaderboard.",
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const { getDb, levelFromXp } = await import("../../database/index.js");
      const rows = getDb()
        .prepare("SELECT user_id, xp FROM levels WHERE guild_id = ? ORDER BY xp DESC LIMIT 10")
        .all(guild.id) as { user_id: string; xp: number }[];
      if (!rows.length) return reply(ctx, "No level data yet.");
      const list = rows
        .map((r, i) => `**${i + 1}.** <@${r.user_id}> — Lv ${levelFromXp(r.xp)} (${r.xp} XP)`)
        .join("\n");
      await reply(ctx, list);
    },
  },
  {
    name: "logging",
    category: "Config",
    description: "Set the moderation log channel.",
    usage: "logging <channel>",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const id = ctx.args[0]?.match(/\d+/)?.[0];
      const ch = id ? guild.channels.cache.get(id) : null;
      if (!ch?.isTextBased()) return replyError(ctx, "Mention a text channel.");
      updateGuild(guild.id, { log_channel_id: ch.id });
      await reply(ctx, `Logs will post in ${ch}.`);
    },
  },
];
