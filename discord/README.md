# Hopeforth Discord

The main channel is `#hopeforth`.

This community is fictional. It is not therapy, diagnosis, or emergency care. If someone is in crisis, they should contact local emergency services or a crisis line such as 988 in the US.

## What is ready

`channels.json` is the channel plan. `setup.mjs` creates those channels in an existing Discord server and posts the welcome notes. It does not create the server itself. Discord requires a person to create the server and invite the bot.

## Open the server

1. Create a Discord server named Hopeforth.
2. Create a bot in the Discord Developer Portal and invite it with Manage Channels and Send Messages.
3. Set `DISCORD_BOT_TOKEN` and `DISCORD_GUILD_ID` in the environment. Do not commit those values.
4. Preview the plan:

```bash
node discord/setup.mjs --dry-run
```

5. Create the channels:

```bash
node discord/setup.mjs
```

Running the setup again keeps channels that already exist.
