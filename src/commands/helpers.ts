import type {
  ChatInputCommandInteraction,
  Guild,
  Message,
  TextChannel,
} from "discord.js";
import { errorEmbed, successEmbed } from "../embeds/builder.js";

export interface CommandContext {
  client: import("../client/GluttonyClient.js").GluttonyClient;
  message?: Message;
  interaction?: ChatInputCommandInteraction;
  args: string[];
  prefix: string;
}

export async function reply(
  ctx: CommandContext,
  content: string,
): Promise<void> {
  const embed = successEmbed(content);
  if (ctx.interaction) {
    if (ctx.interaction.replied || ctx.interaction.deferred) {
      await ctx.interaction.followUp({ embeds: [embed] });
    } else {
      await ctx.interaction.reply({ embeds: [embed] });
    }
    return;
  }
  await ctx.message?.reply({ embeds: [embed] });
}

export async function replyError(
  ctx: CommandContext,
  content: string,
): Promise<void> {
  const embed = errorEmbed(content);
  if (ctx.interaction) {
    if (ctx.interaction.replied || ctx.interaction.deferred) {
      await ctx.interaction.followUp({ embeds: [embed], ephemeral: true });
    } else {
      await ctx.interaction.reply({ embeds: [embed], ephemeral: true });
    }
    return;
  }
  await ctx.message?.reply({ embeds: [embed] });
}

export function requireGuild(ctx: CommandContext): Guild {
  const guild = ctx.message?.guild ?? ctx.interaction?.guild ?? null;
  if (!guild) throw new Error("Guild only");
  return guild;
}

export function requireTextChannel(ctx: CommandContext): TextChannel {
  const ch = ctx.message?.channel ?? ctx.interaction?.channel ?? null;
  if (!ch || !ch.isTextBased() || ch.isDMBased()) {
    throw new Error("Text channel required");
  }
  return ch as TextChannel;
}

export function authorId(ctx: CommandContext): string {
  return ctx.message?.author.id ?? ctx.interaction!.user.id;
}

export async function reactOk(message?: Message): Promise<void> {
  if (message) {
    try {
      await message.react("👍");
    } catch {
      /* noop */
    }
  }
}

export function getTextChannelFromMessage(message: Message): TextChannel | null {
  const ch = message.channel;
  if (!ch.isTextBased() || ch.isDMBased()) return null;
  return ch as TextChannel;
}
