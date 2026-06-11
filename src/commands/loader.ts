import type { GluttonyClient } from "../client/GluttonyClient.js";
import { moderationCommands } from "./moderation/index.js";
import { setupCommands } from "./setup/index.js";
import { securityCommands } from "./security/index.js";
import { utilityCommands } from "./utility/index.js";
import { configCommands } from "./config/index.js";
import { roleCommands } from "./roles/index.js";
import { ticketCommands } from "./tickets/index.js";
import { funCommands } from "./fun/index.js";

const allCommands = [
  ...moderationCommands,
  ...setupCommands,
  ...securityCommands,
  ...utilityCommands,
  ...configCommands,
  ...roleCommands,
  ...ticketCommands,
  ...funCommands,
];

export async function loadCommands(client: GluttonyClient): Promise<void> {
  for (const cmd of allCommands) {
    client.commands.set(cmd.name, cmd);
    for (const alias of cmd.aliases ?? []) {
      client.aliases.set(alias, cmd.name);
    }
  }
  console.log(`[Gluttony] Loaded ${allCommands.length} commands`);
}

export function getAllCommands() {
  return allCommands;
}
