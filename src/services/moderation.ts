import {
  ChannelType,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type TextChannel,
  type User,
} from "discord.js";
import { addCase, getGuild, getInvoke } from "../database/index.js";
import { modLogEmbed } from "../embeds/builder.js";
import { resolveVariables } from "../utils/variables.js";
import { formatDuration } from "../utils/duration.js";

export async function sendModLog(
  guild: Guild,
  embed: ReturnType<typeof modLogEmbed>,
): Promise<void> {
  const config = getGuild(guild.id);
  if (!config.log_channel_id) return;
  const ch = guild.channels.cache.get(config.log_channel_id);
  if (ch?.isTextBased()) {
    await (ch as TextChannel).send({ embeds: [embed] });
  }
}

export async function applyInvoke(
  guildId: string,
  command: string,
  type: "message" | "dm",
  vars: Parameters<typeof resolveVariables>[1],
  fallback: string,
): Promise<string> {
  const custom = getInvoke(guildId, command, type);
  return resolveVariables(custom ?? fallback, vars);
}

export async function ensureMuteRoles(guild: Guild): Promise<void> {
  const config = getGuild(guild.id);
  if (config.mute_role_id && guild.roles.cache.has(config.mute_role_id)) return;

  const muted = await guild.roles.create({
    name: "Muted",
    color: 0x555555,
    reason: "Gluttony setupmute",
  });

  for (const ch of guild.channels.cache.values()) {
    if (!("permissionOverwrites" in ch)) continue;
    if (ch.type !== ChannelType.GuildCategory) {
      await ch.permissionOverwrites.edit(muted, {
        SendMessages: false,
        AddReactions: false,
        SendMessagesInThreads: false,
      });
    }
  }
  const { updateGuild } = await import("../database/index.js");
  updateGuild(guild.id, { mute_role_id: muted.id });
}

export async function punishMember(opts: {
  guild: Guild;
  target: GuildMember;
  moderator: User;
  action: string;
  reason: string;
  durationMs?: number;
  deleteSeconds?: number;
}): Promise<number> {
  const caseId = addCase({
    guild_id: opts.guild.id,
    user_id: opts.target.id,
    moderator_id: opts.moderator.id,
    action: opts.action,
    reason: opts.reason,
    duration_ms: opts.durationMs,
  });

  const embed = modLogEmbed({
    action: opts.action,
    target: opts.target.user,
    moderator: opts.moderator,
    reason: opts.reason,
    caseId,
    duration: opts.durationMs ? formatDuration(opts.durationMs) : undefined,
  });
  await sendModLog(opts.guild, embed);
  return caseId;
}

export function canModerate(
  moderator: GuildMember,
  target: GuildMember,
): string | null {
  if (target.id === moderator.id) return "You cannot moderate yourself.";
  if (target.id === moderator.guild.ownerId) return "You cannot moderate the server owner.";
  if (
    target.roles.highest.position >= moderator.roles.highest.position &&
    moderator.id !== moderator.guild.ownerId
  ) {
    return "You cannot moderate someone with an equal or higher role.";
  }
  const me = moderator.guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    return "I need the **Moderate Members** permission.";
  }
  if (target.roles.highest.position >= (me?.roles.highest.position ?? 0)) {
    return "I cannot moderate this member due to role hierarchy.";
  }
  return null;
}
