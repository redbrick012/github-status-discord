import fs from "fs";
import fetch from "node-fetch";

const STATUS_URL = "https://www.githubstatus.com/api/v2/summary.json";
const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const STATE_FILE = "./github_status_state.json";

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  }
  return { indicator: null, incidents: {} };
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

async function sendDiscord(message) {
  await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [{
        title: "GitHub Status Update",
        description: message,
        timestamp: new Date().toISOString()
      }]
    })
  });
}

async function main() {
  const res = await fetch(STATUS_URL);
  const data = await res.json();

  const state = loadState();

  const currentIndicator = data.status.indicator;
  const incidents = data.incidents;

  // Overall status change
  if (state.indicator && state.indicator !== currentIndicator) {
    await sendDiscord(
      `**Overall Status Changed**\n\`${state.indicator}\` → \`${currentIndicator}\``
    );
  }

  const newIncidents = {};

  for (const inc of incidents) {
    newIncidents[inc.id] = inc.updated_at;

    if (state.incidents[inc.id] !== inc.updated_at) {
      await sendDiscord(
        `**Incident:** ${inc.name}\n**Status:** ${inc.status}\n${inc.shortlink}`
      );
    }
  }

  saveState({
    indicator: currentIndicator,
    incidents: newIncidents
  });
}

main().catch(err => {
  console.error("Status check failed:", err);
  process.exit(1);
});
