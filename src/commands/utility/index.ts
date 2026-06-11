import {
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
  WebhookClient,
} from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild, requireTextChannel } from "../helpers.js";
import { getAllCommands } from "../loader.js";
import { helpCategoryEmbed, baseEmbed, successEmbed } from "../../embeds/builder.js";
import { Theme } from "../../config/theme.js";
import { paginateEmbeds } from "../../utils/pagination.js";
import { getGuild } from "../../database/index.js";

const CATEGORIES = [
  "Moderation",
  "Setup",
  "Security",
  "Config",
  "Roles",
  "Tickets",
  "Fun",
  "Utility",
] as const;

export const utilityCommands: Command[] = [
  {
    name: "help",
    aliases: ["h", "commands"],
    category: "Utility",
    description: "Browse Gluttony commands by category.",
    usage: "help [category|command]",
    slash: new SlashCommandBuilder()
      .setName("help")
      .setDescription("View Gluttony commands")
      .addStringOption((o) =>
        o.setName("query").setDescription("Category or command name"),
      ),
    async run(ctx) {
      const all = getAllCommands();
      const query = ctx.args[0]?.toLowerCase();

      if (query) {
        const cmd = all.find(
          (c) => c.name === query || c.aliases?.includes(query),
        );
        if (cmd) {
          const embed = baseEmbed(Theme.accent)
            .setTitle(`/${cmd.name}`)
            .setDescription(cmd.description)
            .addFields(
              { name: "Category", value: cmd.category, inline: true },
              { name: "Usage", value: `\`${cmd.usage ?? cmd.name}\``, inline: true },
            );
          if (cmd.aliases?.length) {
            embed.addFields({ name: "Aliases", value: cmd.aliases.map((a) => `\`${a}\``).join(", ") });
          }
          await ctx.message?.reply({ embeds: [embed] });
          return;
        }

        const cat = CATEGORIES.find((c) => c.toLowerCase() === query);
        if (cat) {
          const cmds = all.filter((c) => c.category === cat);
          const embed = helpCategoryEmbed(
            cat,
            cmds.map((c) => ({
              name: c.name,
              description: c.description,
              usage: `${ctx.prefix}${c.usage ?? c.name}`,
            })),
          );
          await ctx.message?.reply({ embeds: [embed] });
          return;
        }
      }

      const embeds = CATEGORIES.map((cat) => {
        const cmds = all.filter((c) => c.category === cat);
        return helpCategoryEmbed(
          cat,
          cmds.slice(0, 12).map((c) => ({
            name: c.name,
            description: c.description,
          })),
        );
      });

      embeds.unshift(
        baseEmbed(Theme.primary)
          .setTitle("🍷 Gluttony")
          .setDescription(
            "Open-source moderation & community bot.\n\n" +
              `Use \`${ctx.prefix}help <category>\` or \`${ctx.prefix}help <command>\`\n` +
              `Categories: ${CATEGORIES.map((c) => `\`${c.toLowerCase()}\``).join(" ")}`,
          )
          .setThumbnail(ctx.client.user?.displayAvatarURL() ?? null),
      );

      if (ctx.message) await paginateEmbeds(ctx.message, embeds, ctx.message.author.id);
    },
  },
  {
    name: "ping",
    category: "Utility",
    description: "Check bot latency.",
    async run(ctx) {
      const sent = await ctx.message?.reply({ embeds: [baseEmbed().setDescription("Pinging…")] });
      const ws = ctx.client.ws.ping;
      const rt = (sent?.createdTimestamp ?? 0) - (ctx.message?.createdTimestamp ?? 0);
      await sent?.edit({
        embeds: [
          baseEmbed(Theme.success).setDescription(
            `🏓 **${ws}ms** gateway · **${rt}ms** roundtrip`,
          ),
        ],
      });
    },
  },
  {
    name: "prefix",
    aliases: ["setprefix"],
    category: "Utility",
    description: "View or change the server prefix.",
    usage: "prefix [new prefix]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const config = getGuild(guild.id);
      const next = ctx.args[0];
      if (!next) return reply(ctx, `Prefix: \`${config.prefix}\``);
      if (next.length > 5) return replyError(ctx, "Prefix max 5 characters.");
      const { updateGuild } = await import("../../database/index.js");
      updateGuild(guild.id, { prefix: next });
      await reply(ctx, `Prefix updated to \`${next}\``);
    },
  },
  {
    name: "embed",
    category: "Utility",
    description: "Send a custom embed via webhook-style output.",
    usage: 'embed {"title":"Hello","description":"World"}',
    permissions: PermissionFlagsBits.ManageMessages,
    guildOnly: true,
    async run(ctx) {
      const json = ctx.args.join(" ");
      try {
        const data = JSON.parse(json) as Record<string, unknown>;
        const embed = EmbedBuilder.from(data);
        const ch = requireTextChannel(ctx);
        await ch.send({ embeds: [embed] });
        await ctx.message?.delete().catch(() => null);
      } catch {
        await replyError(ctx, "Invalid JSON. Example: `,embed {\"title\":\"Hi\",\"description\":\"test\"}`");
      }
    },
  },
  {
    name: "webhook",
    category: "Utility",
    description: "Send a message through a webhook URL.",
    usage: "webhook <url> <message>",
    permissions: PermissionFlagsBits.ManageWebhooks,
    guildOnly: true,
    async run(ctx) {
      const url = ctx.args[0];
      const content = ctx.args.slice(1).join(" ");
      if (!url?.startsWith("https://discord.com/api/webhooks/")) {
        return replyError(ctx, "Provide a valid webhook URL.");
      }
      const wh = new WebhookClient({ url });
      await wh.send({
        content,
        username: "Gluttony",
        avatarURL: ctx.client.user?.displayAvatarURL(),
      });
      wh.destroy();
      await reply(ctx, "Webhook message sent.");
    },
  },
  {
    name: "avatar",
    aliases: ["av", "pfp"],
    category: "Utility",
    description: "Show a user's avatar.",
    usage: "avatar [user]",
    async run(ctx) {
      const id = ctx.args[0]?.match(/\d+/)?.[0] ?? ctx.message?.author.id;
      const user = id ? await ctx.client.users.fetch(id).catch(() => null) : null;
      if (!user) return replyError(ctx, "User not found.");
      const embed = baseEmbed()
        .setTitle(user.tag)
        .setImage(user.displayAvatarURL({ size: 512 }));
      await ctx.message?.reply({ embeds: [embed] });
    },
  },
  {
    name: "serverinfo",
    aliases: ["si", "guildinfo"],
    category: "Utility",
    description: "Server information.",
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      await guild.fetch();
      const embed = baseEmbed()
        .setTitle(guild.name)
        .setThumbnail(guild.iconURL({ size: 256 }))
        .addFields(
          { name: "Owner", value: `<@${guild.ownerId}>`, inline: true },
          { name: "Members", value: `${guild.memberCount}`, inline: true },
          { name: "Channels", value: `${guild.channels.cache.size}`, inline: true },
          { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
          { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
          { name: "ID", value: guild.id, inline: true },
        );
      await ctx.message?.reply({ embeds: [embed] });
    },
  },
  {
    name: "userinfo",
    aliases: ["ui", "whois"],
    category: "Utility",
    description: "User information.",
    usage: "userinfo [member]",
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const id = ctx.args[0]?.match(/\d+/)?.[0] ?? ctx.message?.author.id;
      const member = await guild.members.fetch(id!).catch(() => null);
      if (!member) return replyError(ctx, "Member not found.");
      const embed = baseEmbed()
        .setTitle(member.user.tag)
        .setThumbnail(member.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: "Joined", value: `<t:${Math.floor(member.joinedTimestamp! / 1000)}:R>`, inline: true },
          { name: "Created", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
          { name: "Roles", value: `${member.roles.cache.size - 1}`, inline: true },
        );
      await ctx.message?.reply({ embeds: [embed] });
    },
  },
  {
    name: "invite",
    category: "Utility",
    description: "Get the bot invite link.",
    async run(ctx) {
      const url = `https://discord.com/api/oauth2/authorize?client_id=${ctx.client.user?.id}&permissions=8&scope=bot%20applications.commands`;
      await reply(ctx, `[Invite Gluttony](${url})`);
    },
  },
];
