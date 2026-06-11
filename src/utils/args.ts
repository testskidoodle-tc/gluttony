import type { Client, Guild, GuildMember, Message, User } from "discord.js";

export function parseUserId(input: string): string | null {
  const match = input.match(/^<@!?(\d+)>$/) ?? input.match(/^(\d{17,20})$/);
  return match?.[1] ?? null;
}

export async function resolveMember(
  guild: Guild,
  input: string,
): Promise<GuildMember | null> {
  const id = parseUserId(input);
  if (!id) return null;
  try {
    return await guild.members.fetch(id);
  } catch {
    return null;
  }
}

export async function resolveUser(client: Client, input: string): Promise<User | null> {
  const id = parseUserId(input);
  if (!id) return null;
  try {
    return await client.users.fetch(id);
  } catch {
    return null;
  }
}

export function restArgs(args: string[], start = 1): string {
  return args.slice(start).join(" ").trim();
}

export function parseReason(args: string[], start = 1): string {
  const text = restArgs(args, start);
  const flag = text.match(/--reason\s+(.+)/i);
  if (flag) return flag[1].trim();
  return text || "No reason provided";
}

export function argsFromMessage(message: Message, prefix: string): string[] {
  const content = message.content.slice(prefix.length).trim();
  const match = content.match(/(?:[^\s"]+|"[^"]*")+/g) ?? [];
  return match.map((a) => a.replace(/^"|"$/g, ""));
}
