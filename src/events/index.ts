import {
  ChannelType,
  Events,
  type GuildMember,
  type PartialGuildMember,
  type MessageReaction,
  type PartialMessageReaction,
  type PartialUser,
  type User,
} from "discord.js";
import type { GluttonyClient } from "../client/GluttonyClient.js";
import {
  getGuild,
  isHardbanned,
  addXp,
  getDb,
  levelFromXp,
} from "../database/index.js";
import { baseEmbed } from "../embeds/builder.js";
import { resolveVariables } from "../utils/variables.js";
import { Theme } from "../config/theme.js";

export function registerEvents(client: GluttonyClient): void {
  client.on(Events.GuildMemberAdd, onMemberAdd);
  client.on(Events.GuildMemberRemove, onMemberRemove);
  client.on(Events.MessageCreate, onMessageAutomod);
  client.on(Events.MessageReactionAdd, onReactionAdd);
  client.on(Events.InteractionCreate, onInteraction);
  client.on(Events.VoiceStateUpdate, onVoiceUpdate);
}

async function onMemberAdd(member: GuildMember): Promise<void> {
  const config = getGuild(member.guild.id);

  if (isHardbanned(member.guild.id, member.id)) {
    await member.ban({ reason: "Gluttony hardban rejoin" }).catch(() => null);
    return;
  }

  if (config.autorole_id) {
    await member.roles.add(config.autorole_id).catch(() => null);
  }

  if (config.welcome_channel_id && config.welcome_message) {
    const ch = member.guild.channels.cache.get(config.welcome_channel_id);
    if (ch?.isTextBased()) {
      const text = resolveVariables(config.welcome_message, {
        user: member,
        guildName: member.guild.name,
      });
      await ch.send({ embeds: [baseEmbed(Theme.primary).setDescription(text)] });
    }
  }

  if (config.antiraid_enabled) {
    const ageDays =
      (Date.now() - member.user.createdTimestamp) / 86_400_000;
    if (ageDays < config.antiraid_min_age_days) {
      await member.kick("Antiraid: account too new").catch(() => null);
    }
  }
}

async function onMemberRemove(member: GuildMember | PartialGuildMember): Promise<void> {
  const config = getGuild(member.guild.id);
  if (config.leave_channel_id && config.leave_message) {
    const ch = member.guild.channels.cache.get(config.leave_channel_id);
    if (ch?.isTextBased()) {
      const text = resolveVariables(config.leave_message, {
        user: member.user,
        guildName: member.guild.name,
      });
      await ch.send({ embeds: [baseEmbed(Theme.muted).setDescription(text)] });
    }
  }
}

async function onMessageAutomod(message: import("discord.js").Message): Promise<void> {
  if (message.author.bot || !message.guild) return;

  const config = getGuild(message.guild.id);
  if (config.level_enabled) {
    addXp(message.guild.id, message.author.id, 15 + Math.floor(Math.random() * 10));
  }

  const db = getDb();
  const responders = db
    .prepare("SELECT trigger, response FROM auto_responders WHERE guild_id = ?")
    .all(message.guild.id) as { trigger: string; response: string }[];
  for (const r of responders) {
    if (message.content.toLowerCase().includes(r.trigger)) {
      await message.reply({ embeds: [baseEmbed().setDescription(r.response)] });
      break;
    }
  }

  const filters = db
    .prepare("SELECT type, enabled FROM filters WHERE guild_id = ? AND enabled = 1")
    .all(message.guild.id) as { type: string }[];

  for (const f of filters) {
    if (f.type === "invites" && /discord\.(gg|com\/invite)/i.test(message.content)) {
      await message.delete().catch(() => null);
      return;
    }
    if (f.type === "links" && /https?:\/\//i.test(message.content)) {
      await message.delete().catch(() => null);
      return;
    }
    if (f.type === "caps" && message.content.length > 8) {
      const caps = message.content.replace(/[^A-Z]/g, "").length;
      if (caps / message.content.length > 0.7) {
        await message.delete().catch(() => null);
        return;
      }
    }
  }

  if (config.starboard_channel_id) {
    /* starboard handled on reaction */
  }
}

async function onReactionAdd(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<void> {
  if (user.bot || !reaction.message.guild) return;
  const full = reaction.partial ? await reaction.fetch().catch(() => null) : reaction;
  if (!full) return;

  const db = getDb();
  const emoji = full.emoji.id ? `<:${full.emoji.name}:${full.emoji.id}>` : full.emoji.name ?? "";
  const row = db
    .prepare(
      "SELECT role_id FROM reaction_roles WHERE guild_id = ? AND message_id = ? AND emoji = ?",
    )
    .get(reaction.message.guild.id, full.message.id, emoji) as { role_id: string } | undefined;

  if (row) {
    const member = await reaction.message.guild.members.fetch(user.id!).catch(() => null);
    if (member) await member.roles.add(row.role_id).catch(() => null);
  }

  const config = getGuild(reaction.message.guild.id);
  if (
    config.starboard_channel_id &&
    full.emoji.name === "⭐" &&
    full.message.channelId !== config.starboard_channel_id
  ) {
    const count = full.count ?? 0;
    if (count >= config.starboard_threshold) {
      const starCh = reaction.message.guild.channels.cache.get(config.starboard_channel_id);
      if (starCh?.isTextBased()) {
        const embed = baseEmbed(Theme.accent)
          .setAuthor({
            name: full.message.author?.tag ?? "Unknown",
            iconURL: full.message.author?.displayAvatarURL(),
          })
          .setDescription(full.message.content || "[attachment/embed]")
          .addFields({ name: "Source", value: `[Jump](${full.message.url})` });
        await starCh.send({ embeds: [embed] });
      }
    }
  }
}

async function onInteraction(interaction: import("discord.js").Interaction): Promise<void> {
  if (interaction.isChatInputCommand()) {
    const cmd = (interaction.client as GluttonyClient).commands.get(interaction.commandName);
    if (!cmd) return;
    await cmd.run({
      client: interaction.client as GluttonyClient,
      interaction,
      args: [],
      prefix: ",",
    });
    return;
  }

  if (interaction.isButton()) {
    const [ns, type, ...rest] = interaction.customId.split(":");
    if (ns !== "gluttony") return;

    if (type === "role" && interaction.guild && interaction.member) {
      const roleId = rest[0]!;
      const member = interaction.member as import("discord.js").GuildMember;
      const has = member.roles.cache.has(roleId);
      if (has) await member.roles.remove(roleId);
      else await member.roles.add(roleId);
      await interaction.reply({
        embeds: [baseEmbed(has ? Theme.warning : Theme.success).setDescription(has ? "Role removed." : "Role added.")],
        ephemeral: true,
      });
      return;
    }

    if (type === "ticket" && rest[0] === "open" && interaction.guild) {
      const panelName = rest[1] ?? "support";
      const db = getDb();
      const existing = db
        .prepare(
          "SELECT channel_id FROM tickets WHERE guild_id = ? AND owner_id = ? AND status = 'open'",
        )
        .get(interaction.guild.id, interaction.user.id) as { channel_id: string } | undefined;
      if (existing) {
        await interaction.reply({
          embeds: [baseEmbed(Theme.warning).setDescription(`You already have <#${existing.channel_id}>`)],
          ephemeral: true,
        });
        return;
      }

      const channel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`.slice(0, 32),
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: interaction.guild.roles.everyone.id, deny: ["ViewChannel"] },
          {
            id: interaction.user.id,
            allow: ["ViewChannel", "SendMessages", "ReadMessageHistory"],
          },
        ],
      });

      db.prepare(
        "INSERT INTO tickets (guild_id, channel_id, owner_id, panel_name) VALUES (?, ?, ?, ?)",
      ).run(interaction.guild.id, channel.id, interaction.user.id, panelName);

      await channel.send({
        embeds: [
          baseEmbed(Theme.primary)
            .setTitle("🎫 Ticket Opened")
            .setDescription(`Welcome ${interaction.user}! Staff will be with you shortly.\nUse \`,tickets close\` when done.`),
        ],
      });

      await interaction.reply({
        embeds: [baseEmbed(Theme.success).setDescription(`Ticket created: ${channel}`)],
        ephemeral: true,
      });
    }
  }
}

async function onVoiceUpdate(
  oldState: import("discord.js").VoiceState,
  newState: import("discord.js").VoiceState,
): Promise<void> {
  const guild = newState.guild;
  const db = getDb();
  const vm = db
    .prepare("SELECT join_channel_id, category_id FROM voicemaster WHERE guild_id = ?")
    .get(guild.id) as { join_channel_id: string; category_id: string } | undefined;
  if (!vm) return;

  if (newState.channelId === vm.join_channel_id) {
    const ch = await guild.channels.create({
      name: `${newState.member?.displayName ?? "Room"}'s Channel`,
      type: ChannelType.GuildVoice,
      parent: vm.category_id,
    });
    await newState.setChannel(ch);
  }

  if (
    oldState.channel &&
    oldState.channel.parentId === vm.category_id &&
    oldState.channel.id !== vm.join_channel_id &&
    oldState.channel.members.size === 0
  ) {
    await oldState.channel.delete().catch(() => null);
  }
}
