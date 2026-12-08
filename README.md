# Jadhaga Porutham

A web app for Patthu Porutham (10-porutham) marriage matching. It follows the rules in `patthu_porutham_rules.md`.

## Run

```
npm install
npm start          # http://localhost:3000
npm test
```

Reading uploaded jadhagam photos or PDFs needs a vision AI model. Open **⚙ AI settings**, choose Claude, Gemini or OpenAI, paste that provider's API key, click **Load models** and pick one. Keys are stored only on this machine in `data/settings.json`, which git ignores. You can also set `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` or `OPENAI_API_KEY` instead. For Claude, an `ant auth login` sign-in also works. Without a key, everything else still works, and you can pick the star and pada by hand.

After each upload the app shows the model used and the input and output tokens it consumed. Photos are shrunk to 1600px on the long edge before sending, which cuts tokens.

## Hosting

The app keeps nothing on the server: the default profile lives in each visitor's browser, and an uploaded Excel list is processed in memory and returned as a download. It runs on any Node host, for example a free Render web service (build `npm install`, start `npm start`).

Anyone with the link can use a hosted copy. To offer jadhagam upload there, set the provider's key as an environment variable (e.g. `GEMINI_API_KEY`) and `LOCK_SETTINGS=1`, which hides AI settings so visitors cannot change them. Visitors' uploads are then billed to that key. Without a key, upload is unavailable but everything else works.

## How it works

- **Default profile** (bride or groom) is saved in your browser with "Save as default". The server stores no profiles or results.
- Each person can be entered three ways. All three end in a star and pada, which you can check and edit:
  - **Birth details:** date, time and place. The place lookup uses Open-Meteo geocoding, which also gives the time zone, including historical offsets. The Moon's position comes from `astronomy-engine`, converted to sidereal with the Lahiri ayanamsa. This also gives the Lagnam and an indicative Chevvai dosham check.
  - **Upload jadhagam:** an image or PDF, read by the AI provider you chose in settings, with a fixed JSON output format (`src/extract.js`).
  - **Star & pada:** pick them directly.
- **Match a list from Excel:** upload an `.xlsx` with a **Star - Padham** column (e.g. `UTTHIRAM -4`, `MOOLAM`). Every row is matched against the default profile (`src/batch.js`); common spellings are recognised (`src/starparse.js`). Each row gets a status:
  - **Completed:** star and padham read.
  - **Completed with Assumption:** star read, padham missing, so padham 1 is used. The Remarks column says so, and warns when the star spans two rasis.
  - **Error:** blank, a link, an unknown star name (with a "did you mean" hint) or a padham outside 1–4.

  The page shows an "All rows" table and one tab per matched profile. **Download results** gives the original workbook with Status, Remarks, star, padham, rasi, score, verdict and each porutham's score added as columns, plus one linked sheet per matched profile with the full breakdown.
- **Compare** scores all ten poruthams (`src/porutham.js`) and gives the verdict from section 4: reject on Rajju or Vedha, otherwise check the five essentials. It also shows Nadi, Chevvai dosham and the special-star notes.
