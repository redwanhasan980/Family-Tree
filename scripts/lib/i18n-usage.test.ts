import { describe, expect, it } from 'vitest';

import { isUsed, leafKeys, sourceStrings, unusedKeys } from './i18n-usage';

const messages = {
  common: { save: 'Save', cancel: 'Cancel' },
  person: { title: 'Person', form: { name: 'Name' }, stale: 'Old' },
  settings: { colorBy: { branch: 'Branch', gender: 'Gender' } },
  errors: { network: 'Offline' },
};

describe('leafKeys', () => {
  it('lists every leaf as a path', () => {
    expect(leafKeys({ a: 'x', b: { c: 'y', d: { e: 'z' } } })).toEqual([
      ['a'],
      ['b', 'c'],
      ['b', 'd', 'e'],
    ]);
  });
});

describe('isUsed', () => {
  it('needs the namespace as well as the tail', () => {
    const withNamespace = sourceStrings(["const t = useTranslations('person'); t('title');"]);
    expect(isUsed(['person', 'title'], withNamespace)).toBe(true);
    const withoutNamespace = sourceStrings(["t('title')"]);
    expect(isUsed(['person', 'title'], withoutNamespace)).toBe(false);
  });

  it('accepts the full key with the root translator, in any quotes', () => {
    expect(isUsed(['errors', 'network'], sourceStrings(['t("errors.network")']))).toBe(true);
    expect(isUsed(['errors', 'network'], sourceStrings(['t(`errors.network`)']))).toBe(true);
  });

  it('accepts nested namespaces and dotted tails', () => {
    const strings = sourceStrings(["useTranslations('person'); t('form.name')"]);
    expect(isUsed(['person', 'form', 'name'], strings)).toBe(true);
    const nested = sourceStrings(["useTranslations('person.form'); t('name')"]);
    expect(isUsed(['person', 'form', 'name'], nested)).toBe(true);
  });

  it('expands templates to the keys they can produce', () => {
    const strings = sourceStrings(["useTranslations('settings'); t(`colorBy.${value}`)"]);
    expect(isUsed(['settings', 'colorBy', 'gender'], strings)).toBe(true);
    expect(isUsed(['settings', 'other', 'gender'], strings)).toBe(false);
  });

  it('ignores templates that would match anything, or are prose', () => {
    expect(sourceStrings(['`${a}${b}`']).templates).toEqual([]);
    expect(sourceStrings(['`flex ${gap} items-center`']).templates).toEqual([]);
  });
});

describe('unusedKeys', () => {
  const source = `
    const t = useTranslations('common');
    t('save'); t('cancel');
    const tp = useTranslations('person');
    tp('title'); tp('form.name');
    const ts = useTranslations('settings');
    ts(\`colorBy.\${x}\`);
    root('errors.network');
  `;

  it('reports keys that nothing refers to', () => {
    expect(unusedKeys(messages, [source])).toEqual(['person.stale']);
  });

  it('skips allowed keys and allowed namespaces', () => {
    expect(unusedKeys(messages, [source], ['person.stale'])).toEqual([]);
    expect(unusedKeys(messages, [''], ['common', 'person', 'settings', 'errors'])).toEqual([]);
  });
});
