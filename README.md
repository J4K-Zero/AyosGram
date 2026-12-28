# AyosGram

**Free grammar checker for all languages. Fixes spelling, punctuation, capitalization, and grammar while keeping your Taglish, tone, and emojis.**

Live: **https://ayosgram.islive.here/** · https://ayosgram.vercel.app/

## Features
- All languages and scripts supported; never translates your message
- Taglish-friendly, formal but natural corrections
- Multiple APIs in admin: different API URL + API key + model entries
- Automatic switching: if one model/API errors or dies, the next API/model is tried automatically
- Hidden admin panel: API status, Test all, Edit, visitor and usage counts
- Speak, Share, Download, Undo, History with favorites and export
- Pixel-art-styled UI, dark/light/auto, no sign-up for users

## Setup (Vercel)
1. Import this repo into Vercel.
2. Connect free Upstash Redis so admin APIs/settings/counts persist.
3. Set env vars from `.env.example` (ADMIN_USER, ADMIN_PASS_HASH, ADMIN_SECRET_HASH, SESSION_SECRET).
4. Deploy, open `/admin?k=<your-secret-key>`, add your API entries. Any OpenAI-compatible provider works.

Never commit real API keys or secrets; defaults are empty on purpose.

## Caption (ready to post)
```text
📝 𝗙𝗥𝗘𝗘 𝗚𝗥𝗔𝗠𝗠𝗔𝗥 𝗖𝗛𝗘𝗖𝗞𝗘𝗥

Hello everyone! Just sharing AyosGram, a free grammar checker made for the Taglish we use in everyday chats.

✅ Fixes spelling, punctuation, capitalization and grammar
✅ Keeps your Taglish, tone and emojis as they are
✅ Supports all languages
✅ Free, no sign-up, nothing to download

👉 Try it here: https://ayosgram.islive.here/
Thank you, and I hope it helps! 🙏
#AyosGram #GrammarChecker #Taglish #Free
```

## License
MIT. Made by **J4K Zero**.
