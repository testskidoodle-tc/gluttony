import { PermissionFlagsBits, ChannelType } from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild, requireTextChannel } from "../helpers.js";
import { getGuild, updateGuild, getDb } from "../../database/index.js";
import { baseEmbed } from "../../embeds/builder.js";
import { Theme } from "../../config/theme.js";
import { resolveMember } from "../../utils/args.js";

export const roleCommands: Command[] = [
  {
    name: "autorole",
    category: "Roles",
    description: "Set role given to new members.",
    usage: "autorole <@role|off>",
    permissions: PermissionFlagsBits.ManageRoles,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      if (ctx.args[0]?.toLowerCase() === "off") {
        updateGuild(guild.id, { autorole_id: null });
        return reply(ctx, "Autorole disabled.");
      }
      const roleId = ctx.args[0]?.match(/\d+/)?.[0];
      const role = roleId ? guild.roles.cache.get(roleId) : null;
      if (!role) return replyError(ctx, "Provide a role.");
      updateGuild(guild.id, { autorole_id: role.id });
      await reply(ctx, `Autorole set to **${role.name}**.`);
    },
  },
  {
    name: "role",
    category: "Roles",
    description: "Add or remove a role from a member.",
    usage: "role <member> <@role>",
    permissions: PermissionFlagsBits.ManageRoles,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const member = await resolveMember(guild, ctx.args[0] ?? "");
      const roleId = ctx.args[1]?.match(/\d+/)?.[0];
      const role = roleId ? guild.roles.cache.get(roleId) : null;
      if (!member || !role) return replyError(ctx, "Provide member and role.");
      if (member.roles.cache.has(role.id)) {
        await member.roles.remove(role);
        return reply(ctx, `Removed **${role.name}** from ${member}.`);
      }
      await member.roles.add(role);
      await reply(ctx, `Added **${role.name}** to ${member}.`);
    },
  },
  {
    name: "reactionrole",
    aliases: ["rr"],
    category: "Roles",
    description: "Create a reaction role on a message.",
    usage: "reactionrole <message url> <emoji> <@role>",
    permissions: PermissionFlagsBits.ManageRoles,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const url = ctx.args[0];
      const emoji = ctx.args[1];
      const roleId = ctx.args[2]?.match(/\d+/)?.[0];
      const match = url?.match(/channels\/(\d+)\/(\d+)\/(\d+)/);
      if (!match || !emoji || !roleId) {
        return replyError(ctx, "Usage: `,reactionrole <message url> <emoji> <@role>`");
      }
      const [, , channelId, messageId] = match;
      const ch = guild.channels.cache.get(channelId!);
      if (!ch?.isTextBased()) return replyError(ctx, "Invalid channel.");
      const msg = await ch.messages.fetch(messageId!);
      await msg.react(emoji);
      getDb()
        .prepare(
          "INSERT INTO reaction_roles (guild_id, channel_id, message_id, emoji, role_id) VALUES (?, ?, ?, ?, ?)",
        )
        .run(guild.id, channelId, messageId, emoji, roleId);
      await reply(ctx, `Reaction role bound: ${emoji} → <@&${roleId}>`);
    },
  },
  {
    name: "buttonrole",
    category: "Roles",
    description: "Send a button role panel.",
    usage: "buttonrole <@role> [label]",
    permissions: PermissionFlagsBits.ManageRoles,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const roleId = ctx.args[0]?.match(/\d+/)?.[0];
      const role = roleId ? guild.roles.cache.get(roleId) : null;
      if (!role) return replyError(ctx, "Provide a role.");
      const label = ctx.args.slice(1).join(" ") || role.name;
      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = await import("discord.js");
      const row = new ActionRowBuilder<InstanceType<typeof ButtonBuilder>>().addComponents(
        new ButtonBuilder()
          .setCustomId(`gluttony:role:${role.id}`)
          .setLabel(label)
          .setStyle(ButtonStyle.Secondary),
      );
      const embed = baseEmbed(Theme.accent)
        .setTitle("Role Panel")
        .setDescription(`Click to toggle **${role.name}**`);
      const ch = requireTextChannel(ctx);
      await ch.send({ embeds: [embed], components: [row] });
      await reply(ctx, "Button role panel sent.");
    },
  },
];
