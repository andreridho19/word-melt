# WORD MELT 🫠 — a one-letter chain game

**The wordplay at its heart:** every word is one letter away from melting into another.
You start from a long word (7–9 letters). Each move, remove **exactly one letter** and
rearrange the rest into a new valid English word:

`STARTING → STARING → STRING → STING → SING → SIN → IN`

How long can you keep the chain melting before it freezes solid?

## Rules

1. **Melt:** drop exactly one letter from the current word and rearrange the remaining
   letters into a real word. No adding letters, no swapping in new ones.
2. **Beat the bar:** a timer bar drains while you think. Every successful melt refills
   it — but a little less each time, so the game speeds up as your chain grows.
   A wrong guess costs you 2 seconds.
3. **Score:** points scale with the length of the word remaining after the melt,
   multiplied by a combo that grows when you melt fast (with more than half the bar
   left, up to ×3). A run ends when the bar empties.

## Helps

- **✨ Sparks (3 per run):** reveal a strong next melt — chosen to keep the most
  doors open for the melt after it.
- **⏭ New word (−75 pts):** swap a stuck word for a fresh start word, so a run never
  hard-locks. If a word genuinely has *no* melts left, the swap is free.

## Controls

- **Type** the new word and press **Enter** (or the **Melt!** button).
- **Tap/click the letter tiles** to build your word by touch — used letters dim.
- Buttons for Spark, Clear, New word and End run. Fully playable with keyboard only
  or touch only.

## Start words

Each run deals one of 14 curated start words, every one **verified by script against
the embedded dictionary** to support a long melt chain — 13 of them allow a full
7-melt cascade down to a 2-letter word, the 14th (STARTING, the classic) allows 6:
`triangles, traveling, relations, creatures, countries, searching, president,
resources, thousands, greetings, certainly, secretary, sparkling, starting`.

## How to run

Open `index.html` in any browser. That's it — no server, no install, no network.
The end screen shows your full melt cascade, total score and longest chain;
your best score and best chain are remembered between visits.

## Tech notes

- **One single HTML file** (~216 KB), zero dependencies: no external fonts, images,
  scripts or CDN links — everything (CSS, JS, data) is inline, so it works fully
  offline, even in airplane mode.
- **Embedded dictionary: 26,562 common English words** (lengths 2–9), stored as one
  compact string and indexed at load into an anagram map (sorted-letter signatures),
  which powers instant validation, spark hints and dead-end detection.
- Feedback: tiles melt away with a gooey CSS animation on success, the input shakes
  and the bar flashes on a mistake, score popups float on fast combos.
- Personal bests persist in `localStorage`.
