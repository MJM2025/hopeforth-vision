import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const plan = JSON.parse(await readFile(join(root, "channels.json"), "utf8"));
const dryRun = process.argv.includes("--dry-run");
const token = process.env.DISCORD_BOT_TOKEN?.trim() || "";
const guildId = process.env.DISCORD_GUILD_ID?.trim() || "";

function printPlan() {
  console.log(`${plan.serverName} Discord plan`);
  console.log(`Main channel: #${plan.mainChannel}`);
  for (const category of plan.categories) {
    console.log(`\n${category.name}`);
    for (const channel of category.channels) {
      console.log(`  #${channel.name} — ${channel.topic}`);
    }
  }
}

async function discord(path, options = {}) {
  const response = await fetch(`https://discord.com/api/v10${path}`, {
    ...options,
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = body?.message || response.statusText;
    throw new Error(`Discord ${response.status}: ${message}`);
  }
  return body;
}

async function ensureChannel(existing, payload) {
  const found = existing.find((channel) => channel.name === payload.name && channel.type === payload.type);
  if (found) {
    console.log(`kept #${payload.name}`);
    return found;
  }
  const created = await discord(`/guilds/${guildId}/channels`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  existing.push(created);
  console.log(`created #${payload.name}`);
  return created;
}

async function postOnce(channelId, content) {
  const recent = await discord(`/channels/${channelId}/messages?limit=20`);
  if (recent.some((message) => message.content === content)) {
    console.log("welcome message already posted");
    return;
  }
  await discord(`/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
  console.log("posted welcome message");
}

printPlan();

if (dryRun) {
  console.log("\nDry run only. No Discord server was changed.");
  process.exit(0);
}

if (!token || !guildId) {
  console.error("Set DISCORD_BOT_TOKEN and DISCORD_GUILD_ID before creating channels. The live server was not changed.");
  process.exit(1);
}

const existing = await discord(`/guilds/${guildId}/channels`);
const created = {};

for (const category of plan.categories) {
  const parent = await ensureChannel(existing, { name: category.name, type: 4 });
  for (const channel of category.channels) {
    const readOnly = channel.name === "rules" || channel.name === "announcements" || channel.name === "crisis-resources";
    created[channel.name] = await ensureChannel(existing, {
      name: channel.name,
      type: 0,
      topic: channel.topic,
      parent_id: parent.id,
      permission_overwrites: readOnly
        ? [{ id: guildId, type: 0, deny: "2048" }]
        : [],
    });
  }
}

const rules = [
  `Welcome to Hopeforth.`,
  ``,
  ...plan.rules.map((rule) => `• ${rule}`),
  ``,
  `The main conversation is in #${plan.mainChannel}.`,
].join("\n");

if (created.rules) await postOnce(created.rules.id, rules);
if (created[plan.mainChannel]) {
  await postOnce(
    created[plan.mainChannel].id,
    "Welcome to Hopeforth. This is the town channel. Say hello if you want, and leave whenever you want. This community is not therapy. If you are in crisis, contact local emergency services or 988 in the US."
  );
}
if (created["crisis-resources"]) {
  await postOnce(
    created["crisis-resources"].id,
    "Hopeforth cannot help in an emergency. Contact local emergency services or a crisis line such as 988 in the US. This community is fictional and is not therapy."
  );
}

console.log("Hopeforth Discord channels are ready.");
