/**
 * Finds message keys that no source file refers to (P8-09). It reads the code as text,
 * so it is a heuristic tuned to how this app uses next-intl:
 *
 * - `t('a.b')` after `useTranslations('ns')` counts for `ns.a.b`: the key's tail must be
 *   a string in the code, and the rest of the key (the namespace) a string too.
 * - `t('ns.a.b')` with `useTranslations()` counts for `ns.a.b` (the full key is a string).
 * - A template such as `` t(`colorByOptions.${value}`) `` counts for every key it can
 *   produce, here `ns.colorByOptions.*`.
 *
 * It errs towards "used": a key whose tail is a common word may hide a stale key, but a
 * key it reports as unused really appears nowhere.
 */

export type MessageTree = { [key: string]: string | MessageTree };

/** Every leaf key, as its path of segments. */
export function leafKeys(messages: MessageTree, prefix: string[] = []): string[][] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [[...prefix, key]] : leafKeys(value, [...prefix, key]),
  );
}

export interface SourceStrings {
  /** Plain string literals. */
  literals: Set<string>;
  /** Template literals with substitutions, as anchored patterns. */
  templates: RegExp[];
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Collects the string literals and template literals of source files. */
export function sourceStrings(sources: readonly string[]): SourceStrings {
  const literals = new Set<string>();
  const templates: RegExp[] = [];
  for (const source of sources) {
    for (const match of source.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
      literals.add(match[1] ?? match[2] ?? '');
    }
    for (const match of source.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
      const body = match[1] ?? '';
      if (!body.includes('${')) {
        literals.add(body);
        continue;
      }
      // Static parts around each ${…}; nested braces inside substitutions are rare here.
      const parts = body.split(/\$\{[^}]*\}/);
      // Templates with almost no fixed text would match every key; skip them.
      if (parts.join('').replace(/[^A-Za-z]/g, '').length < 2) continue;
      if (/\s/.test(parts.join(''))) continue; // prose or class names, not a key
      templates.push(new RegExp(`^${parts.map(escape).join('[\\w.-]+')}$`));
    }
  }
  return { literals, templates };
}

function mentioned(text: string, strings: SourceStrings): boolean {
  return strings.literals.has(text) || strings.templates.some((pattern) => pattern.test(text));
}

/** Whether some tail of the key is in the code, with the rest of the key as a namespace. */
export function isUsed(path: readonly string[], strings: SourceStrings): boolean {
  for (let start = 0; start < path.length; start++) {
    const tail = path.slice(start).join('.');
    if (!mentioned(tail, strings)) continue;
    if (start === 0) return true;
    if (strings.literals.has(path.slice(0, start).join('.'))) return true;
  }
  return false;
}

/** Keys (dotted) that the sources never refer to, minus the ones allowed explicitly. */
export function unusedKeys(
  messages: MessageTree,
  sources: readonly string[],
  allowed: readonly string[] = [],
): string[] {
  const strings = sourceStrings(sources);
  const allow = (key: string) =>
    allowed.some((entry) => key === entry || key.startsWith(`${entry}.`));
  return leafKeys(messages)
    .filter((path) => !isUsed(path, strings))
    .map((path) => path.join('.'))
    .filter((key) => !allow(key));
}
