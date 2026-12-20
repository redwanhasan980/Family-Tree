import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { leafKeys, type MessageTree } from './i18n-usage';

// Bangla copy follows the glossary in SRS Appendix A and the polite "আপনি" (P8-09).
// Each entry is a variant that has crept into Bangla UIs, and the glossary's word for it.
const VARIANTS: [RegExp, string][] = [
  [/মৃত(?!্যু)/, 'প্রয়াত (deceased)'],
  [/পত্নী/, 'স্ত্রী (wife)'],
  [/স্পাউস/, 'জীবনসঙ্গী (spouse)'],
  [/সাইন আপ/, 'অ্যাকাউন্ট খুলুন (sign up)'],
  [/লগইন|লগআউট/, 'লগ ইন / লগ আউট, with a space'],
  [/সেভ/, 'সংরক্ষণ (save)'],
  [/আনডু|রিডু/, 'আগের অবস্থায় ফিরুন / আবার করুন (undo / redo)'],
  [/এক্সপোর্ট/, 'ডাউনলোড (export)'],
  [/সার্চ/, 'খুঁজুন (search)'],
  [/বংশবৃক্ষ|ফ্যামিলি ট্রি/, 'বংশতালিকা (family tree)'],
  [/মেম্বার/, 'সদস্য (member)'],
  [/গেস্ট/, 'অতিথি (guest)'],
  [/ফটো/, 'ছবি (photo)'],
  [/(^|[^\p{L}\p{M}])(তুমি|তোমার|তোমাকে|তুই|তোর)/u, 'the polite আপনি'],
];

const bn = JSON.parse(
  readFileSync(join(process.cwd(), 'messages', 'bn.json'), 'utf8'),
) as MessageTree;

function valueAt(path: string[]): string {
  let node: string | MessageTree = bn;
  for (const key of path) node = (node as MessageTree)[key] as string | MessageTree;
  return node as string;
}

describe('Bangla glossary', () => {
  it('uses the glossary words and the polite form everywhere', () => {
    const problems = leafKeys(bn).flatMap((path) => {
      const text = valueAt(path);
      return VARIANTS.filter(([pattern]) => pattern.test(text)).map(
        ([, want]) => `${path.join('.')}: use ${want} — "${text}"`,
      );
    });
    expect(problems).toEqual([]);
  });

  it('catches a variant', () => {
    expect(VARIANTS.some(([pattern]) => pattern.test('ছবি সেভ করুন'))).toBe(true);
    expect(VARIANTS.some(([pattern]) => pattern.test('মৃত্যু'))).toBe(false);
  });
});
