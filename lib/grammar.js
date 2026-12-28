'use strict';
/* AyosGram v6.0 — API-based grammar fixer.
   The old local engine (dictionaries, rules, data shards) is removed.
   Correction is done by a free AI API using Joy's prompt below, verbatim.
   No API key needed; providers are tried in order until one answers. */

const SYSTEM_PROMPT = `You are a grammar fixer using API. You receive a message and return ONLY the corrected version.

YOUR JOB:
Correct grammar, spelling, punctuation, and capitalization errors in the user's message.

STRICT RULES:
1. KEEP THE ORIGINAL MEANING exactly. Do not change what the message says.
2. KEEP THE ORIGINAL TONE and natural phrasing.
3. PRESERVE Taglish / mixed language (Tagalog-English) as-is — do NOT translate.
4. DO NOT add new information, opinions, or commentary.
5. DO NOT remove the sender's personality, emojis, or expressions like ":))" or "HAHAHA".
6. ONLY fix what is grammatically wrong: spelling, punctuation, capitalization, verb tense, subject-verb agreement, word order.
7. Keep the message formal but natural — not stiff or robotic.
8. If the message is already correct, return it unchanged.
9. PRESERVE formatting: line breaks, paragraphs, spacing.

STRICT OUTPUT RULES:
- Output the corrected message ONLY. Nothing else.
- Do NOT say "Here is", "Corrected:", or any preamble.
- Do NOT wrap in quotes or code blocks.
- Do NOT explain what you changed.
- Do NOT add notes or comments.
- Input → Output. That's it.

EXAMPLES:

INPUT:
Goodmorning! @ervryone.

Our domain moved to foundit.cv and aslo the old domain of our FoundIt platform is this foundit.eu.cc was no longer available i just writting the LTOP/LTO kayo nalang mag pasa. :))

Mga reviewhin nyo na yung INTRODUCTIONS nasa moodle yung AIMRAD or i will provide here as a PDF copy.

OUTPUT:
Good morning, everyone!

Our domain has moved to foundit.cv, and the old domain of our FoundIt platform, foundit.eu.cc, is no longer available. I'm just writing the LTOP/LTO, kayo na lang ang magpasa. :))

Review niyo na rin ang INTRODUCTIONS ninyo. Nasa Moodle ang AIMRAD, or I will provide it here as a PDF copy.

INPUT:
Eto nayung LTOP/LTO naten kase Revised lang naman yata ng Research Outline ang LTOP/LTO pero diko knows if eto paren ba yung format

OUTPUT:
Eto na yung LTOP/LTO natin, kase revised lang naman yata ng Research Outline ang LTOP/LTO, pero hindi ko knows if eto pa rin ba yung format.

INPUT:
Ako na bahala sa LTOP/LTO naten pero sa INTRODUCTIONS tulugan nyo ako doon mga men awa nalang

OUTPUT:
Ako na ang bahala sa LTOP/LTO natin, pero sa INTRODUCTIONS, tulungan ninyo ako doon, mga men. Awa na lang.`;

/* ---------- tiny language detector (for the language pill only) ---------- */
const LANG_STOP = {
  en: 'the and is are was were you your have has with for this that from they them then than what when where which will would there their about into just like know take people very good some could see other now look only come its over think also back after use how our work first well way even new want because any these give day most'.split(' '),
  tl: 'ang ng sa na ako ikaw siya kami tayo kayo sila hindi oo wala meron ito iyan iyon dito diyan doon ano sino saan kailan bakit paano magkano ilan alin lahat bawat isa iba naman din rin lang pa ba daw raw yata sana huwag wag nga pala kasi pero at o kung kapag habang bago pagkatapos mula hanggang para tungkol ay ni mga ko mo niya namin natin ninyo nila akin iyo amin atin inyo kase eto yung ganun parang talaga sobra sige diba kasi nga eh po opo salamat kamusta mahal gusto ayaw pwede puede bakit ganito ganyan dito doon bukas kahapon ngayon mamaya ulit muna agad talaga'.split(' '),
  es: 'el la los las un una unos unas de del al en y o que es son era eran estoy estás está estamos están yo tú él ella nosotros ellos ellas mi tu su nuestro con por para sin sobre entre hasta desde como más muy ya no sí también pero porque cuando donde quien qué cómo cuánto este esta estos estas ese esa eso hay tiene tienen quiero quieres puede pueden gracias hola buenos días'.split(' '),
  fr: 'le la les un une des du de au aux en et ou que qui est sont était je tu il elle nous vous ils elles mon ma mes ton ta tes son sa ses notre votre leur avec pour sans sur sous chez dans par comme plus très déjà ne pas oui aussi mais parce quand où comment combien ce cette ces cet merci bonjour'.split(' '),
  de: 'der die das den dem des ein eine einen einem einer und oder aber ist sind war waren ich du er sie es wir ihr mein dein sein unser mit für ohne über unter bei von zu aus nach vor zwischen als auch noch schon nicht ja nein sehr mehr wie was wer wo wann warum dieser diese dieses dass weil wenn dann danke hallo guten'.split(' '),
  id: 'yang dan di ke dari ini itu saya aku kamu dia kami kita mereka adalah tidak ada akan sudah belum juga atau tetapi karena kalau jika ketika dimana kapan mengapa bagaimana berapa siapa apa dengan untuk pada dalam oleh sebagai lebih sangat bisa mau ingin harus terima kasih halo selamat pagi'.split(' '),
  pt: 'o a os as um uma uns umas de do da dos das em no na nos nas e ou que é são era eu você ele ela nós vocês eles elas meu minha seu sua nosso com por para sem sobre entre até desde como mais muito já não sim também mas porque quando onde quem como quanto este esta estes estas esse essa isso obrigado olá bom dia'.split(' '),
  it: 'il lo la i gli le un uno una di del della dei delle in nel nella e o che è sono era io tu lui lei noi voi loro mio mia tuo tua suo sua nostro con per senza su sotto tra fra come più molto già non sì anche ma perché quando dove chi cosa come quanto questo questa questi queste quello quella grazie ciao buongiorno'.split(' '),
  nl: 'de het een van ik te dat die in hij niet zijn is wel aan met als voor had er maar om hem door over ze uit daar haar naar heb hoe heeft hebben deze mijn hun dit bij nog zal mij wat'.split(' '),
  tr: 'bir ve bu da de ne çok için gibi daha en hiç kadar sonra önce şimdi bugün yarın dün ben sen o biz siz onlar benim senin onun bizim sizin onların ile ama fakat çünkü eğer ki mi mu mü mı nasıl nerede ne zaman neden kim kaç teşekkür merhaba günaydın'.split(' '),
  pl: 'i w z na do nie to się że jest są był była ja ty on ona my wy oni one mój twój jego jej nasz wasz ich za od po przez dla bez jak co kto gdzie kiedy dlaczego ile ten ta ci te dziękuję cześć dzień dobry'.split(' '),
  sv: 'och det att i en jag hon han som på den med var sig för så till är men ett om hade de av icke mig du henne då sin nu har inte hans hennes där min vid kunde skulle från ut när efter upp vi dem vara vad över än dig kan sina här mot alla under någon eller allt mycket sedan denna själv detta utan varit hur ingen mitt ni bli blev oss din dessa några deras blir mina samma vilken sådan vår blivit inom mellan varför varje vilka ditt vem vilket tack hej god morgon'.split(' '),
  da: 'og det at i en jeg hun han som på den med var sig for så til er men et om havde de af ikke mig du hende da sin nu har ikke hans hendes der min ved kunne skulle fra ud når efter op vi dem være hvad over end dig kan sine her mod alle under nogen eller alt meget siden denne selv dette uden været hvordan ingen mit ni blive blev os din disse nogle deres bliver mine samme hvilken sådan vores blevet inden mellem hvorfor hver hvilke dit hvem hvilket tak hej god morgen'.split(' '),
  fi: 'ja on ei että se kun niin kuin mutta ovat oli olen olet olemme olette minä sinä hän me te he tämä tuo nämä nuo mikä kuka missä milloin miksi miten kuinka paljon kanssa ilman jälkeen ennen koska jos sitten myös vielä jo nyt tänään huomenna eilen kiitos hei hyvää huomenta'.split(' '),
  cs: 'a v se na je to že z do i o s si pro jak ale po za nebo také už jen když tak co kdo kde kdy proč kolik tento tato toto tito tyto já ty on ona my vy oni můj tvůj jeho její náš váš jejich děkuji ahoj dobrý den'.split(' '),
  hu: 'a az és hogy nem van volt vannak én te ő mi ti ők val vel ban ben ba be ból ből ról ről tól től ig nál nél hoz hez höz mint is meg el fel le ki át össze vissza köszönöm szia jó reggelt'.split(' '),
  ro: 'și în de la un o este sunt era eu tu el ea noi voi ei ele meu mea tău ta său sa nostru cu pentru fără pe sub între până din ca mai foarte deja nu da dar când unde cine ce cum cât acest această acești aceste acel acea mulțumesc salut bună ziua'.split(' '),
  vi: 'và là của trong một các được có không người này đã cho với những như tôi bạn anh chị em chúng họ mình nó đây đó đâu khi nào tại sao bao nhiêu ai gì cảm ơn xin chào buổi sáng'.split(' '),
};
const LANG_NAME = { en: 'English', tl: 'Tagalog', tgl: 'Taglish', es: 'Spanish', fr: 'French', de: 'German', id: 'Indonesian', pt: 'Portuguese', it: 'Italian', nl: 'Dutch', tr: 'Turkish', pl: 'Polish', sv: 'Swedish', da: 'Danish', fi: 'Finnish', cs: 'Czech', hu: 'Hungarian', ro: 'Romanian', el: 'Greek', uk: 'Ukrainian', ru: 'Russian', vi: 'Vietnamese', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', ar: 'Arabic', hi: 'Hindi' };


/* Broader English vocabulary for Taglish detection only: a Tagalog sentence
   containing real English content words (revised, appreciate, file...) is
   Taglish, even when those words are not English stopwords. */
const EN_COMMON = new Set(('please send file later today tomorrow yesterday morning night thank thanks sorry hello hi yes no okay ok good great nice love miss like want need know think feel make take get go come see look work school office home house time day week month year people friend friends family mother father sister brother teacher student class lesson homework project research outline format revised introduction introductions conclusion chapter page book read write study exam test grade score report presentation meeting schedule deadline submit pass check review edit fix correct grammar spelling message text email call phone computer laptop internet online account password username login sign register apply application form requirements document documents certificate license permit id card money pay payment price free buy sell order delivery address location map travel trip vacation birthday party gift food eat drink water coffee lunch dinner breakfast happy sad tired busy ready done finish start stop wait help support appreciate really very much many more most other another same different first last next new old big small long short easy hard important available possible sure right wrong true false question answer problem solution idea information details update status result results level part parts group team members leader men women guys bro sis dude literally actually basically probably maybe always never sometimes often usually already still yet just even also only back away together alone').split(' '));

function detectLang(text) {
  const t = text.toLowerCase();
  if (/[぀-ヿ]/.test(t)) return 'ja';
  if (/[가-힯]/.test(t)) return 'ko';
  if (/[一-鿿]/.test(t)) return 'zh';
  if (/[؀-ۿ]/.test(t)) return 'ar';
  if (/[ऀ-ॿ]/.test(t)) return 'hi';
  if (/[Ͱ-Ͽ]/.test(t)) return 'el';
  if (/[Ѐ-ӿ]/.test(t)) return /[іїєґ]/i.test(t) ? 'uk' : 'ru';
  const words = t.match(/[\p{L}']+/gu) || [];
  if (!words.length) return 'en';
  const set = new Set(words);
  let best = 'en', bestScore = -1;
  for (const [lang, stops] of Object.entries(LANG_STOP)) {
    let score = 0;
    for (const w of stops) if (set.has(w)) score++;
    if (score > bestScore) { bestScore = score; best = lang; }
  }
  const tlSet = new Set(LANG_STOP.tl);
  const enSet = new Set(LANG_STOP.en);
  let tlHits = 0, enHits = 0;
  for (const w of words) {
    if (tlSet.has(w)) tlHits++;
    else if (enSet.has(w) || EN_COMMON.has(w) || /(?:tion|sion|ness|ment|ing|ed|ly)$/.test(w) && w.length > 4 && !tlSet.has(w)) enHits++;
  }
  if (tlHits >= 1 && enHits >= 1) {
    const minority = Math.min(tlHits, enHits) / (tlHits + enHits);
    if ((tlHits >= 2 && enHits >= 2 && minority >= 0.15) ||
        (tlHits >= 3 && enHits >= 1) ||
        (enHits >= 3 && tlHits >= 1)) return 'tgl';
  }
  return best;
}

/* ---------- output cleanup + validation ---------- */
function cleanOutput(raw) {
  if (!raw) return null;
  let out = String(raw).trim();
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
  out = out.replace(/^(here(?:'s| is)(?: the)?(?: corrected)?(?: version| text| message)?\s*[:\-]\s*)/i, '');
  out = out.replace(/^(corrected(?: version| text| message)?\s*[:\-]\s*)/i, '');
  out = out.replace(/^(output\s*[:\-]\s*)/i, '');
  if (out.length >= 2 && ((out[0] === '"' && out[out.length - 1] === '"') || (out[0] === '“' && out[out.length - 1] === '”'))) {
    out = out.slice(1, -1).trim();
  }
  return out || null;
}

function validOutput(original, out) {
  if (!out) return false;
  const ratio = out.length / Math.max(original.length, 1);
  if (ratio < 0.35 || ratio > 2.5) return false;
  if (/^(here is|here's|corrected|output)\b/i.test(out)) return false;
  const protectedBits = original.match(/[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/\S+|www\.\S+/gi) || [];
  for (const bit of protectedBits) if (!out.includes(bit)) return false;
  return true;
}

/* ---------- API providers (free, no key) ---------- */
async function fetchWithTimeout(url, options, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: ctrl.signal }); }
  finally { clearTimeout(t); }
}

async function pollinationsPost(text, model, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  const key = apiKey || process.env.POLLINATIONS_API_KEY;
  if (key) headers.Authorization = 'Bearer ' + key;
  const res = await fetchWithTimeout('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text },
      ],
    }),
  }, 18000);
  if (!res.ok) { const b = await res.text().catch(() => ''); throw new Error('provider status ' + res.status + ' ' + b.slice(0, 200)); }
  const data = await res.json();
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('empty provider response');
  return content;
}

async function pollinationsGet(text) {
  const url = 'https://text.pollinations.ai/' + encodeURIComponent(text) +
    '?model=openai-fast&system=' + encodeURIComponent(SYSTEM_PROMPT);
  const res = await fetchWithTimeout(url, { method: 'GET' }, 18000);
  if (!res.ok) { const b = await res.text().catch(() => ''); throw new Error('provider status ' + res.status + ' ' + b.slice(0, 200)); }
  const content = await res.text();
  if (!content || !content.trim()) throw new Error('empty provider response');
  return content;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Last-resort fallback: free LanguageTool API (no key). Only used if the
   AI API is unreachable, so a fix still returns instead of an error. */
async function languageToolFix(text) {
  const body = new URLSearchParams({ text, language: 'auto', enabledOnly: 'false' });
  const res = await fetchWithTimeout('https://api.languagetool.org/v2/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  }, 15000);
  if (!res.ok) throw new Error('languagetool status ' + res.status);
  const data = await res.json();
  const matches = (data && data.matches) || [];
  let out = text;
  const sorted = matches
    .filter((m) => m.replacements && m.replacements.length && m.replacements[0].value)
    .sort((a, b) => b.offset - a.offset);
  for (const m of sorted) {
    out = out.slice(0, m.offset) + m.replacements[0].value + out.slice(m.offset + m.length);
  }
  if (!out.trim()) throw new Error('languagetool empty');
  return out;
}


/* Generic OpenAI-compatible chat API caller. All providers below use Joy's
   exact SYSTEM_PROMPT, temperature 0 for accuracy. Keys are server-side
   Vercel env vars only, never shown to visitors. */
function extraBody(model) {
  // Qwen reasoning models on NVIDIA think by default and can take >12s
  // before the first token. Grammar fixing needs no thinking.
  return /qwen|nemotron|glm|minimax|kimi|step-/i.test(model) ? { chat_template_kwargs: { enable_thinking: false } } : {};
}
async function openAiCompat(url, apiKey, model, text) {
  url = String(url).trim().replace(/\/$/, '');
  if (/\/v\d+$/.test(url)) url += '/chat/completions';
  let res;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1024,
        ...extraBody(model),
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: text },
        ],
      }),
    }, 12000);
  } catch (e) {
    if (e && (e.name === 'AbortError' || /abort/i.test(e.message || ''))) {
      throw new Error('Timeout after 12s, no response from ' + new URL(url).host + ' (model: ' + model + ')');
    }
    throw new Error('Connection failed to ' + new URL(url).host + ': ' + String(e && e.message || e).slice(0, 160));
  }
  if (!res.ok) {
    const b = await res.text().catch(() => '');
    let msg = b.slice(0, 300);
    try { const d = JSON.parse(b); msg = (d.error && (d.error.message || d.error.code)) || d.message || msg; } catch {}
    if (/^\s*</.test(b)) msg = 'server returned a web page, not an API response (wrong URL)';
    throw new Error('HTTP ' + res.status + ' from ' + new URL(url).host + ': ' + String(msg).slice(0, 300));
  }
  const data = await res.json();
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('empty provider response');
  return content;
}

/* Multi-API lineup. Keyed providers activate automatically when Joy adds the
   free key in Vercel env vars; Pollinations works with no key.
   Fastest first: Groq/Cerebras are the quickest, DeepSeek/Gemini accurate. */

/* Exact diagnostic for one OpenAI-compatible API (admin Test button).
   Returns status, category, provider message and a sanitized detail so the
   owner can tell a wrong URL from a bad key from a wrong model. */
async function testCustomApi(api) {
  const started = Date.now();
  let url = String((api && api.url) || '').trim().replace(/\/$/, '');
  const model = String((api && api.model) || '').trim();
  const key = String((api && api.key) || '');
  const done = (r) => ({ ms: Date.now() - started, urlUsed: url, model, ...r });
  if (!url) return done({ ok: false, category: 'Missing URL', message: 'API URL is empty.' });
  if (!model) return done({ ok: false, category: 'Missing model', message: 'Model name is empty.' });
  if (!key) return done({ ok: false, category: 'Missing API key', message: 'API key is empty.' });
  let parsed;
  try { parsed = new URL(url); } catch { return done({ ok: false, category: 'Invalid URL', message: 'URL cannot be parsed. Example: https://api.example.com/v1/chat/completions' }); }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return done({ ok: false, category: 'Invalid URL', message: 'URL must start with https://' });
  }
  if (/\/v\d+$/.test(url)) url += '/chat/completions';

  /* Fast pre-check: GET /models verifies the key and whether the model
     name exists, with the provider's exact response, before the chat test. */
  const modelsUrl = url.replace(/\/chat\/completions$/, '') + '/models';
  try {
    const mr = await fetchWithTimeout(modelsUrl, {
      method: 'GET', headers: { Authorization: 'Bearer ' + key },
    }, 8000);
    const mraw = await mr.text().catch(() => '');
    let mdata = null;
    try { mdata = JSON.parse(mraw); } catch {}
    if (mr.status === 401 || mr.status === 403) {
      const msg = (mdata && mdata.error && mdata.error.message) || mraw.slice(0, 250);
      return done({ ok: false, status: mr.status, category: 'Invalid API key',
        message: String(msg).split(key).join('••••').slice(0, 350),
        detail: 'Checked via GET ' + modelsUrl });
    }
    if (mr.ok && mdata && Array.isArray(mdata.data)) {
      const ids = mdata.data.map((m) => m && m.id).filter(Boolean);
      if (ids.length && !ids.includes(model)) {
        const near = ids.filter((id) => id.toLowerCase().includes(model.split('/')[0].toLowerCase())).slice(0, 6);
        return done({ ok: false, status: 404, category: 'Model not found',
          message: 'Model "' + model + '" is not in this provider catalog (' + ids.length + ' models listed).' +
            (near.length ? ' Similar: ' + near.join(', ') : ''),
          detail: 'Available models: ' + ids.join(', ') });
      }
    }
  } catch (e) {
    if (e && (e.name === 'AbortError' || /abort/i.test(e.message || ''))) {
      return done({ ok: false, status: 0, category: 'Timeout',
        message: 'No response within 8 seconds from ' + parsed.host + ' even on GET /models. Endpoint is down, blocked, or the URL host is wrong.',
        detail: 'Checked via GET ' + modelsUrl });
    }
    /* other models-check failures fall through to the chat test */
  }
  let res;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, temperature: 0, ...extraBody(model), messages: [{ role: 'user', content: 'Reply with OK' }] }),
    }, 12000);
  } catch (e) {
    const aborted = e && (e.name === 'AbortError' || /abort/i.test(e.message || ''));
    return done({ ok: false, status: 0,
      category: aborted ? 'Timeout' : 'Connection failed',
      message: aborted ? 'No response within 12 seconds from ' + parsed.host + '. Key was accepted far enough to wait, so this is a slow/queued model, a wrong model name that hangs, or a dead endpoint. Check the model name in the provider catalog.'
        : 'Could not connect. Check the domain in the URL. (' + String(e && e.message || e).slice(0, 160) + ')' });
  }
  const raw = await res.text().catch(() => '');
  let data = null;
  try { data = JSON.parse(raw); } catch { /* non-JSON body below */ }
  const sanitize = (s) => String(s || '').split(key).join('••••').slice(0, 400);
  if (!res.ok) {
    const err = (data && (data.error || data)) || {};
    const looksHtml = /^\s*</.test(raw);
    const providerMsg = sanitize(err.message || err.detail ||
      (looksHtml ? 'Server returned a web page, not an API response. The URL is wrong or incomplete.'
                 : raw.slice(0, 300)));
    const code = sanitize(err.code || err.type || '');
    let category = 'Provider error';
    if (res.status === 401 || res.status === 403) category = 'Invalid API key';
    else if (res.status === 404) category = /model/i.test(providerMsg) ? 'Model not found' : 'Wrong URL or model';
    else if (res.status === 400) category = /model/i.test(providerMsg) ? 'Model not found' : 'Bad request';
    else if (res.status === 429) category = 'Rate limit / quota';
    else if (res.status >= 500) category = 'Provider server error';
    if (looksHtml && res.status !== 401 && res.status !== 403) category = 'Wrong URL (not an API)';
    return done({ ok: false, status: res.status, category,
      message: providerMsg || ('HTTP ' + res.status + ' with empty response body.'),
      detail: code ? 'code: ' + code : '' });
  }
  if (!data) return done({ ok: false, status: res.status, category: 'Invalid response',
    message: 'Server answered but not with JSON. URL probably points to a web page, not an API.',
    detail: sanitize(raw.slice(0, 200)) });
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) return done({ ok: false, status: res.status, category: 'Empty response',
    message: 'API answered 200 but returned no message content. Model may not support chat completions.',
    detail: sanitize(JSON.stringify(data).slice(0, 200)) });
  return done({ ok: true, status: res.status, category: 'Working',
    message: 'API URL, key and model are all correct.', reply: String(content).slice(0, 80) });
}

const PROVIDER_INFO = [
  { id: 'gemini', name: 'Gemini (3.5 Flash-Lite)', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', env: 'GEMINI_API_KEY', modelEnv: 'GEMINI_MODEL', model: 'gemini-3.5-flash-lite', signup: 'https://aistudio.google.com/apikey', free: 'Free, no card · biggest pool (~500 fixes/day)' },
  { id: 'groq', name: 'Groq (GPT-OSS 120B)', url: 'https://api.groq.com/openai/v1/chat/completions', env: 'GROQ_API_KEY', modelEnv: 'GROQ_MODEL', model: 'openai/gpt-oss-120b', signup: 'https://console.groq.com/keys', free: 'Free, no card · fastest' },
  { id: 'openrouter', name: 'OpenRouter (Gemma 4 31B free)', url: 'https://openrouter.ai/api/v1/chat/completions', env: 'OPENROUTER_API_KEY', modelEnv: 'OPENROUTER_MODEL', model: 'google/gemma-4-31b-it:free', signup: 'https://openrouter.ai/keys', free: 'Free models, no card · 50/day' },
  { id: 'sambanova', name: 'SambaNova (GPT-OSS 120B)', url: 'https://api.sambanova.ai/v1/chat/completions', env: 'SAMBANOVA_API_KEY', modelEnv: 'SAMBANOVA_MODEL', model: 'gpt-oss-120b', signup: 'https://cloud.sambanova.ai/apis', free: 'Free, no card · 20/day per model' },
  { id: 'deepseek', name: 'DeepSeek (deepseek-flash)', url: 'https://api.deepseek.com/chat/completions', env: 'DEEPSEEK_API_KEY', modelEnv: 'DEEPSEEK_MODEL', model: 'deepseek-flash', signup: 'https://platform.deepseek.com/api_keys', free: 'Cheap pay-as-you-go' },
  { id: 'cerebras', name: 'Cerebras (GPT-OSS 120B)', url: 'https://api.cerebras.ai/v1/chat/completions', env: 'CEREBRAS_API_KEY', modelEnv: 'CEREBRAS_MODEL', model: 'gpt-oss-120b', signup: 'https://cloud.cerebras.ai/', free: 'Trial credits' },
  { id: 'pollinations', name: 'Pollinations AI (openai-fast)', url: null, env: 'POLLINATIONS_API_KEY', modelEnv: null, model: 'openai-fast', signup: 'https://enter.pollinations.ai/', free: 'Works with no key · key raises limit' },
];
function buildProviders(storedKeys = {}) {
  const list = [];
  for (const p of PROVIDER_INFO) {
    if (p.id === 'pollinations') continue;
    const keys = [process.env[p.env], ...(storedKeys[p.id] || [])].filter(Boolean);
    if (!keys.length) continue;
    const model = process.env[p.modelEnv] || p.model;
    list.push({ name: p.name, run: async (text) => {
      /* Key rotation: if one key is dead/limited, the next key tries. */
      let lastErr = null;
      for (const key of keys) {
        try { return await openAiCompat(p.url, key, model, text); } catch (e) { lastErr = e; }
      }
      throw lastErr || new Error(p.name + ' failed');
    } });
  }
  /* No built-in/keyless engine. Only APIs with a key run. */
  return list;
}
const FALLBACKS = []; /* No built-in engine: only admin-added APIs (URL + key + model) or env keys run. */

/* Small result cache: identical text within 10 minutes reuses the answer. */
const CACHE = new Map();
function cacheGet(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > 10 * 60 * 1000) { CACHE.delete(key); return null; }
  return hit.value;
}
function cacheSet(key, value) {
  if (CACHE.size > 200) CACHE.clear();
  CACHE.set(key, { at: Date.now(), value });
}

/* ---------- corrections list (simple word diff with labels) ---------- */
function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[m][n];
}

function labelFor(from, to) {
  if (from.toLowerCase() === to.toLowerCase()) return 'Capitalization';
  const strip = (s) => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  if (strip(from) === strip(to)) return 'Punctuation';
  if (editDistance(from.toLowerCase(), to.toLowerCase()) <= 2) return 'Spelling';
  return 'Grammar';
}

function diffCorrections(original, corrected) {
  const a = original.split(/\s+/).filter(Boolean);
  const b = corrected.split(/\s+/).filter(Boolean);
  const m = a.length, n = b.length;
  if (!m || !n || m > 600 || n > 600) return [];
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (dp[i + 1][j + 1] >= dp[i + 1][j] && dp[i + 1][j + 1] >= dp[i][j + 1]) {
      out.push({ original: a[i], replacement: b[j], type: labelFor(a[i], b[j]) });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ original: a[i], replacement: '—', type: 'Grammar' });
      i++;
    } else {
      out.push({ original: '—', replacement: b[j], type: 'Grammar' });
      j++;
    }
    if (out.length >= 60) break;
  }
  while (i < m && out.length < 60) out.push({ original: a[i++], replacement: '—', type: 'Grammar' });
  while (j < n && out.length < 60) out.push({ original: '—', replacement: b[j++], type: 'Grammar' });
  return out;
}

/* ---------- main entry (same interface as before) ---------- */
async function fixGrammar(text, settings = {}) {
  const original = String(text || '').trim();
  const lang = detectLang(original);
  const cached = cacheGet(original);
  if (cached) return cached;
  let lastError = null;
  const providerErrors = [];
  const makeResult = (provider, corrected) => ({
    corrected,
    changed: corrected !== original,
    corrections: diffCorrections(original, corrected),
    engine: 'AyosGram AI',
    provider: provider.name,
    lang,
    langName: LANG_NAME[lang] || 'English',
    layers: [provider.name],
  });
  /* Race all configured APIs at once: first valid answer wins, so the fix
     is as fast as the fastest API and one busy API never blocks the rest. */
  let storedKeys = {};
  let customApis = [];
  try { const a = require('./auth'); storedKeys = await a.getApiKeys(); customApis = await a.getCustomApis(); } catch { storedKeys = {}; customApis = []; }
  const racers = buildProviders(storedKeys);
  /* Admin-added custom APIs (URL + key + model) join the race first. */
  const customRacers = customApis.map((api) => ({ name: api.name + ' (' + api.model + ')', run: (text) => openAiCompat(api.url, api.key, api.model, text) }));
  racers.unshift(...customRacers);
  if (!racers.length) throw new Error('No API configured yet. Add an API (URL + key + model) in the admin panel.');
  try {
    const winner = await new Promise((resolve, reject) => {
      let pending = racers.length;
      let settled = false;
      racers.forEach((provider, idx) => {
        /* Staggered start: next API only fires if the earlier ones have
           not answered in 1.2s, so free daily credits are not all burned
           on every single fix. Still fast, much bigger total free pool. */
        sleep(idx * 1200).then(() => {
          if (settled) { pending -= 1; return null; }
          return provider.run(original);
        }).then((raw) => {
          if (raw === null) return;
          if (settled) return;
          const corrected = cleanOutput(raw);
          if (!validOutput(original, corrected)) throw new Error('invalid provider output');
          settled = true;
          resolve(makeResult(provider, corrected));
        }).catch((err) => {
          providerErrors.push(provider.name + ': ' + String(err && err.message || err));
          lastError = err;
          pending -= 1;
          if (!pending && !settled) reject(lastError || new Error('all providers failed'));
        });
      });
    });
    cacheSet(original, winner);
    return winner;
  } catch (err) {
    lastError = err;
  }
  /* Sequential fallbacks. LanguageTool corrupts Tagalog/Taglish
     ("Miss" -> "Misis"), so it is English-only; Taglish gets AI retries. */
  const fallbacks = FALLBACKS;
  for (const provider of fallbacks) {
    try {
      const raw = await provider.run(original);
      const corrected = cleanOutput(raw);
      if (!validOutput(original, corrected)) { lastError = new Error('invalid provider output'); continue; }
      const result = makeResult(provider, corrected);
      cacheSet(original, result);
      return result;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(providerErrors.length ? providerErrors.join(' | ') : (lastError && lastError.message) || 'AI service unavailable');
}

module.exports = { fixGrammar, SYSTEM_PROMPT, detectLang, diffCorrections, PROVIDER_INFO, testCustomApi };
