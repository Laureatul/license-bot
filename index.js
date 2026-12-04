require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  Partials,
} = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const TARGET_CHANNEL_ID = process.env.APPY_CHANNEL_ID || "1549472600734965861";

const ROLE_IDS = {
  HS: process.env.HS_ROLE_ID || "1578396182307151983",
  HELI: process.env.HELI_ROLE_ID || "1578396325060411473",
};

if (!TOKEN) {
  console.error("Missing DISCORD_TOKEN environment variable.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message],
});

function getMessageText(message) {
  const parts = [message.content || ""];

  for (const embed of message.embeds || []) {
    parts.push(embed.title || "", embed.description || "");
    for (const field of embed.fields || []) {
      parts.push(field.name || "", field.value || "");
    }
    if (embed.footer?.text) parts.push(embed.footer.text);
  }

  return parts.join("\n");
}

function extractUserId(text) {
  // Example: UserId: `1562477969509847197`
  const match = text.match(/\bUserId\s*:\s*`?(\d{17,20})`?/i);
  return match?.[1] || null;
}

function extractLicenseAnswer(text) {
  // Match the answer after question 5 and stop before question 6 or Submission stats.
  const match = text.match(
    /(?:^|\n)\s*(?:#{1,6}\s*)?\*\*?5\.?\*\*?\s*Licen[țt]e\s+de[țt]inute\s*:\s*([\s\S]*?)(?=\n\s*(?:(?:#{1,6}\s*)?\*\*?6\.?\*\*?)|Submission stats|$)/i
  );

  if (match?.[1]) return match[1].trim();

  // Fallback for embed/plain-text formatting without Markdown heading markers.
  const fallback = text.match(
    /(?:^|\n)\s*5\.\s*Licen[țt]e\s+de[țt]inute\s*:\s*([\s\S]*?)(?=\n\s*6\.|Submission stats|$)/i
  );
  return fallback?.[1]?.trim() || null;
}

function parseLicenses(answer) {
  const normalized = answer
    .replace(/[`*_~]/g, " ")
    .replace(/&nbsp;|&#x20;/gi, " ")
    .trim()
    .toLowerCase();

  return {
    hs: /\bhs\b/i.test(normalized),
    heli: /\bheli\b/i.test(normalized),
  };
}

function isAcceptedSubmission(text) {
  return /submission has been accepted successfully/i.test(text);
}

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log(`Watching Appy channel: ${TARGET_CHANNEL_ID}`);
});

client.on("messageCreate", async (message) => {
  try {
    if (message.channelId !== TARGET_CHANNEL_ID) return;
    if (!message.guild) return;

    const text = getMessageText(message);

    if (!isAcceptedSubmission(text)) return;

    const userId = extractUserId(text);
    const answer = extractLicenseAnswer(text);

    if (!userId) {
      console.warn(`Accepted Appy message ${message.id}: UserId not found.`);
      return;
    }

    if (!answer) {
      console.warn(`Accepted Appy message ${message.id}: question 5 answer not found.`);
      return;
    }

    const licenses = parseLicenses(answer);
    if (!licenses.hs && !licenses.heli) {
      console.log(`No HS/Heli license selected for applicant ${userId}.`);
      return;
    }

    const member = await message.guild.members.fetch(userId);

    const rolesToAdd = [];
    if (licenses.hs && !member.roles.cache.has(ROLE_IDS.HS)) {
      rolesToAdd.push(ROLE_IDS.HS);
    }
    if (licenses.heli && !member.roles.cache.has(ROLE_IDS.HELI)) {
      rolesToAdd.push(ROLE_IDS.HELI);
    }

    if (rolesToAdd.length === 0) {
      console.log(`Applicant ${userId} already has the required license role(s).`);
      return;
    }

    await member.roles.add(rolesToAdd, "Appy application accepted; license answer matched.");
    console.log(
      `Added ${rolesToAdd.join(", ")} to ${member.user.tag} (${userId}).`
    );
  } catch (error) {
    console.error("Could not process Appy submission:", error);
  }
});

async function diagnoseAppyMessage(message, eventName) {
  if (message.channelId !== TARGET_CHANNEL_ID) return;

  const text = getMessageText(message);

  console.log("\n===== APPY DIAGNOSTIC =====");
  console.log("Event:", eventName);
  console.log("Author:", message.author?.tag);
  console.log("Webhook:", message.webhookId || "No");
  console.log("Content length:", message.content?.length || 0);
  console.log("Embeds:", message.embeds.length);
  console.log("Accepted:", /submission has been accepted successfully/i.test(text));
  console.log("UserId found:", /\bUserId\s*:\s*`?\d{17,20}/i.test(text));
  console.log("License question found:", /Licen[țt]e\s+de[țt]inute/i.test(text));
  console.log("===========================\n");
}

client.on("messageCreate", message => {
  diagnoseAppyMessage(message, "messageCreate");
});

client.on("messageUpdate", (oldMessage, newMessage) => {
  diagnoseAppyMessage(newMessage, "messageUpdate");
});

client.login(TOKEN);
