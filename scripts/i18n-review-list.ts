/**
 * Writes docs/i18n/fil-review.md: every English string next to its Filipino
 * version, for a native speaker to check before /fil goes live.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/i18n-review-list.ts
 *
 * Strings that are functions are shown with sample values (1 and 3 for
 * numbers, "Bulacan" for names). Components that keep their own {en, fil}
 * text are listed at the end so they are not missed.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { DICTIONARIES } from '@/i18n/dictionaries';

type Node = string | number | boolean | null | undefined | ((...args: never[]) => unknown) | { [k: string]: Node } | Node[];

const SAMPLES: unknown[][] = [[1, 'Bulacan', 'Bulacan'], [3, 'Bulacan', 'Bulacan']];

function show(value: Node): string {
  if (typeof value === 'function') {
    const outs = SAMPLES.map((args) => {
      try {
        return String((value as (...a: unknown[]) => unknown)(...args));
      } catch {
        return '(needs other values)';
      }
    });
    return [...new Set(outs)].join(' / ');
  }
  return String(value);
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function rows(en: Node, fil: Node, key: string, out: string[][]) {
  if (en && typeof en === 'object' && !Array.isArray(en)) {
    for (const k of Object.keys(en)) rows((en as Record<string, Node>)[k], (fil as Record<string, Node>)?.[k], key ? `${key}.${k}` : k, out);
  } else if (Array.isArray(en)) {
    en.forEach((v, i) => rows(v, (fil as Node[])?.[i], `${key}[${i}]`, out));
  } else {
    out.push([key, show(en), show(fil)]);
  }
}

const lines: string[] = [
  '# Filipino wording review',
  '',
  'Written by `scripts/i18n-review-list.ts`; regenerate it after changing a dictionary.',
  '',
  'For the reviewer: check each Filipino line for meaning, tone (plain, respectful, the way people talk about',
  'their barangay\'s roads and bridges) and words people actually use. DPWH document names are kept in English',
  'in brackets because that is what is printed on the PDFs. Mark changes in a copy of this file or as comments;',
  'the site switches to Filipino for everyone only after this review.',
  '',
];
let total = 0;
for (const section of Object.keys(DICTIONARIES.en) as Array<keyof typeof DICTIONARIES.en>) {
  const out: string[][] = [];
  rows(DICTIONARIES.en[section] as Node, DICTIONARIES.fil[section] as Node, '', out);
  total += out.length;
  lines.push(`## ${section} (${out.length})`, '', '| Key | English | Filipino | OK? |', '|---|---|---|---|');
  for (const [k, en, fil] of out) lines.push(`| \`${k}\` | ${cell(en)} | ${cell(fil)} | |`);
  lines.push('');
}

const inline = execSync('git grep -l "fil: {" -- "src/**/*.tsx" "src/**/*.ts"', { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && !f.startsWith('src/i18n/'));
lines.push(
  '## Text kept inside components',
  '',
  'These files hold their own English and Filipino text (an `en: {…}` / `fil: {…}` pair near the top). Review them in the file:',
  '',
  ...inline.map((f) => `- \`${f}\``),
  '',
);

const file = path.join('docs', 'i18n', 'fil-review.md');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, lines.join('\n'));
console.log(`${file}: ${total} strings, ${inline.length} component files`);
