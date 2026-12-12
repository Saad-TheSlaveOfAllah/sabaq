<p align="center"><img src="icons/logo-wordmark.png" alt="Sabaq" width="560"></p>

# Sabaq (سبق) — one ayah a day

A Quran habit app built for the Ramadan Global Buildathon (Pakistan Hub, Islamabad), Productivity/Quran track.
Theme: **"Compete with one another in righteousness"** (Al-Baqarah 2:148).

## Quran Foundation MCP (quran.ai)

Sabaq talks to the Quran Foundation's public MCP server, **https://mcp.quran.ai**, straight from the browser (MCP streamable HTTP, no key or backend needed):

- `fetch_translation`: Urdu (Maulana Junagarhi) and English (Saheeh International) for the whole surah, swapped in live while reading, cached on the device.
- `fetch_tafsir`: a **Tafsir** button under every ayah (Maarif-ul-Quran, Ibn Kathir, Tazkirul Quran).
- `search_translation`: **Mazmoon se ayat dhoondo** (search verses by meaning, e.g. "patience").
- `fetch_grounding_rules`: read once per session as the server asks.

If the server cannot be reached, the app keeps working from its bundled offline text, and the reader shows which source is in use. Settings has a **Connection test**. `tests/mock_mcp.py` is a small stand-in server for offline testing (`?mcp=http://localhost:8765`).

## Recitation audio

Every ayah has a play button, plus **Surah suno** (plays on, ayah after ayah) and a mini player with Qari choice. Audio is streamed, never bundled: everyayah.com (Quran Foundation's verses.quran.com as a fallback for Alafasy). To use a recitation from [QUL](https://qul.tarteel.ai/resources/recitation) instead, download its ayah-by-ayah JSON (free QUL account) and save it as `data/qul-recitation.json`; it then appears first in the Qari list. Check the licence shown on the QUL page for the recitation you pick.

## Scripts

Two Arabic scripts: **Uthmani** (default, with tajweed colours, Amiri Quran or Al Qalam) and **IndoPak Nastaleeq** from the [Quranic Universal Library (QUL)](https://qul.tarteel.ai/resources) by Tarteel, shown in the Al Qalam Quran Majeed font (`data/indopak.json`, built from QUL's word-by-word `indopak-nastaleeq.json`; the end-of-ayah glyphs are dropped because the app draws its own ayah numbers). Tajweed colours are only available in Uthmani. Check QUL's licence note for the script before reuse.

## Features
- **Hasanaat counter**: every Arabic letter of an ayah you read counts 10 hasanaat (motivational estimate; only Allah knows the reward).
- **Urdu and English translation** under every ayah, switchable, adjustable text size.
- **Daily reminder** (notification while the app is open, plus Google Calendar link and .ics for a reminder that always rings). One ayah a day keeps the streak.
- **Study partner**: exchange a share code, compare streaks and weekly bars, nudge each other on WhatsApp.
- **Challenges** alone or with your partner (7-day streak, 100 ayat, 10,000 hasanaat, Juz Amma, Ramadan khatam, or your own).
- **Ramadan mode**: countdown, day N, Sehri/Iftar, khatam pace, Taraweeh juz, last ten nights and Laylatul Qadr dua, roza tracker, demo preview.
- **Tajweed colours**: madd (2, 2/4/6, 4-5, 6 harakat), ghunnah, ikhfa, idgham, iqlab, qalqalah and silent letters are colour-coded in the reader, with a legend. Longer madd gets a deeper colour and an underline (single, then double for 6 harakat).
- **Hifazat (protecting hasanaat)**: daily muhasaba checklist, istighfar counter (hadaf 100), the hadith of the bankrupt, usool and tawbah steps.
- **Kabair page**: opens with An-Nisa 4:31, then a referenced list of major sins with ayah links.
- **Tadabbur cards**: 30 reflection prompts by mood, with a private diary.
- **Salah tracker and reminder**: prayer times for 15 Pakistani and world cities, streak and weekly grid.
- Works offline as a PWA after first load. No account, no server, data stays on the device.

## Run
```
python3 -m http.server 8080   # then open http://localhost:8080
npm test                      # engine tests (Node, no dependencies)
```
Deploy to GitHub Pages: push this folder, Settings → Pages → branch `main`, root.

## Honest limits
- Partner sync uses share codes (snapshots), not live sync. Live sync needs a backend (Supabase/Firebase).
- Web notifications only fire while the app is open or installed; use the calendar link for guaranteed reminders.
- Prayer times are calculated in-app (Karachi method, standard/Shafi'i Asr); check your local masjid timetable.
- Ramadan start date is a setting (expected 8/9 Feb 2027, moon sighting).

## Data and credits
- Quran text and translations via [quran-json](https://github.com/risan/quran-json) (CC BY-SA 4.0): Arabic Uthmani (Noble Qur'an Encyclopedia), English Saheeh International and Urdu Muhammad Junagarhi (Tanzil.net). `data/quran.json` is a derivative and stays CC BY-SA 4.0.
- Arabic font: Amiri Quran (OFL, default, clearer madd marks) or Al Qalam Quran Majeed (Indo-Pak style), switchable in Settings. Neither has U+065E; the app shows it as the ordinary dammatan.
- Fonts: Al Qalam Quran Majeed, Jameel Noori Nastaleeq, Gilroy, Montserrat (OFL), Bebas Neue (OFL), Akira Expanded, Lust Script, Manstein, Aesthetic Romance, Forever Freedom. **Check each font's licence before public deployment**; several are free-for-personal or demo versions. Amiri Quran is OFL. Billy Ohio, aldhabi (missing Quranic glyphs) and arabtype (not a Quran font) were deliberately not included.
- Tajweed annotations: [@kmaslesa/tajweed](https://www.npmjs.com/package/@kmaslesa/tajweed) (ISC), aligned to our text by `scripts/build_tajweed.py` into `data/tajweed.json`. Colours are a learning aid, not a substitute for a teacher; report mistakes via issues.
- Code: MIT.
