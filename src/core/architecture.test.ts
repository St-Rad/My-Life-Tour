import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The portability rule is load-bearing: if `core/` stays free of frameworks and
 * DOM globals, the same domain logic runs under a Capacitor web build, a native
 * shell, or a server. A comment saying so decays. This test does not.
 */

const CORE = join(import.meta.dirname, '.');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith('.ts') && !full.endsWith('.test.ts') ? [full] : [];
  });
}

const FORBIDDEN_IMPORTS = [/from ['"]react/, /from ['"]react-dom/, /from ['"]@capacitor/];

/** `document` and `window` are hard-banned. `localStorage` and `indexedDB`
 *  belong to `src/platform/web`. `fetch`, `URL`, and `Blob` are allowed:
 *  they exist in browsers, Node 18+, and React Native. */
const FORBIDDEN_GLOBALS = [
  /\bdocument\./,
  /\bwindow\./,
  /\blocalStorage\b/,
  /\bindexedDB\b/,
  /\bnavigator\./,
];

describe('core stays platform-agnostic', () => {
  const files = sourceFiles(CORE);

  it('finds core source files to check', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files)('%s imports no UI framework', (file) => {
    const contents = readFileSync(file, 'utf8');
    for (const pattern of FORBIDDEN_IMPORTS) {
      expect(contents, `${file} must not import a UI framework`).not.toMatch(pattern);
    }
  });

  it.each(files)('%s touches no platform globals', (file) => {
    // Strip comments so prose explaining the rule does not trip it.
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const pattern of FORBIDDEN_GLOBALS) {
      expect(code, `${file} must not use platform globals`).not.toMatch(pattern);
    }
  });
});
