import { PermissionFlagsBits, ChannelType, type User } from "discord.js";
import type { Command } from "../types.js";
import { reply, replyError, requireGuild, requireTextChannel } from "../helpers.js";
import { getDb } from "../../database/index.js";
import { baseEmbed, successEmbed } from "../../embeds/builder.js";
import { Theme } from "../../config/theme.js";
import { parseDuration, formatDuration } from "../../utils/duration.js";

export const funCommands: Command[] = [
  {
    name: "giveaway",
    aliases: ["gw"],
    category: "Fun",
    description: "Start a giveaway.",
    usage: "giveaway <duration> <winners> <prize>",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const ms = parseDuration(ctx.args[0] ?? "");
      const winners = parseInt(ctx.args[1] ?? "1", 10);
      const prize = ctx.args.slice(2).join(" ");
      if (!ms || !prize) {
        return replyError(ctx, "Usage: `,giveaway 1h 1 Nitro Classic`");
      }

      const endsAt = Math.floor((Date.now() + ms) / 1000);
      const embed = baseEmbed(Theme.accent)
        .setTitle("🎉 Giveaway")
        .setDescription(`**Prize:** ${prize}\n**Winners:** ${winners}\n**Ends:** <t:${endsAt}:R>`)
        .setFooter({ text: "React with 🎉 to enter" });

      const ch = requireTextChannel(ctx);
      const msg = await ch.send({ embeds: [embed] });
      await msg?.react("🎉");

      getDb()
        .prepare(
          `INSERT INTO giveaways (guild_id, channel_id, message_id, prize, winners, ends_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(guild.id, msg?.channelId, msg?.id, prize, winners, Date.now() + ms);

      setTimeout(async () => {
        try {
          const fresh = await msg?.fetch();
          const reaction = fresh?.reactions.cache.get("🎉");
          const users = await reaction?.users.fetch();
          const entries = users?.filter((u: User) => !u.bot) ?? new Map();
          const pool = [...entries.values()];
          const picked: string[] = [];
          for (let i = 0; i < Math.min(winners, pool.length); i++) {
            const idx = Math.floor(Math.random() * pool.length);
            picked.push(pool.splice(idx, 1)[0].id);
          }
          const winnersText = picked.length
            ? picked.map((id) => `<@${id}>`).join(", ")
            : "No valid entries";
          await fresh?.reply({
            embeds: [
              successEmbed(`**${prize}** winners: ${winnersText}`).setTitle("Giveaway ended"),
            ],
          });
          getDb()
            .prepare("UPDATE giveaways SET ended = 1 WHERE message_id = ?")
            .run(msg?.id);
        } catch {
          /* channel deleted */
        }
      }, ms);

      await reply(ctx, `Giveaway started — ends in **${formatDuration(ms)}**.`);
    },
  },
  {
    name: "poll",
    category: "Fun",
    description: "Create a quick poll.",
    usage: "poll <question> | <option1> | <option2> [...]",
    guildOnly: true,
    async run(ctx) {
      const raw = ctx.args.join(" ");
      const parts = raw.split("|").map((s) => s.trim());
      if (parts.length < 3) {
        return replyError(ctx, "Usage: `,poll Best color? | Red | Blue | Green`");
      }
      const [question, ...options] = parts;
      const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
      const desc = options
        .slice(0, 10)
        .map((o, i) => `${emojis[i]} ${o}`)
        .join("\n");
      const embed = baseEmbed(Theme.info).setTitle(`📊 ${question}`).setDescription(desc);
      const ch = requireTextChannel(ctx);
      const msg = await ch.send({ embeds: [embed] });
      for (let i = 0; i < Math.min(options.length, 10); i++) {
        await msg?.react(emojis[i]);
      }
    },
  },
  {
    name: "remind",
    aliases: ["reminder"],
    category: "Fun",
    description: "Set a personal reminder.",
    usage: "remind <duration> <message>",
    async run(ctx) {
      const ms = parseDuration(ctx.args[0] ?? "");
      const text = ctx.args.slice(1).join(" ");
      if (!ms || !text) return replyError(ctx, "Usage: `,remind 30m Take a break`");
      const userId = ctx.message?.author.id;
      setTimeout(async () => {
        const user = userId ? await ctx.client.users.fetch(userId).catch(() => null) : null;
        await user?.send({
          embeds: [
            baseEmbed(Theme.warning).setTitle("⏰ Reminder").setDescription(text),
          ],
        });
      }, ms);
      await reply(ctx, `I'll remind you in **${formatDuration(ms)}**.`);
    },
  },
  {
    name: "autoresponder",
    aliases: ["ar"],
    category: "Fun",
    description: "Manage auto responders.",
    usage: "autoresponder <add|remove|list> [trigger] [response]",
    permissions: PermissionFlagsBits.ManageGuild,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const db = getDb();

      if (sub === "add") {
        const trigger = ctx.args[1]?.toLowerCase();
        const response = ctx.args.slice(2).join(" ");
        if (!trigger || !response) return replyError(ctx, "Usage: `,autoresponder add hello Hi there!`");
        db.prepare(
          "INSERT INTO auto_responders (guild_id, trigger, response) VALUES (?, ?, ?)",
        ).run(guild.id, trigger, response);
        return reply(ctx, `Auto responder added for \`${trigger}\`.`);
      }
      if (sub === "remove") {
        const trigger = ctx.args[1]?.toLowerCase();
        db.prepare("DELETE FROM auto_responders WHERE guild_id = ? AND trigger = ?").run(
          guild.id,
          trigger,
        );
        return reply(ctx, `Removed responder for \`${trigger}\`.`);
      }
      if (sub === "list") {
        const rows = db
          .prepare("SELECT trigger, response FROM auto_responders WHERE guild_id = ?")
          .all(guild.id) as { trigger: string; response: string }[];
        if (!rows.length) return reply(ctx, "No auto responders.");
        const list = rows.map((r) => `**\`${r.trigger}\`** → ${r.response}`).join("\n");
        return reply(ctx, list);
      }
      await reply(ctx, "Usage: `autoresponder add|remove|list`");
    },
  },
  {
    name: "voicemaster",
    aliases: ["vm"],
    category: "Fun",
    description: "Setup VoiceMaster join-to-create.",
    usage: "voicemaster <setup|set> [channel]",
    permissions: PermissionFlagsBits.ManageChannels,
    guildOnly: true,
    async run(ctx) {
      const guild = requireGuild(ctx);
      const sub = ctx.args[0]?.toLowerCase();
      const db = getDb();

      if (sub === "setup") {
        const category = await guild.channels.create({
          name: "Voice Channels",
          type: ChannelType.GuildCategory,
        });
        const join = await guild.channels.create({
          name: "➕ Join to Create",
          type: ChannelType.GuildVoice,
          parent: category.id,
        });
        db.prepare(
          `INSERT INTO voicemaster (guild_id, join_channel_id, category_id) VALUES (?, ?, ?)
           ON CONFLICT(guild_id) DO UPDATE SET join_channel_id = excluded.join_channel_id, category_id = excluded.category_id`,
        ).run(guild.id, join.id, category.id);
        return reply(ctx, `VoiceMaster ready.\nJoin: ${join}`);
      }

      await reply(ctx, "Use `,voicemaster setup` to create join-to-create channels.");
    },
  },
];
