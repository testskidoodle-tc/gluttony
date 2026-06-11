import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Message,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";
import type { GluttonyClient } from "../client/GluttonyClient.js";
import type { CommandContext } from "./helpers.js";

export type { CommandContext };

export type SlashDef =
  | SlashCommandBuilder
  | SlashCommandSubcommandsOnlyBuilder
  | SlashCommandOptionsOnlyBuilder
  | Omit<SlashCommandBuilder, "addSubcommand" | "addSubcommandGroup">;

export interface Command {
  name: string;
  aliases?: string[];
  description: string;
  usage?: string;
  category: string;
  permissions?: bigint;
  botPermissions?: bigint;
  guildOnly?: boolean;
  slash?: SlashDef;
  run: (ctx: CommandContext) => Promise<void>;
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<void>;
}
