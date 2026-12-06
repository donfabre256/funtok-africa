import { compileAndroidCss } from './android-css.mjs';

export function apkCompatibilityPlugin() {
  return {
    name: 'funtok-apk-compatibility', enforce: 'post',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/default-entry/client.tsx')) {
        return { code: `import '/src/lib/android-runtime';\n${code}`, map: null };
      }
    },
    async generateBundle(_options, bundle) {
      if (this.environment?.name !== 'client') return;
      const entries = [];
      for (const asset of Object.values(bundle)) {
        if (asset.type === 'asset' && asset.fileName.endsWith('.css')) {
          asset.source = await compileAndroidCss(String(asset.source));
        }
        if (asset.type === 'chunk' && asset.isEntry) entries.push({ file: asset.fileName, facade: asset.facadeModuleId, name: asset.name });
      }
      this.emitFile({ type: 'asset', fileName: _options.format === 'system' ? 'native-legacy-entries.json' : 'native-modern-entries.json', source: JSON.stringify(entries) });
    },
  };
}
