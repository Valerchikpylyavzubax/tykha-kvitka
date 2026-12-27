import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT || 3000);
const botToken = process.env.TELEGRAM_BOT_TOKEN;
const webAppUrl = process.env.WEB_APP_URL;
const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
const root = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(root, "public")));
app.use(express.static(root));

async function configureBotMenu() {
  if (!botToken || !webAppUrl) return;
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setChatMenuButton`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        menu_button: {
          type: "web_app",
          text: "Відкрити",
          web_app: { url: webAppUrl },
        },
      }),
    });
    if (!response.ok) console.error("Telegram setChatMenuButton failed:", await response.text());
  } catch (error) {
    console.error("Could not configure Telegram menu button:", error);
  }
}

configureBotMenu();

app.post("/telegram/webhook", async (req, res) => {
  if (webhookSecret && req.get("x-telegram-bot-api-secret-token") !== webhookSecret) {
    return res.sendStatus(403);
  }
  const message = req.body?.message;
  const command = message?.text?.trim().split(/\s/, 1)[0] || "";
  if (!/^\/start(?:@[\w_]+)?$/i.test(command)) return res.sendStatus(200);
  if (!botToken || !webAppUrl) {
    console.warn("Received /start, but TELEGRAM_BOT_TOKEN or WEB_APP_URL is missing.");
    return res.sendStatus(200);
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: message.chat.id,
        text: "Для тебе\nhttps://t.me/GiftKvitochkaApp_bot?startapp=gift",
        reply_markup: { inline_keyboard: [[{
          text: "Відкрити",
          web_app: { url: webAppUrl },
        }]] },
      }),
    });
    if (!response.ok) console.error("Telegram sendMessage failed:", await response.text());
  } catch (error) {
    console.error("Could not reply to Telegram update:", error);
  }
  return res.sendStatus(200);
});

app.get("/health", (_req, res) => res.json({ ok: true }));
app.listen(port, "0.0.0.0", () => console.log(`Mini App server listening on port ${port}`));
