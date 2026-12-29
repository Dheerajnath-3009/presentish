// Draws the app icon (the face on cobalt) in the sizes needed. Usage: node scripts/icons.mjs PLAYWRIGHT_INDEX CHROME
import fs from 'fs';
const { chromium } = await import(process.argv[2]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#2b3cff" d="M0 0h100v100H0z"/><g transform="translate(15 14.5) scale(.7)"><path d="M50 6C78 6 94 24 94 52S78 95 50 95 6 80 6 52 22 6 50 6z" fill="#ffcb3d"/><path d="M26 47h48" stroke="#14162b" stroke-width="5"/><path d="M27 46h20v7a10 10 0 0 1-20 0zM53 46h20v7a10 10 0 0 1-20 0z" fill="#14162b"/><path d="M38 72q13 10 25-3" fill="none" stroke="#14162b" stroke-width="5" stroke-linecap="round"/></g></svg>`;
fs.writeFileSync('public/icon.svg', svg);
const b = await chromium.launch({ executablePath: process.argv[3] }), p = await b.newPage();
for (const s of [180, 192, 512, 1024]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`); await p.screenshot({ path: `public/icon-${s}.png` }); }
await b.close();
