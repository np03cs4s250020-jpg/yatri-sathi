import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Reads the colour tokens from index.css and checks WCAG AA contrast (4.5:1 for normal text).
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, hex]) => [name, hex]),
);
tokens.white = '#ffffff';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [text, background] pairs the components actually use
const PAIRS = [
  ['white', 'laliguras'], // primary button
  ['white', 'laliguras-dark'], // primary button hover
  ['white', 'midnight'], // dark button, dark sections
  ['white', 'midnight-2'], // active side-menu link
  ['white', 'glacier'], // avatar initials
  ['midnight', 'marigold'], // festival button, step number
  ['midnight', 'white'], // body text
  ['midnight', 'mist'], // text on panels
  ['midnight', 'marigold-tint'], // Sathi's speech bubble
  ['slate', 'white'], // secondary text
  ['slate', 'mist'], // secondary text on panels
  ['ink-2', 'marigold-tint'], // body text on cream
  ['marigold-text', 'marigold-tint'], // festival tag
  ['glacier-text', 'glacier-tint'], // verified tag, two-step icon
  ['success', 'success-tint'], // success tag and alert
  ['success', 'white'],
  ['warning-text', 'warning-tint'], // warning tag and alert
  ['warning', 'white'],
  ['warning', 'mist'],
  ['error', 'error-tint'], // error tag and alert
  ['error', 'white'],
  ['marigold', 'midnight'], // labels on dark
  ['line-strong', 'midnight'], // footer and side-menu links
  ['on-dark-muted', 'midnight'], // secondary text on dark
  ['on-dark-muted', 'midnight-2'],
];

describe('colour tokens meet WCAG AA contrast', () => {
  it.each(PAIRS)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(tokens[fg]).toBeDefined();
    expect(tokens[bg]).toBeDefined();
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });
});
