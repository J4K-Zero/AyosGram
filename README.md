<div align="center">

<img src="assets/banner.svg" alt="AyosGram, Write it right. Free grammar, spelling and punctuation checker for Taglish and every language." width="100%">

# AyosGram

<img src="assets/caption.svg" alt="Ayos ang grammar mo in one tap. Free for Taglish and every language. No sign-up, no API key." width="720">

**Free grammar, spelling, and punctuation checker for all languages.**

[![Live](https://img.shields.io/badge/live-ayosgram.islive.here-1877F2?style=for-the-badge)](https://ayosgram.islive.here/)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow?style=for-the-badge)](LICENSE)
[![Deploy with Vercel](https://img.shields.io/badge/deploy-Vercel-black?style=for-the-badge)](https://vercel.com/new)
[![Languages](https://img.shields.io/badge/languages-all-brightgreen?style=for-the-badge)](#features)

[Live Website](https://ayosgram.islive.here/) · [Report a Bug](https://github.com/J4K-Zero/AyosGram/issues) · [Request a Feature](https://github.com/J4K-Zero/AyosGram/issues)

</div>

---

## Table of Contents

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

## About

AyosGram corrects grammar, spelling, punctuation, and capitalization while preserving the writer's meaning, tone, and personality. It is built for Taglish, the natural mix of Tagalog and English used in everyday Filipino conversation, and it supports every language and script. Messages are never translated; they are corrected in their own language.

Visitors need no account and no API key. The site owner configures AI providers once in a hidden admin panel, and AyosGram automatically switches between APIs and models whenever one fails.

## Features

| Feature | Description |
|---|---|
| All languages | Tagalog, Taglish, English, Spanish, and every other language and script |
| Taglish-friendly | Mixed language, emojis, and expressions are preserved, never translated |
| Multiple APIs | Add different API URL, API key, and model entries in the admin panel |
| Automatic switching | If a model or API errors or dies, the next API and alternate models are tried automatically |
| Admin panel | Hidden, with API status, test-all, edit, visitor tracking, and usage counts |
| Rich tools | Speak, Share, Download, Undo, History with favorites and export |
| Modern UI | Pixel-art-styled interface, dark/light/auto appearance, mobile-first |
| Private by design | API keys stay server-side, masked in admin, never shown to visitors |

## Tech Stack

- **Frontend:** Vanilla HTML, CSS, and JavaScript
- **Backend:** Vercel Serverless Functions (Node.js)
- **Storage:** Upstash Redis (free tier) for APIs, settings, and counts
- **AI:** Any OpenAI-compatible provider (NVIDIA NIM, Gemini, Groq, OpenRouter, and more)

## Getting Started

### Prerequisites

- A [Vercel](https://vercel.com/) account
- A free [Upstash Redis](https://upstash.com/) database
- At least one AI provider API key

### Installation

1. Fork this repository, then import it into [Vercel](https://vercel.com/new).
2. Connect Upstash Redis from the Vercel Marketplace so admin data persists.
3. Set the environment variables from [`.env.example`](.env.example):

```bash
ADMIN_USER=admin
ADMIN_PASS_HASH=<scrypt salt:hash of your admin password>
ADMIN_SECRET_HASH=<sha256 of your secret admin key>
SESSION_SECRET=<any long random string>
```

4. Deploy, then open `/admin?k=<your-secret-key>` and sign in.
5. In **API Keys**, add your providers (URL, key, and model). Add several; AyosGram switches automatically if one fails.

> **Security:** Never commit real API keys, admin hashes, or secrets. This repository ships with empty defaults on purpose. All sensitive values come from environment variables and the admin panel.

## Project Structure

```text
AyosGram/
├── api/          # Serverless functions (fix, admin, config, info, csrf)
├── lib/          # Grammar engine, auth, storage
├── public/       # Website UI, styles, logo
├── assets/       # README banner
├── vercel.json   # Routing and security headers
└── package.json
```

## Roadmap

- [x] All languages and scripts
- [x] Multiple APIs with automatic switching
- [x] Hidden admin panel with API health status
- [x] Speak, Share, Download, Undo, History favorites
- [ ] Browser extension
- [ ] Public API for developers

## FAQ

**Is AyosGram free?**
Yes. Visitors need no account and no API key.

**Does it translate my message?**
No. It corrects your message in its own language and preserves Taglish, tone, and emojis.

**Which AI providers work?**
Any OpenAI-compatible provider. Add several in the admin panel and AyosGram switches automatically if one fails.

**Where are API keys stored?**
Server-side only, masked in the admin panel, never exposed to visitors.

## Contributing

Contributions are welcome. Open an issue to discuss a change, or submit a pull request with a clear description of what was fixed or added.

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for details.

## Author

**J4K Zero** · [GitHub](https://github.com/J4K-Zero) · [AyosGram](https://ayosgram.islive.here/)
