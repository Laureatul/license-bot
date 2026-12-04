
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

// ==========================================
// CONFIGURARE
// ==========================================

const TOKEN = process.env.TOKEN;

const CHANNEL_ID = "1549472600734965861";

const ROLES = {
  HS: "1578396182307151983",
  HELI: "1578396325060411473"
};

if (!TOKEN) {
  console.error("[ERROR] TOKEN is missing in Railway Variables!");
  process.exit(1);
}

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

// Prevent processing the same message twice.
const processedMessages = new Set();

// ==========================================
// EXTRACT MESSAGE CONTENT
// ==========================================

function getMessageText(message) {
  const parts = [];

  parts.push(message.content || "");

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
// EXTRACT DISCORD USER ID
// ==========================================

function extractUserId(text) {
  const match = text.match(
    /\bUserId\s*:\s*`?(\d{17,20})`?/i
  );

  return match ? match[1] : null;
}

// ==========================================
// EXTRACT LICENSE ANSWER
// ==========================================

function extractLicenses(text) {
  const match = text.match(
    /(?:^|\n)\s*(?:#{1,6}\s*)?\*\*5\.\*\*\s*Licen[țt]e\s+de[țt]inute\s*:\s*([\s\S]*?)(?=\n\s*(?:#{1,6}\s*)?\*\*6\.|\n\s*\*\*Submission stats\*\*|$)/i
  );

  if (!match) {
    return null;
  }

  return match[1]
    .replace(/&#x20;/gi, " ")
    .replace(/&nbsp;/gi, " ")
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
// PROCESS APPY APPLICATION
// ==========================================

async function processApplication(message, eventName) {
  if (message.channelId !== CHANNEL_ID) return;
  if (!message.guild) return;

  const text = getMessageText(message);

  // Diagnostic information
  console.log("\n========== APPY DIAGNOSTIC ==========");
  console.log("Event:", eventName);
  console.log("Message ID:", message.id);
  console.log("Author:", message.author?.tag || "Unknown");
  console.log("Webhook:", message.webhookId || "No");
  console.log("Content length:", message.content?.length || 0);
  console.log("Embeds:", message.embeds.length);
  console.log(
    "Accepted:",
    /submission has been accepted successfully/i.test(text)
  );
  console.log("=====================================");

  // Only process accepted applications
  if (!/submission has been accepted successfully/i.test(text)) {
    console.log("[INFO] Not an accepted application.");
    return;
  }

  // Prevent duplicate processing
  if (processedMessages.has(message.id)) {
    console.log("[INFO] Message already processed.");
    return;
  }

  // Extract applicant ID
  const userId = extractUserId(text);

  if (!userId) {
    console.log("[ERROR] UserId not found!");
    return;
  }

  console.log("[INFO] Applicant ID:", userId);

  // Extract question 5
  const answer = extractLicenses(text);

  if (!answer) {
    console.log("[ERROR] Question 5 not found!");
    return;
  }

  console.log("[INFO] License answer:", answer);

  // Detect selected licenses
  const licenses = detectLicenses(answer);

  console.log("[INFO] HS selected:", licenses.hs);
  console.log("[INFO] Heli selected:", licenses.heli);

  if (!licenses.hs && !licenses.heli) {
    console.log("[INFO] No supported license selected.");
    processedMessages.add(message.id);
    return;
  }

  try {
    // Fetch Discord member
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

    // Assign roles
    await member.roles.add(
      rolesToAdd,
      "Appy application accepted - automatic license assignment"
    );

    console.log("[SUCCESS] Roles assigned!");
    console.log("Member:", member.user.tag);
    console.log("User ID:", userId);
    console.log("Roles:", rolesToAdd.join(", "));

    processedMessages.add(message.id);

  } catch (error) {
    console.error("[ERROR] Could not assign roles:");
    console.error(error);
  }
}

// ==========================================
// BOT EVENTS
// ==========================================

client.once("ready", () => {
  console.log("-------------------------------------");
  console.log("Appy License Bot is ONLINE!");
  console.log("Logged in as:", client.user.tag);
  console.log("Watching channel:", CHANNEL_ID);
  console.log("-------------------------------------");
});

// New messages
client.on("messageCreate", async (message) => {
  await processApplication(message, "messageCreate");
});

// Edited messages
client.on("messageUpdate", async (oldMessage, newMessage) => {
  try {
    if (newMessage.partial) {
      newMessage = await newMessage.fetch();
    }

    await processApplication(newMessage, "messageUpdate");

  } catch (error) {
    console.error("[ERROR] Message update failed:", error);
  }
});

// ==========================================
// LOGIN
// ==========================================

client.login(TOKEN).catch((error) => {
  console.error("[ERROR] Discord login failed:", error);
});
