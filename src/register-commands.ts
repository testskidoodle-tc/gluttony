import "dotenv/config";
import { REST, Routes } from "discord.js";
import { getAllCommands } from "./commands/loader.js";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error("Set DISCORD_TOKEN and CLIENT_ID in .env");
  process.exit(1);
}

const commands = getAllCommands()
  .filter((c) => c.slash)
  .map((c) => c.slash!.toJSON());

const rest = new REST({ version: "10" }).setToken(token);

try {
  if (guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
    console.log(`Registered ${commands.length} guild commands`);
  } else {
    await rest.put(Routes.applicationCommands(clientId), { body: commands });
    console.log(`Registered ${commands.length} global commands`);
  }
} catch (err) {
  console.error(err);
  process.exit(1);
}
