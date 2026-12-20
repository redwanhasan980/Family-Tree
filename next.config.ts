import createNextIntlPlugin from 'next-intl/plugin';

import packageJson from './package.json' with { type: 'json' };

import type { NextConfig } from 'next';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const isDev = process.env.NODE_ENV !== 'production';
// Builds that talk to the local Emulator Suite (dev, CI's E2E run) must reach it over http.
const emulatorHost = process.env.NEXT_PUBLIC_EMULATOR_HOST || '127.0.0.1';
const emulatorSources =
  isDev || process.env.NEXT_PUBLIC_USE_EMULATORS === 'true'
    ? [`http://${emulatorHost}:*`, `ws://${emulatorHost}:*`, 'ws://localhost:*']
    : [];

/**
 * Content Security Policy (DESIGN §24), enforced since P8-08. Scripts keep
 * 'unsafe-inline' instead of nonces: a nonce would make every page render per request,
 * including the static landing page. React escapes all user text and nothing renders
 * raw HTML, and the other directives (no outside scripts or frames, a fixed list of hosts
 * to connect to, no plugins, no framing) still hold. docs/SECURITY.md has the reasoning.
 */
const csp = [
  "default-src 'self'",
  // apis.google.com: the Auth SDK loads gapi for Google sign-in (popup and redirect).
  `script-src 'self' 'unsafe-inline' https://apis.google.com https://www.google.com https://www.gstatic.com${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // www.google.com: when a request fails, Firestore's connection loads a 1-pixel image from it
  // to tell "offline" from "server unreachable" (seen while offline in the P8-12 walkthrough).
  "img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com https://www.google.com",
  // data: for the fonts embedded in exported pictures (DESIGN §14).
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    'https://*.googleapis.com',
    'https://*.firebaseio.com',
    'https://api.cloudinary.com',
    'https://res.cloudinary.com',
    'https://www.google.com',
    // The Google sign-in helper (gapi) reports its loading to apis.google.com.
    'https://apis.google.com',
    ...emulatorSources,
  ].join(' '),
  // 'self': with the app domain as authDomain, the auth iframe is served from /__/auth (§9.5).
  // Emulator builds frame the Auth emulator's own iframe instead.
  [
    "frame-src 'self' https://*.firebaseapp.com https://www.google.com",
    ...emulatorSources.filter((source) => source.startsWith('http:')),
  ].join(' '),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Camera stays available to this site for taking person photos (MED-01).
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
  { key: 'Content-Security-Policy', value: csp },
];

/**
 * Firebase's sign-in helper, served from the app's own origin so Google redirects keep
 * working in browsers that partition third-party storage (DESIGN §9.5). The handler also
 * reads /__/firebase/init.json. Without a project ID (emulators) there is nothing to proxy.
 */
const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const authHelperRewrites = firebaseProject
  ? ['auth', 'firebase'].map((dir) => ({
      source: `/__/${dir}/:path*`,
      destination: `https://${firebaseProject}.firebaseapp.com/__/${dir}/:path*`,
    }))
  : [];

const nextConfig: NextConfig = {
  // The Docker image runs Next.js as a standalone Node server (DESIGN §27.4).
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  // In the image, Caddy compresses (zstd/gzip) so Node's event loop doesn't have to.
  compress: process.env.BUILD_STANDALONE !== '1',
  reactStrictMode: true,
  poweredByHeader: false,
  // Written into JSON backups (BAK-01), so an import knows which version made them.
  env: { NEXT_PUBLIC_APP_VERSION: packageJson.version },
  // CLAUDE.md is the agent guide; don't let `next dev` add an AGENTS.md to the repo.
  agentRules: false,
  async headers() {
    // /__/ is Firebase's helper, which is framed by the SDK; it keeps Firebase's own headers.
    return [{ source: '/((?!__/).*)', headers: securityHeaders }];
  },
  async rewrites() {
    return authHelperRewrites;
  },
};

export default withNextIntl(nextConfig);
