/**
 * Fails when messages/bn.json and messages/en.json drift apart: missing or extra keys,
 * different ICU arguments, or invalid ICU syntax (NFR-L10N-01). English is the reference.
 * Also fails on keys that no source file uses (P8-09, heuristic in lib/i18n-usage.ts).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compareMessages, type Messages } from './lib/i18n-compare';
import { unusedKeys } from './lib/i18n-usage';

const load = (locale: string): Messages =>
  JSON.parse(readFileSync(join(process.cwd(), 'messages', `${locale}.json`), 'utf8')) as Messages;

/** App source files, without tests (a key only a test uses is still unused). */
function sources(): string[] {
  return readdirSync(join(process.cwd(), 'src'), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => readFileSync(join(process.cwd(), 'src', file), 'utf8'));
}

/**
 * Keys the heuristic can't see being used. Add an entry only with a reason.
 * (None yet: keep it that way where possible.)
 */
const ALLOWED_UNUSED: string[] = [];

const problems = [
  ...compareMessages(load('en'), load('bn'), 'bn'),
  ...compareMessages(load('en'), load('en'), 'en'), // validates the reference's own ICU syntax
  ...unusedKeys(load('en'), sources(), ALLOWED_UNUSED).map((key) => ({
    key,
    issue: 'not used anywhere in src/ (remove it from both files, or see ALLOWED_UNUSED)',
  })),
];

if (problems.length > 0) {
  console.error(`i18n check failed with ${problems.length} problem(s):`);
  for (const { key, issue } of problems) console.error(`  ${key}: ${issue}`);
  process.exit(1);
}
console.warn('i18n check passed: bn and en messages match, and every key is used.');
