
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

// ==========================================
// RAILWAY VARIABLES
// ==========================================

const TOKEN = process.env.TOKEN;
const CHANNEL_ID = process.env.APPY_CHANNEL_ID;

const ROLES = {
  HS: process.env.HS_ROLE_ID,
  HELI: process.env.HELI_ROLE_ID
};

// Validate configuration
const requiredVariables = {
  TOKEN,
  APPY_CHANNEL_ID: CHANNEL_ID,
  HS_ROLE_ID: ROLES.HS,
  HELI_ROLE_ID: ROLES.HELI
};

for (const [name, value] of Object.entries(requiredVariables)) {
  if (!value) {
    console.error(`[CONFIG ERROR] Missing Railway variable: ${name}`);
    process.exit(1);
  }
}

console.log("[CONFIG] Railway variables loaded successfully.");
console.log("[CONFIG] Appy channel:", CHANNEL_ID);
console.log("[CONFIG] HS role:", ROLES.HS);
console.log("[CONFIG] Heli role:", ROLES.HELI);

// ==========================================
// DISCORD CLIENT
// ==========================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [
    Partials.Channel,
    Partials.Message
  ]
});
