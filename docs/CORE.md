# CORE: multilingual finance assistant (slice 1)

## What runs today
- `POST /api/v1/core/ask` → `src/lib/core/pipeline.ts`: language (English, Roman Hindi, Devanagari) →
  intent, slots and period → hybrid retrieval with applicability by period (`retrieve.ts`) → tools
  (GST inclusive/exclusive, EMI in integer paise, `tools.ts`) → answer in the user's language →
  every rupee figure checked against the cited, applicable passage (unsupported claims are dropped).
- Conversation state (language, topic, period, facts) is returned with every answer and sent back
  on the next turn, so follow-ups like "iska example do" or "aur turnover 30 lakh ho toh?" keep context.
- Nexcore prices come from the approved pricing engine (`/transparent-pricing`), never from memory.
- Voice: browser Web Speech (`components/core/voice.ts`). Live editable transcript, read aloud,
  stop, replay, interrupt-to-speak. Spoken amounts with low or unknown confidence are confirmed
  before any calculation. Nexcore stores no audio; the browser's speech service does recognition.
- Source registry: `src/lib/core/sources.ts` (authorities enabled only after domain checks).
  Sync worker: `src/server/core/source-sync.ts` (hash change detection, retries with backoff,
  last-successful-check disclosure, prior versions kept, changed documents flagged for review).

## Coverage
| Area | Status |
|---|---|
| GST registration limits (CGST s.22, Ntf 10/2019-CT) | Official passages, verified 2026-11-23 |
| GST late fee (CGST s.47, Ntf 19/2021-CT caps) | Official passages, verified 2026-11-23 |
| GST / EMI calculations | Deterministic, tested |
| Nexcore service pricing | Approved data |
| New-company ROC checklist | Facts + checklist only; MCA not ingested, so no due dates |
| Income tax, MCA, RBI, SEBI, EPFO, ESIC, DGFT, Udyam, state portals | Not ingested (registry lists them disabled) |

## Not yet built (needs credentials, data or decisions)
- No language model is connected (no API key provided). Streaming answers, model rephrasing,
  Hugging Face model evaluation and cost/latency comparison need a chosen provider and keys.
- Client document upload, extraction and tenant isolation (cross-client access tests apply once built).
- Scheduled run of the sync worker against the live sites, PDF/OCR extraction pipeline and evaluation set.
- Voice is unit-tested with simulated browser APIs only; real Hindi/Hinglish recognition quality is unmeasured.

## Commands
`npm run dev` · `npm test` (includes `tests/unit/core-pipeline.test.ts`) · `npm run preview:build`

## Voice chat (two-way)

`src/lib/core/voice-session.ts` runs the conversation: Listening → Thinking → Speaking → Listening, plus Paused (mic off) and Ended.
- End of turn: 1.2 s of silence after the last words. Each turn is submitted once (repeats within 3 s and re-sent recognizer segments are dropped).
- Replies are spoken sentence by sentence (`speech.ts` turns ₹ amounts into lakh/crore words and spells out GSTR-3B, sections and %). Only one reply plays at a time.
- Barge-in: speaking over CORE stops playback and clears the queue; "Ruko, mera matlab tha …" keeps the correction as the new question.
- Echo: words heard during or just after playback that match what CORE said (score ≥ 0.6) are ignored.
- Commands (`commands.ts`) run locally without a model call: stop, mute, end, replay, slower/faster, change language (re-worded from the stored result, never recalculated), read the table or source, draft an email, send (never sends: shows the review step), client filings (honestly reports not connected).
- The website uses the browser's Web Speech recognizer and speechSynthesis (`src/components/core/voice-adapters.ts`). The hosted preview uses host dictation, with device speech for replies. Raw audio never reaches Nexcore. The mic is released on End session, Mic band karo and page exit, and muted when the tab is hidden.
- `/api/v1/core/ask` accepts `op: "repeat" | "email"` for these commands.

## Natural female voice

- Website: set `CORE_TTS_PROVIDER=azure`, `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` (for example `centralindia`) in `.env.local` or the host's secret settings. CORE then speaks with Azure neural voices: `en-IN-NeerjaNeural` for English and Hinglish, `hi-IN-SwaraNeural` for Hindi (both female; change them with `CORE_TTS_VOICE_EN/HI`). The key stays on the server; `/api/v1/core/tts` returns audio only, is rate-limited (60/min per visitor) and caches repeats.
- Without the key, CORE uses the device's best female voice (Neerja, Swara, Heera, Kalpana, Google हिन्दी and similar are preferred; male voices are ranked last). A voice the visitor picks always wins.
- If a neural line fails to load, that line falls back to the device voice, so speech doesn't stop.
- Hosted preview: voice chat uses the host's natural Claude voice (choose it from the Voice menu, which plays a sample). The mic pauses while CORE speaks there, so interrupt with Stop speaking.
