# Тиха квітка — Telegram Mini App

Повноекранна canvas-анімація квітів і серця, складених із текстових символів. Розкладка намальована на портретній дошці 390 × 844 і пропорційно масштабується під екран. Цикл триває 34 секунди; кнопка повтору з’являється після фінального кадру.

## Локальний запуск

Потрібен Node.js 18 або новіший.

```sh
npm install
npm start
```

Відкрийте <http://localhost:3000>. Перевірка сервера: <http://localhost:3000/health>.

## Підключення Telegram

1. Створіть бота через [@BotFather](https://t.me/BotFather) та збережіть токен.
2. Скопіюйте `.env.example` у `.env` і задайте `TELEGRAM_BOT_TOKEN`, `WEB_APP_URL` та за потреби `PORT`.
3. Розгорніть сервер за публічною HTTPS-адресою. Telegram вимагає HTTPS для Web App URL та webhook.
4. Вкажіть повну адресу застосунку в `WEB_APP_URL`, наприклад `https://example.com/`.
5. Зареєструйте webhook, замінивши значення на власні:

```sh
curl -F "url=https://example.com/telegram/webhook" "https://api.telegram.org/bot<TOKEN>/setWebhook"
```

Коли бот отримує `/start`, він надсилає кнопку `web_app`, що відкриває Mini App. Клієнт завантажує офіційний Telegram Web Apps SDK, викликає `ready()` і `expand()` за наявності Telegram середовища; у звичайному браузері ці виклики просто пропускаються.

Не додавайте `.env` із реальним токеном до системи контролю версій.
