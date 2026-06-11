# Gluttony

<p align="center">
  <strong>🍷 Open-source Discord moderation & community bot</strong><br>
  Inspired by the polish of <a href="https://bleed.bot">bleed</a> and <a href="https://greed.best">greed</a> — built for self-hosting.
</p>

Gluttony is an autonomous, self-hosted Discord bot with moderation, security, tickets, leveling, giveaways, VoiceMaster, starboard, and more. It uses a **comma prefix** (`,`) by default — familiar if you've used bleed or greed — plus slash commands for key actions.

## Features

| Category | Highlights |
|----------|------------|
| **Moderation** | ban, kick, timeout, warn, jail, softban, hardban, purge, lock, nuke, slowmode |
| **Setup** | `,setup`, `,setupmute`, staff binds, custom invoke messages |
| **Security** | antinuke, antiraid/join gate, automod filters, stripstaff |
| **Tickets** | panels, open/close, add/remove users, trainee-ready structure |
| **Roles** | autorole, reaction roles, button roles |
| **Community** | welcome/leave, starboard, leveling, giveaways, polls, reminders |
| **Voice** | VoiceMaster join-to-create |
| **Utility** | paginated help, embed builder, webhooks, server/user info |

## Quick start

### 1. Create a Discord application

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications)
2. Create an application → **Bot** → reset token
3. Enable **Message Content Intent**, **Server Members Intent**, and **Presence Intent**
4. Copy **Application ID** and **Bot Token**

### 2. Install & configure

```bash
git clone https://github.com/YOUR_USERNAME/gluttony.git
cd gluttony
npm install
cp .env.example .env
```

Edit `.env`:

```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_application_id
# Optional: register slash commands to one guild while developing
GUILD_ID=your_test_server_id
```

### 3. Register slash commands & run

```bash
npm run register
npm run dev
```

For production:

```bash
npm run build
npm start
```

### 4. Invite the bot

Use `,invite` in any server, or:

```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=8&scope=bot%20applications.commands
```

## First-time server setup

```
,setup          → creates mod logs, jail channel & role
,setupmute      → creates mute / image mute / reaction mute roles
,bind staff @Moderator
,help           → paginated command browser
,help moderation
```

## Command prefix

Default prefix is `,`. Change with:

```
,prefix !
```

Mention the bot to see the current prefix.

## Invoke messages (bleed-style)

Customize moderation responses with variables:

```
,invoke ban message {user.mention} was banned for {reason}
,invoke ban dm You were banned from {guild}. Reason: {reason}
```

Variables: `{user.mention}`, `{user.tag}`, `{moderator.mention}`, `{reason}`, `{duration}`, `{case}`, `{guild}`

## Duration syntax

Same style as bleed/greed:

```
,timeout @user 1h Being rude
,timeout @user 2d3h
,remind 30m Drink water
,giveaway 1d 2 Nitro
```

## Tech stack

- **Node.js 20+**
- **discord.js 14**
- **TypeScript**
- **SQLite** (better-sqlite3) — zero external DB setup

## Project structure

```
src/
├── client/          # Bot client & prefix handler
├── commands/        # Command modules by category
├── database/        # SQLite schema & queries
├── embeds/          # Themed embed builders
├── events/          # Listeners (automod, tickets, voicemaster…)
├── services/        # Moderation helpers
└── utils/           # Duration parsing, pagination, variables
```

## Contributing

PRs welcome. This is MIT licensed — fork it, host it, extend it.

## Disclaimer

Gluttony is an **independent open-source project**. It is not affiliated with bleed.bot or greed. Feature categories are inspired by common moderation-bot patterns; implementations are original.

## License

[MIT](./LICENSE)
