# Jadhaga Porutham

A web app for Patthu Porutham (10-porutham) marriage matching. It follows the rules in `patthu_porutham_rules.md`.

## Run

```
npm install
ADMIN_EMAIL=you@example.com npm start   # http://localhost:3000
npm test
```

Reading uploaded jadhagam photos or PDFs needs a vision AI model. Open **⚙ AI settings**, choose Claude, Gemini or OpenAI, paste that provider's API key, click **Load models** and pick one. Only the admin can do this. Keys are stored in `data/store.yaml` (see Storage), which git ignores. You can also set `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` or `OPENAI_API_KEY` instead. For Claude, an `ant auth login` sign-in also works. Without a key, everything else still works, and you can pick the star and pada by hand.

After each upload the app shows the model used and the input and output tokens it consumed. Photos are shrunk to 1600px on the long edge before sending, which cuts tokens.

## Sign-in

The app is invite-only. Set `ADMIN_EMAIL` before starting it:

```
ADMIN_EMAIL=you@example.com npm start
```

- **Admin:** enter your email and a one-time code is emailed to you, valid for 10 minutes. If email is not set up, the code is printed in the server log instead.
- **Everyone else:** in **👥 People** the admin adds an email and gets a login code (`XXXX-XXXX-XXXX`). It is emailed to the person if SMTP is set up, and always shown once so you can send it yourself. **New code** replaces it and signs them out. People can also click **Forgot code?** at sign-in to have a new code emailed to them (needs email set up). **Turn off** blocks them without deleting them.
- Signing in keeps a person signed in on that browser for 180 days.
- Each email keeps one **default profile**, which loads when they sign in. Only the admin can change AI settings.

### Settings (environment variables)

| Variable | What it does |
|---|---|
| `ADMIN_EMAIL` | **Required.** The admin's email. |
| `BREVO_API_KEY`, `MAIL_FROM` | Sending codes by email through [Brevo](https://www.brevo.com) (free, 300 emails a day). `MAIL_FROM` must be a sender address verified in Brevo. Use this on hosts that block SMTP, such as Render's free plan. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Sending codes by email. For Gmail: `smtp.gmail.com`, port `587`, your address, and an [app password](https://myaccount.google.com/apppasswords). `SMTP_SECURE=true` forces TLS (default: on for port 465). |
| `APP_URL` | The link put in emails, e.g. `https://jadhagam.onrender.com`. |
| `DATA_DIR` | Folder for `store.yaml` (default `data/`). |
| `STORE_GITHUB_REPO`, `STORE_GITHUB_TOKEN` | Keep the YAML file in a GitHub repo instead of on disk (see below). Optional: `STORE_GITHUB_PATH`, `STORE_GITHUB_BRANCH`. |
| `SESSION_SECRET` | Optional. Signs sign-in cookies; by default a random one is kept in the store. |
| `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional AI key for reading jadhagam photos, instead of setting it in AI settings. |

### Storage

Everything is in one small YAML file, `data/store.yaml`: the people, their default profiles, and the AI settings. Login codes are stored only as hashes. Admin one-time codes live in memory only.

## Hosting

Free hosts (e.g. a Render free web service: build `npm install`, start `npm start`) wipe their disk on every restart, which would delete `store.yaml`. To keep it, store the file in a private GitHub repo:

1. Keep the repo **private**. The store holds people's emails and profiles.
2. The file goes on a separate `data` branch (`STORE_GITHUB_BRANCH=data`), so saving it does not redeploy the app from `main`.
3. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to this repo, with **Contents: Read and write**, and set it as `STORE_GITHUB_TOKEN` on the host. `render.yaml` already sets `STORE_GITHUB_REPO` and `STORE_GITHUB_BRANCH`.

The app reads the file when it starts and commits it back on every change. Run only one copy of the app at a time.

Render's free plan blocks outgoing SMTP, so send email with `BREVO_API_KEY` there. `render.yaml` sets up the service; Render asks for the secret values when you create it. A free service sleeps after 15 minutes without visits and takes about a minute to wake.

## How it works

- **Default profile** (bride or groom) is saved per email with "Save as default" and loads at sign-in. Excel lists are processed in memory and returned as a download; results are not stored.
- Each person can be entered three ways. All three end in a star and pada, which you can check and edit:
  - **Birth details:** date, time and place. The place lookup uses Open-Meteo geocoding, which also gives the time zone, including historical offsets. The Moon's position comes from `astronomy-engine`, converted to sidereal with the Lahiri ayanamsa. This also gives the Lagnam and an indicative Chevvai dosham check.
  - **Upload jadhagam** (admin only, as it uses the admin's AI key): an image or PDF, read by the AI provider you chose in settings, with a fixed JSON output format (`src/extract.js`).
  - **Star & pada:** pick them directly.
- **Match a list from Excel:** upload an `.xlsx` with a **Star - Padham** column (e.g. `UTTHIRAM -4`, `MOOLAM`). Every row is matched against the default profile (`src/batch.js`); common spellings are recognised (`src/starparse.js`). Each row gets a status:
  - **Completed:** star and padham read.
  - **Completed with Assumption:** star read, padham missing, so padham 1 is used. The Remarks column says so, and warns when the star spans two rasis.
  - **Error:** blank, a link, an unknown star name (with a "did you mean" hint) or a padham outside 1–4.

  The page shows an "All rows" table and one tab per matched profile. **Download results** gives the original workbook with Status, Remarks, star, padham, rasi, score, verdict and each porutham's score added as columns, plus one linked sheet per matched profile with the full breakdown.
- **Compare** scores all ten poruthams (`src/porutham.js`) and gives the verdict from section 4: reject on Rajju or Vedha, otherwise check the five essentials. It also shows Nadi, Chevvai dosham and the special-star notes.
