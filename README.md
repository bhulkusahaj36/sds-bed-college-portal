# Shree S. D. Shethia College of Education, Mundra: website (testing version)

The website of Shree S. D. Shethia College of Education, Mundra (Kachchh), Gujarat. It is in its **testing phase** and is **not yet the college's official website** (official site: https://sdsbedcollege.org/). Every page shows a banner saying so, and search engines are told not to index it (`noindex`, `robots.txt`, `X-Robots-Tag`).

The site is a single `index.html` (Gujarati first, English mode) that shows built-in facts from `docs/00-brief.md` plus **editable content** (about, contact, faculty, notices, events, programme, results, links) kept on the server. A professor logs in at `#/editor` (link "સ્ટાફ લૉગિન / Staff login" in the footer) and edits it. See `docs/editor-guide.md` for the guide for the editor.

All editable text is shown as escaped text (never as HTML); links are only accepted if they start with `http://`, `https://`, `mailto:` or `tel:`.

## Layout
- `build/parts/*` source parts; `sh build/parts/build.sh` joins them into `index.html`. Run it after every change (`npm run build`).
- `api/` login, logout, me, content (serverless functions); `lib/` auth, schema (whitelist of editable fields), store, throttle.
- `dev-server.js` serves the site and the API locally.
- `build/parts-demo/` the old v1 role-portal demo (fictional people). **Not built.** Kept for reference only; `qa/legacy/` has its old tests.

## Run locally
```
npm install
node tools/make-admin.js my-login-id      # prints a password, hash and secret; copy them, do not commit them
export ADMIN_ID=my-login-id ADMIN_PASS_HASH='scrypt$...' SESSION_SECRET='...' INSECURE_COOKIE=1
node dev-server.js                        # http://localhost:8787
```
`INSECURE_COOKIE=1` is for plain http on your own computer only. Without a Blob token, content is saved in `.data/` (git-ignored). Opened as a plain file (`file://`) the site works without the API and shows the built-in defaults.

## Tests
```
export QA_PW='<password that matches ADMIN_PASS_HASH>'
node qa/qa-site.js          # needs playwright; starts the dev server itself if it is not running; wipes .data/
```
It checks public pages, wrong password, login, add + save + view, XSS as literal text, `javascript:` links, history, session expiry keeping typed data, logout (PUT then gets 401), old routes falling back to home, no horizontal scroll at 360/1440, EN mode. Screenshots go to `qa/shots/`. Keep wrong-password attempts few: 10 failures in 30 minutes lock the login for everyone.

## Deploy on Vercel
1. Import this repo as a Vercel project (no build command; the output is the repo root).
2. Storage: create a **Blob** store and connect it to the project (this adds `BLOB_READ_WRITE_TOKEN`). The last 30 saved versions are kept as the edit history.
3. Run `node tools/make-admin.js <login-id>` on your computer. It prints a random password (give it only to the editor), `ADMIN_PASS_HASH` and `SESSION_SECRET`.
4. In Project Settings, Environment Variables, set `ADMIN_ID`, `ADMIN_PASS_HASH` and `SESSION_SECRET` (do not set `INSECURE_COOKIE`). Redeploy.

## Change the password
Run `node tools/make-admin.js <login-id>` again, replace `ADMIN_PASS_HASH` (and `SESSION_SECRET`, which signs out everyone) in the Vercel environment variables, and redeploy.

## Passwords are never stored in git
Only a salted scrypt hash lives in an environment variable on the host; the password itself is shown once by the script. `.env*` and `.data/` are git-ignored. Do not paste real passwords into the repo, issues or chat.

## Live setup (current): GitHub Pages + Cloudflare Worker

- The public site is served by GitHub Pages from `main`.
- Login and saving go to the Cloudflare Worker `sds-college-api` (`worker/index.js`) at `https://sds-college-api.shjpatel21.workers.dev`. Content is stored in the KV namespace `sds-college-content`, which keeps the last 30 versions.
- The page picks the Worker automatically when it is opened from `*.github.io`. Locally it uses `dev-server.js`.
- The login ID is set in `worker/wrangler.toml` (`ADMIN_ID`). The password hash and the session key are Worker secrets, never stored in git.
- Change the password:
  ```bash
  cd worker && printf '%s' 'NEW-PASSWORD' | node make-hash.mjs | npx wrangler secret put ADMIN_PASS_HASH
  ```
- Log everyone out:
  ```bash
  node -e "process.stdout.write(require('crypto').randomBytes(36).toString('base64url'))" | npx wrangler secret put SESSION_SECRET
  ```
- Deploy Worker changes with `cd worker && npx wrangler deploy` (needs a Cloudflare API token).
