# AyosGram

**Free Taglish-friendly grammar checker. Fixes spelling, punctuation, capitalization, and grammar while keeping your Taglish, tone, and emojis.**

![Platform](https://img.shields.io/badge/platform-Web%20%2B%20Android-green)
![License](https://img.shields.io/badge/license-MIT-yellow)
![Deploy](https://img.shields.io/badge/deploy-Vercel-black)

Live: **https://ayosgram.islive.here/** · https://ayosgram.vercel.app/

## Features

- Tagalog, Taglish, English, Spanish, and 30+ languages
- Never translates your Tagalog into English; your style stays yours
- **Multiple APIs**: add different API URL + API key + model entries in the admin panel
- **Automatic switching**: if one model/API errors or dies, AyosGram automatically tries the next API and alternate models until one works
- Hidden admin panel with API status (Working / Dead), Test all, Edit, visitor and usage counts
- History, Changelog, dark/light/auto appearance, device/IP/location info
- No sign-up for users, no API key needed by visitors
- Android APK included in Releases (offline rules, or bring your own API)

## Setup (Vercel)

1. Fork or clone this repo and import it into [Vercel](https://vercel.com/new).
2. Add a free [Upstash Redis](https://upstash.com/) database (Vercel Marketplace) so admin APIs, settings, and counts persist. The `KV_REST_API_URL` and `KV_REST_API_TOKEN` env vars are picked up automatically.
3. Set environment variables (see `.env.example`):

```bash
ADMIN_USER=admin
ADMIN_PASS_HASH=<scrypt salt:hash of your admin password>
ADMIN_SECRET_HASH=<sha256 of your secret admin key>
SESSION_SECRET=<any long random string>
```

4. Deploy. Open `/admin?k=<your-secret-key>`, sign in, and add your API entries (URL + key + model). Any OpenAI-compatible provider works, for example NVIDIA NIM, Gemini, Groq, or OpenRouter.
5. Done. Visitors just paste a message and tap Fix Grammar.

> Security: never commit real API keys, admin hashes, or secrets. This repo ships with empty defaults on purpose; everything sensitive comes from environment variables and the admin panel.

## Caption (ready to post)

```text
📝 𝗙𝗥𝗘𝗘 𝗚𝗥𝗔𝗠𝗠𝗔𝗥 𝗖𝗛𝗘𝗖𝗞𝗘𝗥

Hello everyone! Just sharing AyosGram, a free grammar checker made for the Taglish we use in everyday chats.

✅ Fixes spelling, punctuation, capitalization and grammar
✅ Keeps your Taglish, tone and emojis as they are
✅ Supports English, Tagalog/Taglish, Spanish and 30+ more languages
✅ Free, no sign-up, nothing to download

👉 Try it here: https://ayosgram.islive.here/

Thank you, and I hope it helps! 🙏
#AyosGram #GrammarChecker #Taglish #Free
```

## License

MIT — see [LICENSE](LICENSE). Made by **J4K Zero**.
