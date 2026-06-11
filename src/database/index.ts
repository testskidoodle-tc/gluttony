import Database from "better-sqlite3";
import { SCHEMA } from "./schema.js";
import { DEFAULT_PREFIX } from "../config/theme.js";
import path from "node:path";

export interface GuildConfig {
  guild_id: string;
  prefix: string;
  log_channel_id: string | null;
  mod_category_id: string | null;
  jail_channel_id: string | null;
  jail_role_id: string | null;
  mute_role_id: string | null;
  imute_role_id: string | null;
  rmute_role_id: string | null;
  starboard_channel_id: string | null;
  starboard_threshold: number;
  welcome_channel_id: string | null;
  leave_channel_id: string | null;
  welcome_message: string | null;
  leave_message: string | null;
  autorole_id: string | null;
  antinuke_enabled: number;
  antinuke_threshold: number;
  antiraid_enabled: number;
  antiraid_threshold: number;
  antiraid_min_age_days: number;
  level_enabled: number;
}

let db: Database.Database;

export function initDatabase(file = "gluttony.db"): Database.Database {
  db = new Database(path.resolve(file));
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  return db;
}

export function getDb(): Database.Database {
  if (!db) initDatabase();
  return db;
}

export function getGuild(guildId: string): GuildConfig {
  const row = getDb()
    .prepare("SELECT * FROM guilds WHERE guild_id = ?")
    .get(guildId) as GuildConfig | undefined;

  if (row) return row;

  getDb()
    .prepare("INSERT INTO guilds (guild_id, prefix) VALUES (?, ?)")
    .run(guildId, DEFAULT_PREFIX);

  return getGuild(guildId);
}

export function updateGuild(guildId: string, fields: Partial<GuildConfig>): void {
  getGuild(guildId);
  const keys = Object.keys(fields).filter((k) => k !== "guild_id");
  if (!keys.length) return;
  const sets = keys.map((k) => `${k} = @${k}`).join(", ");
  getDb()
    .prepare(`UPDATE guilds SET ${sets} WHERE guild_id = @guild_id`)
    .run({ ...fields, guild_id: guildId });
}

export function addCase(data: {
  guild_id: string;
  user_id: string;
  moderator_id: string;
  action: string;
  reason?: string;
  duration_ms?: number;
}): number {
  const result = getDb()
    .prepare(
      `INSERT INTO mod_cases (guild_id, user_id, moderator_id, action, reason, duration_ms)
       VALUES (@guild_id, @user_id, @moderator_id, @action, @reason, @duration_ms)`,
    )
    .run(data);
  return Number(result.lastInsertRowid);
}

export function getStaffRoles(guildId: string): string[] {
  return getDb()
    .prepare("SELECT role_id FROM staff_roles WHERE guild_id = ?")
    .all(guildId)
    .map((r) => (r as { role_id: string }).role_id);
}

export function toggleStaffRole(guildId: string, roleId: string): boolean {
  const exists = getDb()
    .prepare("SELECT 1 FROM staff_roles WHERE guild_id = ? AND role_id = ?")
    .get(guildId, roleId);
  if (exists) {
    getDb()
      .prepare("DELETE FROM staff_roles WHERE guild_id = ? AND role_id = ?")
      .run(guildId, roleId);
    return false;
  }
  getDb()
    .prepare("INSERT INTO staff_roles (guild_id, role_id) VALUES (?, ?)")
    .run(guildId, roleId);
  return true;
}

export function addWarning(data: {
  guild_id: string;
  user_id: string;
  moderator_id: string;
  reason: string;
}): number {
  const result = getDb()
    .prepare(
      "INSERT INTO warnings (guild_id, user_id, moderator_id, reason) VALUES (@guild_id, @user_id, @moderator_id, @reason)",
    )
    .run(data);
  return Number(result.lastInsertRowid);
}

export function getWarnings(guildId: string, userId: string) {
  return getDb()
    .prepare(
      "SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC",
    )
    .all(guildId, userId);
}

export function clearWarnings(guildId: string, userId: string): number {
  const r = getDb()
    .prepare("DELETE FROM warnings WHERE guild_id = ? AND user_id = ?")
    .run(guildId, userId);
  return r.changes;
}

export function setInvoke(
  guildId: string,
  command: string,
  type: "message" | "dm",
  content: string,
): void {
  getDb()
    .prepare(
      `INSERT INTO invoke_messages (guild_id, command, type, content) VALUES (?, ?, ?, ?)
       ON CONFLICT(guild_id, command, type) DO UPDATE SET content = excluded.content`,
    )
    .run(guildId, command, type, content);
}

export function getInvoke(
  guildId: string,
  command: string,
  type: "message" | "dm",
): string | null {
  const row = getDb()
    .prepare(
      "SELECT content FROM invoke_messages WHERE guild_id = ? AND command = ? AND type = ?",
    )
    .get(guildId, command, type) as { content: string } | undefined;
  return row?.content ?? null;
}

export function isHardbanned(guildId: string, userId: string): boolean {
  return !!getDb()
    .prepare("SELECT 1 FROM hardbans WHERE guild_id = ? AND user_id = ?")
    .get(guildId, userId);
}

export function toggleHardban(data: {
  guild_id: string;
  user_id: string;
  moderator_id: string;
  reason: string;
}): boolean {
  if (isHardbanned(data.guild_id, data.user_id)) {
    getDb()
      .prepare("DELETE FROM hardbans WHERE guild_id = ? AND user_id = ?")
      .run(data.guild_id, data.user_id);
    return false;
  }
  getDb()
    .prepare(
      "INSERT INTO hardbans (guild_id, user_id, moderator_id, reason) VALUES (?, ?, ?, ?)",
    )
    .run(data.guild_id, data.user_id, data.moderator_id, data.reason);
  return true;
}

export function addXp(guildId: string, userId: string, amount: number): void {
  getDb()
    .prepare(
      `INSERT INTO levels (guild_id, user_id, xp, messages) VALUES (?, ?, ?, 1)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         xp = xp + excluded.xp,
         messages = messages + 1`,
    )
    .run(guildId, userId, amount);
}

export function getLevel(guildId: string, userId: string) {
  return (
    (getDb()
      .prepare("SELECT * FROM levels WHERE guild_id = ? AND user_id = ?")
      .get(guildId, userId) as { xp: number; messages: number } | undefined) ?? {
      xp: 0,
      messages: 0,
    }
  );
}

export function levelFromXp(xp: number): number {
  return Math.floor(0.1 * Math.sqrt(xp));
}

export function xpForLevel(level: number): number {
  return Math.pow(level / 0.1, 2);
}
