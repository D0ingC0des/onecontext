// Injects the server-rendered page into dist/index.html so crawlers and link previews get real content.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';

const ssr = new URL('../dist-ssr/entry-server.js', import.meta.url);
const { render } = await import(ssr.href);
const file = new URL('../dist/index.html', import.meta.url);
const html = readFileSync(file, 'utf8');
if (!html.includes('<div id="root"></div>')) throw new Error('prerender: empty #root not found');
writeFileSync(file, html.replace('<div id="root"></div>', `<div id="root">${render()}</div>`));
rmSync(new URL('../dist-ssr', import.meta.url), { recursive: true, force: true });
console.log('prerender: dist/index.html written');
