# Appy License Bot

A Discord.js bot that watches the configured Appy accepted-applications channel.
When it sees an accepted submission, it extracts the applicant's `UserId` and
the answer to question 5 (`Licente detinute`), then assigns HS and/or Heli roles.

## Important limitations to verify before production

- The bot only works if Appy's accepted-submission message is visible to the bot
  and its text is exposed in `message.content` or embed fields.
- Enable **Message Content Intent** and **Server Members Intent** in the Discord
  Developer Portal.
- Give the bot **View Channel**, **Read Message History**, and **Manage Roles**.
- Move the bot's highest role above the HS and Heli roles.
- This first version processes new messages after the bot starts. It does not
  backfill old Appy submissions.
- Test first in a private/test channel or with a test applicant.

## Local setup

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Put your bot token in `DISCORD_TOKEN`.
5. Run `npm start`.

## Railway

1. Push these project files to a GitHub repository.
2. Create a Railway project and deploy from that GitHub repository.
3. Add the environment variables from `.env.example` in Railway's Variables tab.
4. Deploy and check the logs for `Logged in as ...` and `Watching Appy channel ...`.

- DISCORD_TOKEN=PASTE_YOUR_BOT_TOKEN_HERE
- APPY_CHANNEL_ID=""
- HS_ROLE_ID=""
- HELI_ROLE_ID=""

Never commit `.env` or share your bot token.
