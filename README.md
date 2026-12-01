# Team Mail study

Share only the participant's assigned link.

- [Control](https://hankklin.github.io/team-mail-study/?condition=control) starts with three filler emails.
- [Treatment](https://hankklin.github.io/team-mail-study/?condition=treatment) starts with one optional scheduling reply and a quick check.

Both groups continue to the same five-email inbox. Refreshing resumes that condition in the same browser profile. On shared computers, use a fresh browser profile for each participant. The public front page has no researcher controls.

## Collection

GitHub Pages serves the participant app. Vercel runs the collector in `api/study.js`. Only a completed result and its action history cross the network. Reply text stays in local draft storage until the email is sent or the initial task is declined. The collector validates the sequence and computes scores before acknowledging a successful write to private Vercel Blob.

One small JSON dataset per deployment environment supports this low-volume study. The collector reads the latest version and uses conditional writes to prevent concurrent submissions or deletion from overwriting other changes. Retries use a random record ID and a browser-held submission proof. Clearing removes the recordings and retains only hashes of cleared IDs so late retries cannot restore them. Preview deployments have independent datasets.

## Researcher access

Open the [researcher dashboard](https://team-mail-study-hankklin.vercel.app/research). It contains group averages, scoring rules, CSV export, and a confirmed clear operation. The browser archive export uses the original GitHub Pages storage in the same browser profile. It leaves those earlier records in place.

The server checks the signed session and the GitHub numeric ID on each researcher request. The owner is HankkLin. To grant additional researchers access, verify their GitHub numeric IDs, set the comma-separated `TEAM_MAIL_RESEARCHER_IDS` in Vercel, and redeploy. Each teammate signs in with their own account.

The project requires a private Blob store and a random server-only `TEAM_MAIL_SESSION_KEY`. Set the OAuth app's `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` as Vercel environment variables. Register `https://team-mail-study-hankklin.vercel.app/api/callback` as its callback. Use distinct signing keys for preview and production.

## Verification

Run `npm ci`, `npm test`, and `npm run build` with Node 24. The tests cover scoring, group means, export, retries, deletion, and access control. For interactive verification, use a fresh Vercel preview and separate browser profiles. Direct the test build's public collector origin to the preview and use the same Pages origin for CORS. Exercise deletion only against a disposable dataset.
