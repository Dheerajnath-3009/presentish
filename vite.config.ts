import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

const { name } = JSON.parse(readFileSync('app.config.json', 'utf8')) as { name: string };
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

/** Puts the app's name in the page, and writes the manifest and the offline worker with the list of built files. */
const homeScreenApp = (): Plugin => {
  let out = 'docs';
  return {
    name: 'home-screen-app',
    configResolved: (c) => { out = c.build.outDir; },
    transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', name),
    closeBundle() {
      const icon = (s: number, purpose: string) => ({ src: `./icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose });
      writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify({
        id: './', name, short_name: name, description: 'College attendance, offline.', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#2b3cff', theme_color: '#2b3cff', icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
      }));
      const files = walk(out).map((f) => relative(out, f)).filter((f) => f !== 'sw.js' && f !== 'icon-1024.png' && f !== '.nojekyll').sort();
      const src = readFileSync('src/sw.js', 'utf8');
      const hash = createHash('sha256').update(src);
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      writeFileSync(join(out, 'sw.js'), src.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace("['__FILES__']", JSON.stringify(files.map((f) => (f === 'index.html' ? './' : `./${f}`)))));
    },
  };
};
export default defineConfig({ plugins: [preact(), homeScreenApp()], base: './', build: { target: 'safari16', assetsInlineLimit: 0, outDir: 'docs' } });
