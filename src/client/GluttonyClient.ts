import {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  type Message,
} from "discord.js";
import { initDatabase, getGuild } from "../database/index.js";
import type { Command } from "../commands/types.js";
import { loadCommands } from "../commands/loader.js";
import { DEFAULT_PREFIX } from "../config/theme.js";
import { argsFromMessage } from "../utils/args.js";
import { errorEmbed } from "../embeds/builder.js";

export class GluttonyClient extends Client {
  commands = new Collection<string, Command>();
  aliases = new Collection<string, string>();

  constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.MessageContent,
      ],
      partials: [Partials.Message, Partials.Channel, Partials.Reaction],
    });
  }

  async start(): Promise<void> {
    initDatabase();
    await loadCommands(this);
    this.once("ready", () => {
      console.log(`[Gluttony] Logged in as ${this.user?.tag}`);
      this.user?.setActivity({ name: ",help | gluttony" });
    });
    this.on("messageCreate", (m) => this.onPrefixCommand(m));
    await this.login(process.env.DISCORD_TOKEN);
  }

  private async onPrefixCommand(message: Message): Promise<void> {
    if (message.author.bot || !message.guild) return;

    const config = getGuild(message.guild.id);
    const prefix = config.prefix || DEFAULT_PREFIX;
    const mentionPrefix = `<@${this.user?.id}>`;
    const mentionPrefixNick = `<@!${this.user?.id}>`;

    let usedPrefix = "";
    if (message.content.startsWith(prefix)) usedPrefix = prefix;
    else if (message.content.startsWith(mentionPrefix)) usedPrefix = mentionPrefix;
    else if (message.content.startsWith(mentionPrefixNick)) usedPrefix = mentionPrefixNick;
    else return;

    if (usedPrefix !== prefix && (usedPrefix === mentionPrefix || usedPrefix === mentionPrefixNick)) {
      if (message.content.trim() === usedPrefix || message.content.trim() === `${usedPrefix} `) {
        await message.reply({
          embeds: [
            errorEmbed(`My prefix in this server is \`${prefix}\``).setTitle("Gluttony"),
          ],
        });
        return;
      }
    }

    const args = argsFromMessage(message, usedPrefix);
    const name = args.shift()?.toLowerCase();
    if (!name) return;

    const cmd =
      this.commands.get(name) ??
      (this.aliases.get(name) ? this.commands.get(this.aliases.get(name)!) : undefined);

    if (!cmd) return;

    try {
      await cmd.run({ client: this, message, args, prefix });
    } catch (err) {
      console.error(`[Command ${cmd.name}]`, err);
      await message.reply({
        embeds: [errorEmbed("Something went wrong running that command.")],
      });
    }
  }
}

export const client = new GluttonyClient();
