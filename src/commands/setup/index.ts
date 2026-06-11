import {
  ChannelType,
  PermissionFlagsBits,
} from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild, authorId } from "../helpers.js";
import { getGuild, updateGuild, getStaffRoles, toggleStaffRole } from "../../database/index.js";
import { baseEmbed } from "../../embeds/builder.js";
import { Theme } from "../../config/theme.js";
import { ensureMuteRoles } from "../../services/moderation.js";

export const setupCommands: Command[] = [
  {
    name: "setup",
    category: "Setup",
    description: "Create moderation category, logs, and jail system.",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      await guild.members.fetch(authorId(ctx));

      let category = guild.channels.cache.find(
        (c) => c.name === "gluttony-mod" && c.type === ChannelType.GuildCategory,
      );
      if (!category) {
        category = await guild.channels.create({
          name: "gluttony-mod",
          type: ChannelType.GuildCategory,
          reason: "Gluttony setup",
        });
      }

      const logs = await guild.channels.create({
        name: "mod-logs",
        type: ChannelType.GuildText,
        parent: category.id,
        topic: "Moderation action logs • Gluttony",
      });

      const jailChannel = await guild.channels.create({
        name: "jail",
        type: ChannelType.GuildText,
        parent: category.id,
        topic: "Jailed members",
      });

      const jailed = await guild.roles.create({
        name: "Jailed",
        color: 0x555555,
        reason: "Gluttony setup",
      });

      for (const ch of guild.channels.cache.values()) {
        if (!("permissionOverwrites" in ch)) continue;
        if (ch.id === jailChannel.id) continue;
        await ch.permissionOverwrites.edit(jailed, {
          ViewChannel: false,
          SendMessages: false,
        });
      }
      await jailChannel.permissionOverwrites.edit(jailed, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });
      await jailChannel.permissionOverwrites.edit(guild.roles.everyone, {
        ViewChannel: false,
      });

      updateGuild(guild.id, {
        mod_category_id: category.id,
        log_channel_id: logs.id,
        jail_channel_id: jailChannel.id,
        jail_role_id: jailed.id,
      });

      await reply(
        ctx,
        `Setup complete.\n• Logs: ${logs}\n• Jail: ${jailChannel}\n• Role: ${jailed}`,
      );
    },
  },
  {
    name: "setupmute",
    category: "Setup",
    description: "Create mute, image mute, and reaction mute roles.",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      await ensureMuteRoles(guild);
      const config = getGuild(guild.id);

      const imute = await guild.roles.create({ name: "Image Muted", color: 0x777777 });
      const rmute = await guild.roles.create({ name: "Reaction Muted", color: 0x999999 });

      for (const ch of guild.channels.cache.values()) {
        if (!("permissionOverwrites" in ch)) continue;
        await ch.permissionOverwrites.edit(imute, { AttachFiles: false, EmbedLinks: false });
        await ch.permissionOverwrites.edit(rmute, { AddReactions: false });
      }

      updateGuild(guild.id, {
        imute_role_id: imute.id,
        rmute_role_id: rmute.id,
      });

      await reply(ctx, `Mute roles ready.\n• Muted: <@&${config.mute_role_id}>\n• Image: ${imute}\n• Reaction: ${rmute}`);
    },
  },
  {
    name: "bind",
    category: "Setup",
    description: "Bind staff roles for stripstaff & antinuke.",
    usage: "bind staff <role|list>",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      if (sub !== "staff") return replyError(ctx, "Usage: `,bind staff <@role>` or `,bind staff list`");

      if (ctx.args[1]?.toLowerCase() === "list") {
        const roles = getStaffRoles(guild.id);
        if (!roles.length) return reply(ctx, "No staff roles bound.");
        return reply(ctx, roles.map((id) => `<@&${id}>`).join(", "));
      }

      const roleId = ctx.args[1]?.match(/\d+/)?.[0];
      const role = roleId ? guild.roles.cache.get(roleId) : null;
      if (!role) return replyError(ctx, "Provide a valid role.");

      const added = toggleStaffRole(guild.id, role.id);
      await reply(ctx, added ? `Bound **${role.name}** as staff.` : `Removed **${role.name}** from staff.`);
    },
  },
  {
    name: "invoke",
    category: "Setup",
    description: "Customize moderation invoke messages.",
    usage: "invoke <command> <message|dm> <text>",
    permissions: PermissionFlagsBits.Administrator,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const cmd = ctx.args[0]?.toLowerCase();
      const type = ctx.args[1]?.toLowerCase();
      const content = ctx.args.slice(2).join(" ");
      if (!cmd || !type || !content) {
        return replyError(ctx, "Usage: `,invoke ban message {user.mention} was banned for {reason}`");
      }
      if (type !== "message" && type !== "dm") return replyError(ctx, "Type must be `message` or `dm`.");
      const { setInvoke } = await import("../../database/index.js");
      setInvoke(guild.id, cmd, type, content);
      await reply(ctx, `Invoke **${type}** for \`${cmd}\` updated.`);
    },
  },
];
