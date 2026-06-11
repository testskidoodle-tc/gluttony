import type { GuildMember, User } from "discord.js";

export interface VariableContext {
  user?: User | GuildMember | null;
  moderator?: User | GuildMember | null;
  reason?: string;
  duration?: string;
  caseId?: number;
  guildName?: string;
}

export function resolveVariables(template: string, ctx: VariableContext): string {
  const user = ctx.user && "user" in ctx.user ? ctx.user.user : ctx.user;
  const mod = ctx.moderator && "user" in ctx.moderator ? ctx.moderator.user : ctx.moderator;

  return template
    .replaceAll("{user}", user?.username ?? "unknown")
    .replaceAll("{user.name}", user?.username ?? "unknown")
    .replaceAll("{user.id}", user?.id ?? "0")
    .replaceAll("{user.mention}", user ? `<@${user.id}>` : "unknown")
    .replaceAll("{user.tag}", user?.tag ?? "unknown")
    .replaceAll("{moderator}", mod?.username ?? "unknown")
    .replaceAll("{moderator.mention}", mod ? `<@${mod.id}>` : "unknown")
    .replaceAll("{reason}", ctx.reason ?? "No reason provided")
    .replaceAll("{duration}", ctx.duration ?? "")
    .replaceAll("{case}", String(ctx.caseId ?? ""))
    .replaceAll("{guild}", ctx.guildName ?? "");
}
