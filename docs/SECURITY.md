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
