# Security review (P8-08)

What was checked before v1.0, what was changed, and the risks that were accepted on purpose. The threat model is DESIGN §24; this file records how it holds up in the code. Re-check it before each release.

## Dependencies

- **Gate:** CI runs `pnpm audit --prod --audit-level=high`, so a high or critical advisory in anything the app ships fails the build. Dev tools are reviewed by hand at each release.
- **Next.js** went from 16.4.2 to **16.4.6** (2026-12-20). That fixes the image-optimizer SVG bypass, the `unstable_cache` and `'use cache'` leaks and the other 16.4.x advisories. 16.5 was skipped because it was days old.
- **Overrides** in `package.json` → `pnpm.overrides` pin patched versions where a parent package still asks for a vulnerable one. Each override stays within the same major version, and the rules tests (which run the Firestore SDK in Node over gRPC) pass with them:

  | Package | Pulled in by | Why it matters here |
  | --- | --- | --- |
  | `@grpc/grpc-js` ≥ 1.14.6 | `firebase`, `firebase-admin` | Only the Node builds use gRPC: the server (Admin SDK) and the rules tests. Browsers use WebChannel. |
  | `websocket-driver` ≥ 0.8.3 | `firebase` (Realtime Database) | The app does not use the Realtime Database. Pinned so the advisory can't apply if it ever does. |
  | `fast-xml-parser` ≥ 5.12.1 | `firebase-admin` → Cloud Storage | The app doesn't call Cloud Storage. |
  | `dompurify` ≥ 3.5.0 | `jspdf` | Only jsPDF's `html()` uses it, and exports never call that (ADR-006). |
  | `cross-spawn` ≥ 7.1.1, `semver` ≥ 7.8.6 / 6.3.2 | ESLint, commitlint, eslint-config-next | Dev tools only. |

- **Accepted (production, moderate):** `glob` and `minimatch` inside `firebase-admin` → `google-gax` → `rimraf`. Fixing them needs new major versions that `rimraf` doesn't support, and the app never passes user input to them.
- **Accepted (dev only):** the Firebase CLI (`firebase-tools` 15, used for the local emulators and for deploying rules from CI) brings in old `tar`, `hono`, `@hono/node-server`, `body-parser`, `ws`, `uuid`, `glob` and `@opentelemetry/core`. The emulators listen only on `127.0.0.1`, and the archives `tar` unpacks are the emulator downloads from Google over HTTPS. The fix is `firebase-tools` 16, a new major version released 2026-12-16. Upgrade to it once it has settled, and re-run `pnpm test:rules` and the Deploy workflow's `firestore` job afterwards.

## Content Security Policy and headers

- The policy in `next.config.ts` is **enforced** (it was report-only before P8-08). Every E2E test fails if the page logs a CSP violation (`e2e/support/test.ts`), so a blocked font, image, connection or frame shows up in CI.
- **Scripts allow `'unsafe-inline'`, not nonces.** Next.js puts inline scripts in every page. A nonce would have to be new on every request, which makes every page render per request and gives up the static landing, help and privacy pages (DESIGN §25). The rest of the policy still holds: scripts come only from this site, Google sign-in and reCAPTCHA; the page can connect only to Firebase, Cloudinary and Google; no plugins (`object-src 'none'`); no `<base>` tricks; forms post only here; nobody may frame the app. React escapes all user text and nothing in `src/` uses `dangerouslySetInnerHTML`. Revisit nonces if the app ever renders user-supplied HTML.
- Images may come from this site, Cloudinary, Google profile pictures and `www.google.com`. The last one is for Firestore: when a request fails it loads a 1-pixel image from there to tell "offline" from "server unreachable". The offline test in `e2e/person.spec.ts` caught it being blocked.
- Builds made for the emulators (`NEXT_PUBLIC_USE_EMULATORS=true`, as in CI) also allow `http://` and `ws://` to the emulator host, and framing the Auth emulator's helper page. Production builds don't.
- Firebase Auth loads Google's `gapi` script from `apis.google.com`, which frames the sign-in helper (`/__/auth` on the app's domain) and reports to `apis.google.com/js/gen_204`; both are allowed. A machine that can't reach `apis.google.com` never runs `gapi`, so these only show up where it can (CI).
- Other headers: HSTS (2 years, subdomains, preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy` that keeps only the camera (for person photos). Firebase's `/__/auth` helper keeps its own headers, because the SDK frames it.

## App Check

- **Server:** `verifyRequest()` checks the `X-Firebase-AppCheck` token on every Route Handler except `/api/health`, and requires it as soon as `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is set (`src/lib/server/auth.ts`).
- **Client:** App Check with reCAPTCHA v3 starts when the site key is present (`src/lib/firebase/client.ts`).
- **Firestore and Auth enforcement** is a switch in the Firebase console, to be pressed after the key is live and the metrics show verified traffic: docs/DEPLOYMENT.md Step 10.

## Security rules

Reviewed line by line against DESIGN §8 (97 rules and emulator tests pass):

- Every read and write of a tree's people, relationships and activity checks the caller's role in the tree. Writes check the tree as it will be after the batch, deletes the tree as it was.
- Each document type has an exact list of allowed fields, with types and sizes. Relationship IDs must match the people they join. Photo IDs must sit in the tree's and person's own Cloudinary folder.
- Every write is stamped with its author and the server time. Activity entries are append-only.
- Owners can't add members (only the server can, through invites, from R3). Editors can change only the tree's name, description, settings, root and count. Members can only remove themselves.
- Merge tickets, rate-limit counters and everything else not listed are closed to clients.
- **Accepted:** the number of people per tree (`personCount` ≤ 5,000) is kept by the app, not counted by the rules, which can't count documents. Custom fields are capped at 20 per person but each field's size is limited only by Firestore's 1 MiB document limit. App Check (above) is what stops scripted abuse of both.

## Route Handlers

Every handler under `src/app/api` (except `/api/health`) calls `verifyRequest()` (ID token with revocation check, plus App Check), reads its body through a Zod schema (`readJson`), and answers errors as `{ error: { code, message } }`. Guests are refused unless a route allows them. Photo signing has a per-user rate limit (60 an hour), and the merge ticket route has its own limit. Tree deletion re-checks that the caller is the owner.

## Secrets

- CI runs **gitleaks** over the whole history on every push (`secrets` job). The full history was clean at this review. The reviewed false positives (empty `CRON_SECRET=` lines in the example env files, also repeated by the PR #2 merge commit) are listed by fingerprint in `.gitleaksignore`. To match CI locally, scan a full clone (`git fetch --unshallow` if needed) with `gitleaks git --log-opts="--all -m" .`; CI's newer git includes merge commits.
- Only `.env.example` and `deploy/env.server.example` are committed, both without values. The Firebase Admin and Cloudinary modules start with `import 'server-only'`, and only `NEXT_PUBLIC_*` values reach the browser.
- Deploy credentials live in GitHub secrets. The service account that deploys the rules can't read data, and the server's account can't change the rules (docs/DEPLOYMENT.md Step 6).
