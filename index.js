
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

// ==========================================
// CONFIG VALIDATION
// ==========================================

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

const processedMessages = new Set();

// ==========================================
// GET MESSAGE CONTENT
// ==========================================

function getMessageText(message) {
  const parts = [message.content || ""];

  for (const embed of message.embeds || []) {
    parts.push(embed.title || "");
    parts.push(embed.description || "");

    for (const field of embed.fields || []) {
      parts.push(field.name || "");
      parts.push(field.value || "");
    }

    parts.push(embed.footer?.text || "");
  }

  return parts.join("\n");
}

// ==========================================
// EXTRACT USER ID
// ==========================================

function extractUserId(text) {
  const match = text.match(
    /\bUserId\s*:\s*`?(\d{17,20})`?/i
  );

  return match ? match[1] : null;
}

// ==========================================
// EXTRACT QUESTION 5
// ==========================================

function extractLicenseAnswer(text) {
  const match = text.match(
    /^\s*#{1,6}\s*\*\*?5\.\*\*?\s*Licen[țt]e\s+de[țt]inute\s*:\s*([\s\S]*?)(?=^\s*#{1,6}\s*\*\*?6\.\*\*?|^\s*\*\*Submission stats\*\*|^\s*Submission stats|$)/mi
  );

  if (!match) {
    return null;
  }

  return match[1]
    .replace(/&#x20;/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[`*_~]/g, "")
    .trim();
}

// ==========================================
// DETECT LICENSES
// ==========================================

function detectLicenses(answer) {
  const normalized = answer.toLowerCase();

  return {
    hs: /\bhs\b/i.test(normalized),
    heli: /\bheli\b/i.test(normalized)
  };
}

// ==========================================
// CHECK ACCEPTED APPLICATION
// ==========================================

function isAcceptedApplication(text) {
  return /submission has been accepted successfully/i.test(text);
}

// ==========================================
// PROCESS APPLICATION
// ==========================================

async function processApplication(message, eventName) {
  if (message.channelId !== CHANNEL_ID) {
    return;
  }

  if (!message.guild) {
    console.log("[INFO] Message is not from a server.");
    return;
  }

  const text = getMessageText(message);

  console.log("\n========== APPY DIAGNOSTIC ==========");
  console.log("Event:", eventName);
  console.log("Message ID:", message.id);
  console.log("Author:", message.author?.tag || "Unknown");
  console.log("Webhook ID:", message.webhookId || "No");
  console.log("Content length:", message.content?.length || 0);
  console.log("Embeds:", message.embeds.length);
  console.log("Accepted:", isAcceptedApplication(text));
  console.log("UserId found:", Boolean(extractUserId(text)));
  console.log("License question found:", Boolean(extractLicenseAnswer(text)));
  console.log("=====================================");

  if (!isAcceptedApplication(text)) {
    console.log("[INFO] Not an accepted application.");
    return;
  }

  if (processedMessages.has(message.id)) {
    console.log("[INFO] Already processed.");
    return;
  }

  // Extract applicant
  const userId = extractUserId(text);

  if (!userId) {
    console.log("[ERROR] UserId not found.");
    return;
  }

  // Extract license
  const answer = extractLicenseAnswer(text);

  if (!answer) {
    console.log("[ERROR] Question 5 not found.");
    return;
  }

  const licenses = detectLicenses(answer);

  console.log("[INFO] Applicant ID:", userId);
  console.log("[INFO] License answer:", answer);
  console.log("[INFO] HS selected:", licenses.hs);
  console.log("[INFO] Heli selected:", licenses.heli);

  if (!licenses.hs && !licenses.heli) {
    console.log("[INFO] No supported license selected.");
    processedMessages.add(message.id);
    return;
  }

  try {
    const member = await message.guild.members.fetch(userId);

    const rolesToAdd = [];

    if (
      licenses.hs &&
      !member.roles.cache.has(ROLES.HS)
    ) {
      rolesToAdd.push(ROLES.HS);
    }

    if (
      licenses.heli &&
      !member.roles.cache.has(ROLES.HELI)
    ) {
      rolesToAdd.push(ROLES.HELI);
    }

    if (rolesToAdd.length === 0) {
      console.log("[INFO] Member already has required roles.");
      processedMessages.add(message.id);
      return;
    }

    await member.roles.add(
      rolesToAdd,
      "Appy accepted application - automatic license assignment"
    );

    console.log("[SUCCESS] Roles assigned!");
    console.log("[SUCCESS] Member:", member.user.tag);
    console.log("[SUCCESS] User ID:", userId);
    console.log("[SUCCESS] Roles:", rolesToAdd.join(", "));

    processedMessages.add(message.id);

  } catch (error) {
    console.error("[ERROR] Role assignment failed:", error);
  }
}

// ==========================================
// GLOBAL MESSAGE DIAGNOSTIC
// ==========================================

client.on("messageCreate", async (message) => {
  // Log messages from all channels to identify
  // whether the bot receives Discord messages.

  console.log("\n===== GLOBAL MESSAGE TEST =====");
  console.log("Channel ID:", message.channelId);
  console.log("Author:", message.author?.tag || "Unknown");
  console.log("Webhook ID:", message.webhookId || "No");
  console.log("Is bot:", message.author?.bot ?? "Unknown");
  console.log("Content length:", message.content?.length || 0);
  console.log("Embeds:", message.embeds.length);
  console.log("===============================\n");

  if (message.channelId !== CHANNEL_ID) {
    console.log("[INFO] Message ignored: different channel.");
    return;
  }

  try {
    await processApplication(message, "messageCreate");
  } catch (error) {
    console.error("[ERROR] Message processing failed:", error);
  }
});

// ==========================================
// MESSAGE UPDATE
// ==========================================

client.on("messageUpdate", async (oldMessage, newMessage) => {
  try {
    if (newMessage.partial) {
      newMessage = await newMessage.fetch();
    }

    console.log("[INFO] Message updated:", newMessage.channelId);

    await processApplication(newMessage, "messageUpdate");

  } catch (error) {
    console.error("[ERROR] Message update failed:", error);
  }
});

// ==========================================
// BOT READY
// ==========================================

client.once("ready", () => {
  console.log("\n=================================");
  console.log("APPY LICENSE BOT IS ONLINE!");
  console.log("Logged in as:", client.user.tag);
  console.log("Watching channel:", CHANNEL_ID);
  console.log("=================================\n");
});

// ==========================================
// SYSTEM ERROR HANDLING
// ==========================================

process.on("SIGTERM", () => {
  console.log("[SYSTEM] Received SIGTERM.");
});

process.on("unhandledRejection", (error) => {
  console.error("[SYSTEM] Unhandled rejection:", error);
});

process.on("uncaughtException", (error) => {
  console.error("[SYSTEM] Uncaught exception:", error);
});

// ==========================================
// DISCORD LOGIN
// ==========================================

console.log("[SYSTEM] Connecting to Discord...");

client.login(TOKEN).catch((error) => {
  console.error("[ERROR] Discord login failed:", error);
});
