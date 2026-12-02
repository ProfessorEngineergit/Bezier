/**
 * Keeps the app on the design system (docs/design-system.md). Outside `packages/ui/src/system/` it
 * counts what the system replaces:
 *
 * - in CSS: a hex colour, a radius in px, a font size in px (colours and sizes are tokens);
 * - in TSX: a raw `<input>`, `<select>` or `<textarea>` (the system's fields), a `title` attribute
 *   on an element (the system's tooltip, `data-tip`), `role="menu"` (the system's menu).
 *
 * What is still there is listed in `scripts/check-system.allow.json`, per file and rule. A count
 * above its entry fails; so does one below it, so the list is lowered with the code and can only
 * shrink. `--write` rewrites the list from the code after a file was cleaned up, and refuses to
 * raise an entry.
 *
 * Run:  pnpm check:system
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ALLOW = join(ROOT, 'scripts', 'check-system.allow.json');

/** The app's own code. The lessons and Nib packages do not depend on `@bezier/ui`. */
const SCANNED = ['apps/studio/src', 'packages/ui/src'];

/** The system itself, the token sheet, the gallery, and tests are where these may appear. */
const SKIPPED = [
  'packages/ui/src/system/',
  'packages/ui/src/tokens.css',
  'apps/studio/src/system-gallery/',
];

type Rule = 'hex' | 'radius-px' | 'font-px' | 'raw-field' | 'title' | 'role-menu';

const CSS_RULES: [Rule, RegExp][] = [
  ['hex', /#[0-9a-fA-F]{3,8}\b/g],
  ['radius-px', /border(?:-[a-z]+)*-radius\s*:[^;]*\b\d+(?:\.\d+)?px/g],
  ['font-px', /font(?:-size)?\s*:[^;]*\b\d+(?:\.\d+)?px/g],
];

const TSX_RULES: [Rule, RegExp][] = [
  ['raw-field', /<(?:input|select|textarea)\b/g],
  // `title=` on a lowercase element; a component's `title` prop is its own business.
  ['title', /<[a-z][a-z0-9]*\b[^<>]*?\stitle=/gs],
  ['role-menu', /role="menu"/g],
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(path);
    return [path];
  });
}

/** Comments are left out, so a sentence about `#fff` or `<input>` does not count. */
function code(text: string, css: boolean): string {
  const blocks = text.replace(/\/\*[\s\S]*?\*\//g, '');
  return css ? blocks : blocks.replace(/^\s*\/\/.*$/gm, '');
}

export type Counts = Record<string, Partial<Record<Rule, number>>>;

export function count(root = ROOT): Counts {
  const found: Counts = {};
  for (const base of SCANNED) {
    for (const path of files(join(root, base))) {
      const rel = relative(root, path).split(sep).join('/');
      if (SKIPPED.some((skip) => rel.startsWith(skip))) continue;
      if (/\.test\.tsx?$/.test(rel)) continue;
      const ext = extname(rel);
      const rules = ext === '.css' ? CSS_RULES : ext === '.tsx' ? TSX_RULES : null;
      if (rules === null) continue;
      const text = code(readFileSync(path, 'utf8'), ext === '.css');
      for (const [rule, pattern] of rules) {
        const n = text.match(pattern)?.length ?? 0;
        if (n === 0) continue;
        const entry = found[rel] ?? {};
        entry[rule] = n;
        found[rel] = entry;
      }
    }
  }
  return found;
}

function sorted(counts: Counts): Counts {
  return Object.fromEntries(
    Object.keys(counts)
      .sort()
      .map((file) => [file, counts[file] ?? {}]),
  );
}

function main() {
  const now = count();
  if (process.argv.includes('--write')) {
    // Lowering only: a count above the list is fixed in the code, not written down.
    if (existsSync(ALLOW) && !process.argv.includes('--first')) {
      const allowed = JSON.parse(readFileSync(ALLOW, 'utf8')) as Counts;
      const higher = Object.entries(now).flatMap(([file, rules]) =>
        Object.entries(rules)
          .filter(([rule, n]) => (n ?? 0) > (allowed[file]?.[rule as Rule] ?? 0))
          .map(([rule]) => `${file}: ${rule}`),
      );
      if (higher.length > 0) {
        console.error('check:system: the list only gets shorter; use the system here instead:');
        for (const line of higher) console.error(`  ${line}`);
        process.exit(1);
      }
    }
    writeFileSync(ALLOW, `${JSON.stringify(sorted(now), null, 2)}\n`);
    console.log(`check:system: wrote ${relative(ROOT, ALLOW)}`);
    return;
  }
  const allowed = JSON.parse(readFileSync(ALLOW, 'utf8')) as Counts;
  const problems: string[] = [];
  const all = new Set([...Object.keys(now), ...Object.keys(allowed)]);
  for (const file of [...all].sort()) {
    const rules = new Set([
      ...Object.keys(now[file] ?? {}),
      ...Object.keys(allowed[file] ?? {}),
    ]) as Set<Rule>;
    for (const rule of rules) {
      const has = now[file]?.[rule] ?? 0;
      const may = allowed[file]?.[rule] ?? 0;
      if (has > may) problems.push(`${file}: ${String(has)} × ${rule}, at most ${String(may)}`);
      else if (has < may)
        problems.push(`${file}: ${String(has)} × ${rule}, the list says ${String(may)}: lower it`);
    }
  }
  if (problems.length > 0) {
    console.error('check:system: the design system is not followed here (docs/design-system.md):');
    for (const problem of problems) console.error(`  ${problem}`);
    console.error('Use the system part or token. After cleaning up: pnpm check:system --write');
    process.exit(1);
  }
  const total = Object.values(now).reduce(
    (sum, rules) => sum + Object.values(rules).reduce((a, b) => a + (b ?? 0), 0),
    0,
  );
  console.log(`check:system: ok (${String(total)} left on the list)`);
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) main();
