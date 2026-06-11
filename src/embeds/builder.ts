import { EmbedBuilder, type ColorResolvable, type User } from "discord.js";
import { Theme } from "../config/theme.js";

export function baseEmbed(color: ColorResolvable = Theme.primary): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(color)
    .setTimestamp()
    .setFooter({ text: Theme.footer });
}

export function successEmbed(description: string): EmbedBuilder {
  return baseEmbed(Theme.success)
    .setDescription(`${Theme.emoji.success} ${description}`);
}

export function errorEmbed(description: string): EmbedBuilder {
  return baseEmbed(Theme.error)
    .setDescription(`${Theme.emoji.error} ${description}`);
}

export function warnEmbed(description: string): EmbedBuilder {
  return baseEmbed(Theme.warning)
    .setDescription(`${Theme.emoji.warn} ${description}`);
}

export function modLogEmbed(opts: {
  action: string;
  target: User;
  moderator: User;
  reason: string;
  caseId: number;
  duration?: string;
}): EmbedBuilder {
  const embed = baseEmbed(Theme.primary)
    .setAuthor({
      name: `${opts.action} • Case #${opts.caseId}`,
      iconURL: opts.moderator.displayAvatarURL(),
    })
    .setThumbnail(opts.target.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: "User", value: `${opts.target.tag}\n\`${opts.target.id}\``, inline: true },
      { name: "Moderator", value: `${opts.moderator.tag}`, inline: true },
      { name: "Reason", value: opts.reason || "No reason provided" },
    );
  if (opts.duration) {
    embed.addFields({ name: "Duration", value: opts.duration, inline: true });
  }
  return embed;
}

export function helpCategoryEmbed(
  category: string,
  commands: { name: string; description: string; usage?: string }[],
): EmbedBuilder {
  const body = commands
    .map((c) => {
      const usage = c.usage ? `\n└ \`${c.usage}\`` : "";
      return `**\`${c.name}\`** — ${c.description}${usage}`;
    })
    .join("\n\n");

  return baseEmbed(Theme.accent)
    .setTitle(`${Theme.emoji.mod} ${category}`)
    .setDescription(body || "No commands in this category.");
}
