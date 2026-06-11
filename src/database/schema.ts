export const SCHEMA = `
CREATE TABLE IF NOT EXISTS guilds (
  guild_id TEXT PRIMARY KEY,
  prefix TEXT DEFAULT ',',
  log_channel_id TEXT,
  mod_category_id TEXT,
  jail_channel_id TEXT,
  jail_role_id TEXT,
  mute_role_id TEXT,
  imute_role_id TEXT,
  rmute_role_id TEXT,
  starboard_channel_id TEXT,
  starboard_threshold INTEGER DEFAULT 3,
  welcome_channel_id TEXT,
  leave_channel_id TEXT,
  welcome_message TEXT,
  leave_message TEXT,
  autorole_id TEXT,
  antinuke_enabled INTEGER DEFAULT 0,
  antinuke_threshold INTEGER DEFAULT 3,
  antiraid_enabled INTEGER DEFAULT 0,
  antiraid_threshold INTEGER DEFAULT 5,
  antiraid_min_age_days INTEGER DEFAULT 7,
  level_enabled INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS staff_roles (
  guild_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  PRIMARY KEY (guild_id, role_id)
);

CREATE TABLE IF NOT EXISTS mod_cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  moderator_id TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  duration_ms INTEGER,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS warnings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  moderator_id TEXT NOT NULL,
  reason TEXT,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS hardbans (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  moderator_id TEXT NOT NULL,
  reason TEXT,
  created_at INTEGER DEFAULT (strftime('%s','now')),
  PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS invoke_messages (
  guild_id TEXT NOT NULL,
  command TEXT NOT NULL,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  PRIMARY KEY (guild_id, command, type)
);

CREATE TABLE IF NOT EXISTS reaction_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  role_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auto_responders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  trigger TEXT NOT NULL,
  response TEXT NOT NULL,
  exact INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  panel_name TEXT,
  status TEXT DEFAULT 'open',
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS ticket_panels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  name TEXT NOT NULL,
  channel_id TEXT,
  message_id TEXT,
  category_id TEXT,
  embed_json TEXT,
  UNIQUE(guild_id, name)
);

CREATE TABLE IF NOT EXISTS giveaways (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  prize TEXT NOT NULL,
  winners INTEGER DEFAULT 1,
  ends_at INTEGER NOT NULL,
  ended INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS levels (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  xp INTEGER DEFAULT 0,
  messages INTEGER DEFAULT 0,
  PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS filters (
  guild_id TEXT NOT NULL,
  type TEXT NOT NULL,
  enabled INTEGER DEFAULT 1,
  config_json TEXT,
  PRIMARY KEY (guild_id, type)
);

CREATE TABLE IF NOT EXISTS command_aliases (
  guild_id TEXT NOT NULL,
  alias TEXT NOT NULL,
  command TEXT NOT NULL,
  PRIMARY KEY (guild_id, alias)
);

CREATE TABLE IF NOT EXISTS voicemaster (
  guild_id TEXT PRIMARY KEY,
  join_channel_id TEXT,
  category_id TEXT
);
`;
