import { readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { transformAsync } from '@babel/core';
import { parse } from 'acorn';

export async function packageApk(source = 'dist/client', target = 'dist/apk') {
  let html = await readFile(path.join(source, '_shell.html'), 'utf8');
  const modern = JSON.parse(await readFile(path.join(source, 'native-modern-entries.json'), 'utf8'));
  const legacy = JSON.parse(await readFile(path.join(source, 'native-legacy-entries.json'), 'utf8'));
  const scripts = [...html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/g)].map(m => m[1]);
  const entry = modern.find(m => scripts.some(src => src?.endsWith(m.file)));
  const oldEntry = entry && legacy.find(m => m.facade === entry.facade);
  const assets = await readdir(path.join(source, 'assets'));
  const polyfills = assets.find(n => /^polyfills-legacy-.*\.js$/.test(n));
  if (!oldEntry || !polyfills) throw new Error('APK entry/polyfills missing: refusing incomplete packaging');
  // Inline TanStack dehydration scripts run after the language/API polyfills.
  // Module preloads and module bootstrap are replaced by the local SystemJS entry.
  html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>/g, '')
    .replace(/<script\b[^>]*type=["']module["'][^>]*>[\s\S]*?<\/script>/g, '');
  const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const match of inline) {
    if (match[1]?.includes('src=') || !match[2]?.trim()) continue;
    const converted = await transformAsync(match[2], { configFile: false, babelrc: false, presets: [['@babel/preset-env', { targets: { chrome: '51' }, modules: false }]] });
    html = html.replace(match[0], `<script${match[1]}>${converted?.code ?? ''}</script>`);
  }
  html = html.replace('<head>', `<head><script src="/assets/${polyfills}"></script>`)
    .replace('</head>', '<link rel="stylesheet" href="/android-compat.css"></head>')
    .replace('</body>', `<script>System.import('/${oldEntry.file}');</script></body>`);
  if (html.includes('type="module"') || html.includes('/__l5e/')) throw new Error('Remote or module-only bootstrap in APK');
  for (const file of assets.filter(n => /-legacy-.*\.js$/.test(n))) {
    parse(await readFile(path.join(source, 'assets', file), 'utf8'), { ecmaVersion: 2015, sourceType: 'script' });
  }
  await rm(target, { recursive: true, force: true });
  await cp(source, target, { recursive: true });
  await rm(path.join(target, 'sw.js'), { force: true });
  await writeFile(path.join(target, 'index.html'), html);
  await writeFile(path.join(target, '404.html'), html);
  await cp('public/update-webview.html', path.join(target, 'update-webview.html'));
  await cp('public/android-compat.css', path.join(target, 'android-compat.css'));
  for (const route of ['auth', 'auth-callback', 'native-auth-callback', 'chat', 'market', 'upload']) {
    await mkdir(path.join(target, route), { recursive: true });
    await writeFile(path.join(target, route, 'index.html'), html);
  }
  console.log(`Packaged local SPA, ${assets.length} assets and verified legacy JavaScript syntax.`);
}
if (process.argv[1]?.endsWith('package-apk.mjs')) await packageApk();
