// Renderuje ikony PNG z public/icon.svg. Uruchom: node scripts/icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('public/icon.svg', 'utf8');
const square = svg.replace('rx="112"', 'rx="0"');
const browser = await chromium.launch();
for (const [name, size, src, scale] of [
  ['icon-192.png', 192, svg, 1], ['icon-512.png', 512, svg, 1], ['apple-touch-icon.png', 180, square, 1], ['icon-maskable-512.png', 512, square, 1],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size * scale}px;height:${size * scale}px}</style>${src}`);
  writeFileSync(`public/${name}`, await page.screenshot({ omitBackground: true }));
}
await browser.close();
