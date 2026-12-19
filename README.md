# Shree S. D. Shethia College of Education, Mundra: website (testing version)

The website of Shree S. D. Shethia College of Education, Mundra (Kachchh), Gujarat. It is in its **testing phase** and is **not yet the college's official website** (official site: https://sdsbedcollege.org/). Every page shows a banner saying so, and search engines are told not to index it (`noindex`, `robots.txt`, `X-Robots-Tag`).

The site is a single `index.html` (Gujarati first, English mode) that shows built-in facts from `docs/00-brief.md` plus **editable content** (about, contact, faculty, notices, events, programme, results, links) kept on the server. A professor logs in at `#/editor` (link "સ્ટાફ લૉગિન / Staff login" in the footer) and edits it. See `docs/editor-guide.md` for the guide for the editor.

All editable text is shown as escaped text (never as HTML); links are only accepted if they start with `http://`, `https://`, `mailto:` or `tel:`.

## Layout
- `build/parts/*` source parts; `sh build/parts/build.sh` joins them into `index.html`. Run it after every change (`npm run build`). `06-editor.js` is the role-aware editor; `07-staff.js` has My profile, Trainees, Attendance and Marks.
- `worker/index.js` the one backend (Cloudflare Worker); `lib/schema.js` whitelists every saved field (public content and the private staff data). The old Node API is in `legacy/`.
- `dev-server.js` serves the site on :8787 and proxies `/api/*` to `wrangler dev` on :8788.
- `build/parts-demo/` the old v1 role-portal demo (fictional people). **Not built.** `qa/legacy/` has its old tests.

Roles: **admin** edits all public content and the staff data; **professor** edits only his own faculty entry (My profile) and the staff data (Trainees, Attendance, Marks). Staff data is private: it is never in `/api/content`, never on the public site, and `/api/private` needs a login.

## Run locally (computer and phone)
Needs Node.js 20 or newer. Works on Windows, macOS and Linux.

1. **One-time setup.** This installs the Worker tools and asks you to create your own **local** test logins (ID, role, password). They are saved hashed in `worker/.dev.vars`, which is git-ignored; they are not the live site's logins.
   ```
   npm run setup
   ```
2. **Start.** This runs the Worker and the site together; stop with Ctrl+C. Local data is kept in `worker/.wrangler/local-data`.
   ```
   npm start
   ```
3. **On this computer**, open http://localhost:8787.
4. **On a phone**, connect it to the **same Wi-Fi** and open the `http://<IP>:8787` address that `npm start` prints.
   - Windows asks once to allow Node.js through the firewall: allow it on **private networks**.
   - On a phone over plain `http://`, the WhatsApp Share button copies the text instead, because phones only allow sharing on `https://` sites. On the live GitHub Pages site, Share works normally.
   - Login, attendance, marks and import all work over Wi-Fi. The local server presents phone requests to the local Worker as `localhost`, so the Worker's origin check accepts them; this is local only.

Opened as a plain file (`file://`), the site works without the API and shows the built-in defaults.

The live site needs none of this: open `https://bhulkusahaj36.github.io/sds-bed-college-portal/` on any phone.

## Tests

Start with `npm test`: credential-free checks for valid/deterministic builds, testing status, PWA paths, and data schema boundaries, local logout, API permissions, concurrent-save/draft regressions, and reproducible static payload budgets. Run `npm run build` after editing sources before testing.

See [AGENTS.md](AGENTS.md) and [the continuous quality roadmap](docs/agent-quality-roadmap.md) for specialist ownership, safeguards, and release review.

The mocked browser suite covers all public routes in both languages and keyboard interactions: install Playwright and Chromium, then run `npm run test:navigation`. It intercepts every network request and uses synthetic test data. Run `node qa/qa-editor-ux.js` for synthetic staff editor interactions and `node qa/qa-performance-browser.js` for mocked low-data/cache behavior. No production data or credentials are needed. Payload measurements are local estimates; they do not establish deployed Core Web Vitals or SEO rankings.

Additional local staff-flow tests use synthetic accounts (never production data):
```
. /path/to/qa-env.sh      # exports QA_ADMIN_ID/PW, QA_PROF_ID/PW, QA_PROF2_ID/PW (never commit it)
node qa/qa-site.js        # public site + admin editor
node qa/qa-mobile.js      # Pixel 7 and iPhone 13: no h-scroll, inputs >= 16px, taps >= 44px
node qa/qa-roles.js       # roles, profile, trainees, attendance, marks, 409 conflict, privacy (writes qa/shots/*.png)
```
Each suite starts its own `wrangler dev` + `dev-server.js` with a fresh temp data dir (ports 8787/8788 must be free) and needs playwright. Keep wrong-password attempts few: 10 failures in 30 minutes lock the login for everyone.

## Passwords are never stored in git
Only salted password hashes live in Worker secrets / `worker/.dev.vars` (git-ignored); passwords are never in the repo. `.env*` and `.data/` are git-ignored. Do not paste real passwords into the repo, issues or chat.

## Live setup (current): GitHub Pages + Cloudflare Worker

- The public site is served by GitHub Pages from `main`.
- Login, saving and the staff data go to the Cloudflare Worker `sds-college-api` (`worker/index.js`) at `https://sds-college-api.shjpatel21.workers.dev`.
- Storage is the KV namespace `sds-college-content`. Public content (`latest`) and private staff data (`plat`) each keep their last 30 versions.
- **Accounts:** the Worker secret `USERS` holds them as a JSON list of `{id, role, hash}` with PBKDF2 hashes. Roles:
  - `admin`: whole public site and staff data.
  - `professor`: own faculty profile, trainees, attendance and marks.
- **Add a user or change a password:** write a temporary `users.json` **outside the repo** listing *all* users (`[{"id","role","password"}]`), run the command below, then delete the file.
  ```bash
  cd worker && node make-users.mjs /path/users.json | npx wrangler secret put USERS
  ```
- **Log everyone out:** replace the `SESSION_SECRET` secret with new random text.
- **Deploy Worker changes:** `cd worker && npx wrangler deploy`. This needs a Cloudflare API token.
- **Secrets:** no password, hash or token is ever stored in git. `worker/.dev.vars` (local test users) is git-ignored.
