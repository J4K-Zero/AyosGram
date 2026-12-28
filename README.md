# AyosGram Lite

**Free Taglish-friendly grammar checker for Android. 100% offline rules, or bring your own AI API for full accuracy.**

![Platform](https://img.shields.io/badge/platform-Android%204.4%2B-green)
![Size](https://img.shields.io/badge/size-~85KB-blue)
![License](https://img.shields.io/badge/license-MIT-yellow)
![Offline](https://img.shields.io/badge/offline-yes-brightgreen)

AyosGram Lite fixes spelling, punctuation, capitalization, and grammar while keeping your Taglish, tone, and emojis exactly as they are. It never translates your Tagalog into English.

Try the full web version: **https://ayosgram.islive.here/**

## Features

- **100% offline mode** — built-in grammar rules, no internet, no load, no sign-up
- **Bring your own API** — add any OpenAI-compatible API URL + API key + model for AI-level accuracy
- **Taglish-friendly** — "miss ko na sya" becomes "Miss ko na siya.", your style stays yours
- **Tiny** — about 85KB APK, works on Android 4.4 and up, 32-bit and 64-bit
- **Private** — your API key is stored only on your phone, never sent anywhere except your chosen API
- Clean Discord-gray interface, Copy and Clear built in

## How to use

1. Install the APK (allow "Install anyway" if Android asks).
2. Paste your message and tap **Fix Grammar**.
3. Tap **Copy fixed text** and paste it anywhere.

### Optional: AI mode (more accurate)

Enter your own API details at the top of the app, then tap **Save API**:

| Field | Example (NVIDIA NIM, free) |
|---|---|
| API URL | `https://integrate.api.nvidia.com/v1/chat/completions` |
| API Key | your `nvapi-...` key from https://build.nvidia.com/settings/api-keys |
| Model | `qwen/qwen4-35b-a3b` |

Any OpenAI-compatible provider works (Gemini, Groq, OpenRouter, Z.AI, and more). If no API is set, the app automatically uses its offline rules.

## Build from source

Requirements: JDK 17 and Android SDK build-tools 34 + platform android-34.

```bash
export JAVA_HOME=/path/to/jdk-17
export PATH=$JAVA_HOME/bin:$PATH
BT=$ANDROID_HOME/build-tools/34.0.0
AJ=$ANDROID_HOME/platforms/android-34/android.jar

mkdir -p build/classes build/gen
$BT/aapt2 compile --dir app/src/main/res -o build/res.zip
$BT/aapt2 link -o build/unsigned.apk -I $AJ \
  --manifest app/src/main/AndroidManifest.xml --java build/gen build/res.zip
javac -encoding UTF-8 -cp $AJ -d build/classes \
  $(find app/src/main/java build/gen -name '*.java')
$BT/d8 --lib $AJ --output build build/classes/com/j4kzero/ayosgramlite/*.class
cd build && zip -q unsigned.apk classes.dex && cd ..
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
$BT/apksigner sign --ks your-key.keystore --out AyosGram-Lite.apk build/aligned.apk
```

No Gradle needed. The whole app is three Java files.

## Project structure

```
app/src/main/
├── AndroidManifest.xml
├── java/com/j4kzero/ayosgramlite/
│   ├── MainActivity.java   # UI
│   ├── Grammar.java        # offline grammar rules
│   └── Api.java            # OpenAI-compatible API client
└── res/drawable/ic_launcher.png
```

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
