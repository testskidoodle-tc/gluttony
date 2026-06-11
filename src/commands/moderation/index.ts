import {
  PermissionFlagsBits,
  SlashCommandBuilder,
  ChannelType,
} from "discord.js";
import type { Command } from "../types.js";
import {
  authorId,
  reactOk,
  reply,
  replyError,
  requireGuild,
  requireTextChannel,
} from "../helpers.js";
import {
  parseReason,
  resolveMember,
  restArgs,
} from "../../utils/args.js";
import { parseDuration, formatDuration } from "../../utils/duration.js";
import {
  addWarning,
  clearWarnings,
  getGuild,
  getWarnings,
  isHardbanned,
  toggleHardban,
} from "../../database/index.js";
import {
  applyInvoke,
  canModerate,
  punishMember,
} from "../../services/moderation.js";
import { successEmbed } from "../../embeds/builder.js";

const modPerms = PermissionFlagsBits.ModerateMembers | PermissionFlagsBits.KickMembers | PermissionFlagsBits.BanMembers;

async function getTarget(ctx: Parameters<Command["run"]>[0]) {
  const guild = requireGuild(ctx);
  const input = ctx.args[0];
  if (!input) return { ok: false as const, error: "Provide a member mention or ID." };
  const member = await resolveMember(guild, input);
  if (!member) return { ok: false as const, error: "Member not found." };
  return { ok: true as const, guild, member };
}

export const moderationCommands: Command[] = [
  {
    name: "ban",
    aliases: ["b"],
    category: "Moderation",
    description: "Permanently ban a member from the server.",
    usage: "ban <member> [reason]",
    permissions: PermissionFlagsBits.BanMembers,
    botPermissions: PermissionFlagsBits.BanMembers,
    guildOnly: true,
    slash: new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Ban a member")
      .addUserOption((o) => o.setName("user").setDescription("Member").setRequired(true))
      .addStringOption((o) => o.setName("reason").setDescription("Reason")),
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const reason = parseReason(ctx.args, 1);
      await target.member.ban({ reason, deleteMessageSeconds: 0 });
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "BAN",
        reason,
      });
      const msg = await applyInvoke(guild.id, "ban", "message", {
        user: target.member,
        moderator: mod,
        reason,
        caseId,
        guildName: guild.name,
      }, `${target.member} was banned. Case #${caseId}`);
      await reply(ctx, msg);
      const dm = await applyInvoke(guild.id, "ban", "dm", {
        user: target.member,
        moderator: mod,
        reason,
        caseId,
      }, `You were banned from **${guild.name}**.\nReason: ${reason}`);
      await target.member.send({ embeds: [successEmbed(dm)] }).catch(() => null);
    },
  },
  {
    name: "unban",
    category: "Moderation",
    description: "Unban a user by ID.",
    usage: "unban <user id> [reason]",
    permissions: PermissionFlagsBits.BanMembers,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const id = ctx.args[0]?.replace(/\D/g, "");
      if (!id) return replyError(ctx, "Provide a user ID.");
      await guild.members.unban(id, parseReason(ctx.args, 1));
      await reply(ctx, `Unbanned \`${id}\`.`);
    },
  },
  {
    name: "kick",
    aliases: ["k"],
    category: "Moderation",
    description: "Kick a member from the server.",
    usage: "kick <member> [reason]",
    permissions: PermissionFlagsBits.KickMembers,
    botPermissions: PermissionFlagsBits.KickMembers,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const reason = parseReason(ctx.args, 1);
      await target.member.kick(reason);
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "KICK",
        reason,
      });
      await reply(ctx, `${target.member} was kicked. Case #${caseId}`);
    },
  },
  {
    name: "timeout",
    aliases: ["mute", "to"],
    category: "Moderation",
    description: "Timeout a member for a duration.",
    usage: "timeout <member> <duration> [reason]",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const ms = parseDuration(ctx.args[1] ?? "");
      if (!ms || ms > 2_419_200_000) return replyError(ctx, "Invalid duration (max 28 days).");
      const reason = parseReason(ctx.args, 2);
      await target.member.timeout(ms, reason);
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "TIMEOUT",
        reason,
        durationMs: ms,
      });
      await reply(ctx, `${target.member} timed out for **${formatDuration(ms)}**. Case #${caseId}`);
    },
  },
  {
    name: "untimeout",
    aliases: ["unmute", "unto"],
    category: "Moderation",
    description: "Remove a member's timeout.",
    usage: "untimeout <member> [reason]",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      await target.member.timeout(null, parseReason(ctx.args, 1));
      await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "UNTIMEOUT",
        reason: parseReason(ctx.args, 1),
      });
      await reactOk(ctx.message);
    },
  },
  {
    name: "warn",
    aliases: ["w"],
    category: "Moderation",
    description: "Warn a member.",
    usage: "warn <member> [reason]",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const reason = parseReason(ctx.args, 1);
      const warnId = addWarning({
        guild_id: guild.id,
        user_id: target.member.id,
        moderator_id: mod.id,
        reason,
      });
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "WARN",
        reason,
      });
      await reply(ctx, `Warned ${target.member} (#${warnId}). Case #${caseId}`);
    },
  },
  {
    name: "warnings",
    aliases: ["warns"],
    category: "Moderation",
    description: "View warnings for a member.",
    usage: "warnings <member>",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const warns = getWarnings(guild.id, target.member.id);
      if (!warns.length) return reply(ctx, `${target.member} has no warnings.`);
      const list = warns
        .map((w, i) => `**#${(w as { id: number }).id}** — ${(w as { reason: string }).reason}`)
        .join("\n");
      await reply(ctx, `Warnings for ${target.member}:\n${list}`);
    },
  },
  {
    name: "clearwarns",
    category: "Moderation",
    description: "Clear all warnings for a member.",
    usage: "clearwarns <member>",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const n = clearWarnings(guild.id, target.member.id);
      await reply(ctx, `Cleared **${n}** warning(s) for ${target.member}.`);
    },
  },
  {
    name: "jail",
    category: "Moderation",
    description: "Jail a member (restrict to jail channel).",
    usage: "jail <member> [reason]",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const config = getGuild(guild.id);
      if (!config.jail_role_id) return replyError(ctx, "Run `,setup` first to create jail roles.");
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const reason = parseReason(ctx.args, 1);
      await target.member.roles.add(config.jail_role_id, reason);
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "JAIL",
        reason,
      });
      await reply(ctx, `${target.member} jailed. Case #${caseId}`);
    },
  },
  {
    name: "unjail",
    category: "Moderation",
    description: "Remove a member from jail.",
    usage: "unjail <member>",
    permissions: modPerms,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const config = getGuild(guild.id);
      if (!config.jail_role_id) return replyError(ctx, "Jail is not configured.");
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      await target.member.roles.remove(config.jail_role_id);
      await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "UNJAIL",
        reason: "Released from jail",
      });
      await reactOk(ctx.message);
    },
  },
  {
    name: "softban",
    category: "Moderation",
    description: "Ban and immediately unban to delete messages.",
    usage: "softban <member> [reason]",
    permissions: PermissionFlagsBits.BanMembers,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const err = canModerate(mod, target.member);
      if (err) return replyError(ctx, err);
      const reason = parseReason(ctx.args, 1);
      await target.member.ban({ reason, deleteMessageSeconds: 604_800 });
      await guild.members.unban(target.member.id, "softban");
      const caseId = await punishMember({
        guild,
        target: target.member,
        moderator: mod.user,
        action: "SOFTBAN",
        reason,
      });
      await reply(ctx, `Softbanned ${target.member.user.tag}. Case #${caseId}`);
    },
  },
  {
    name: "hardban",
    category: "Moderation",
    description: "Toggle a persistent hardban (re-ban on rejoin).",
    usage: "hardban <member> [reason]",
    permissions: PermissionFlagsBits.BanMembers,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const mod = await guild.members.fetch(authorId(ctx));
      const target = await getTarget(ctx);
      if (!target.ok) return replyError(ctx, target.error);
      const reason = parseReason(ctx.args, 1);
      const added = toggleHardban({
        guild_id: guild.id,
        user_id: target.member.id,
        moderator_id: mod.id,
        reason,
      });
      if (added) {
        await target.member.ban({ reason });
        await reply(ctx, `Hardbanned ${target.member.user.tag}.`);
      } else {
        await guild.members.unban(target.member.id).catch(() => null);
        await reply(ctx, `Removed hardban for ${target.member.user.tag}.`);
      }
    },
  },
  {
    name: "purge",
    aliases: ["clear", "prune"],
    category: "Moderation",
    description: "Bulk delete messages.",
    usage: "purge <amount> [member]",
    permissions: PermissionFlagsBits.ManageMessages,
    botPermissions: PermissionFlagsBits.ManageMessages,
    guildOnly: true,
    async run(ctx) {
      const channel = requireTextChannel(ctx);
      const amount = Math.min(parseInt(ctx.args[0] ?? "0", 10), 100);
      if (!amount || amount < 1) return replyError(ctx, "Provide amount 1–100.");
      const memberFilter = ctx.args[1]
        ? (await resolveMember(requireGuild(ctx), ctx.args[1]))?.id
        : undefined;
      const msgs = await channel.messages.fetch({ limit: 100 });
      const toDelete = msgs
        .filter((m) => !memberFilter || m.author.id === memberFilter)
        .first(amount);
      const deleted = await channel.bulkDelete(toDelete, true);
      const msg = await ctx.message?.reply({
        embeds: [successEmbed(`Deleted **${deleted.size}** messages.`)],
      });
      setTimeout(() => msg?.delete().catch(() => null), 4000);
    },
  },
  {
    name: "lock",
    category: "Moderation",
    description: "Lock the current channel.",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const ch = requireTextChannel(ctx);
      await ch.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: false,
      });
      await reactOk(ctx.message);
    },
  },
  {
    name: "unlock",
    category: "Moderation",
    description: "Unlock the current channel.",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const ch = requireTextChannel(ctx);
      await ch.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: null,
      });
      await reactOk(ctx.message);
    },
  },
  {
    name: "slowmode",
    aliases: ["slow"],
    category: "Moderation",
    description: "Set channel slowmode.",
    usage: "slowmode <duration|off>",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const ch = requireTextChannel(ctx);
      const arg = ctx.args[0]?.toLowerCase();
      if (!arg || arg === "off" || arg === "0") {
        await ch.setRateLimitPerUser(0);
        return reply(ctx, "Slowmode disabled.");
      }
      const ms = parseDuration(arg);
      if (!ms) return replyError(ctx, "Invalid duration.");
      const secs = Math.min(Math.floor(ms / 1000), 21600);
      await ch.setRateLimitPerUser(secs);
      await reply(ctx, `Slowmode set to **${secs}s**.`);
    },
  },
  {
    name: "nuke",
    category: "Moderation",
    description: "Clone and replace the current channel (purge all messages).",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const ch = requireTextChannel(ctx);
      if (ch.type !== ChannelType.GuildText) return;
      const pos = ch.position;
      const clone = await ch.clone({ reason: `Nuked by ${authorId(ctx)}` });
      await ch.delete();
      await clone.setPosition(pos);
      await clone.send({ embeds: [successEmbed("Channel nuked and recreated.")] });
    },
  },
];
