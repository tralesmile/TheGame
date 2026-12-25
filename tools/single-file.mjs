// Packs the whole game into one HTML file that runs offline in any browser: npm run single
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path';
await build({ logLevel: 'error', build: { outDir: '.single', emptyOutDir: true, assetsInlineLimit: 1e8, rollupOptions: { output: { codeSplitting: false } } } });
const D = '.single/', A = D + 'assets/', js = fs.readdirSync(A).filter(f => f.endsWith('.js')), css = fs.readdirSync(A).find(f => f.endsWith('.css')); if (js.length !== 1) throw new Error('expected one script, got ' + js);
const pack = {}; for (const d of ['models', 'art']) for (const f of fs.readdirSync(path.join('public', d))) pack[`${d}/${f}`] = fs.readFileSync(path.join('public', d, f)).toString('base64');
let h = fs.readFileSync('index.html', 'utf8').replace(/<link rel="icon"[^\n]*\n/, () => `<link rel="icon" href="data:image/png;base64,${fs.readFileSync('public/icon-192.png').toString('base64')}">\n<style>${fs.readFileSync(A + css, 'utf8')}</style>\n`);
h = h.replace(/<script type="module"[^\n]*\n/, () => `<script>window.__PACK=${JSON.stringify(pack)}</script>\n<script type="module">${fs.readFileSync(A + js[0], 'utf8').replace(/<\/script/gi, '<\\/script')}</script>\n`);
fs.mkdirSync('single', { recursive: true }); fs.writeFileSync('single/index.html', h); fs.rmSync(D, { recursive: true }); console.log('single/index.html', (h.length / 1048576).toFixed(1) + ' MB');
