import "dotenv/config";
import { client } from "./client/GluttonyClient.js";
import { registerEvents } from "./events/index.js";

registerEvents(client);
await client.start();
