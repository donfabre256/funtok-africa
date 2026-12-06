import { readFile, writeFile } from 'node:fs/promises';
import { transformAsync } from '@babel/core';
import { parse } from 'acorn';

export function androidVariables(source) {
  if (!/minSdkVersion\s*=\s*\d+/.test(source)) throw new Error('Android minimum SDK setting not found');
  return source.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 24');
}
export function androidBridgeSource(source) {
  const pattern = /MINIMUM_ANDROID_WEBVIEW_VERSION = (?:55|51);/;
  if (!pattern.test(source)) throw new Error('Capacitor bridge changed: review compatibility before building');
  return source.replace(pattern, 'MINIMUM_ANDROID_WEBVIEW_VERSION = 51;');
}
export async function prepareAndroid() {
  // Lower the native guard only together with a transpiled bridge and APK bundle.
  // This is a reproducible local build patch, not a runtime update bypass.
  const javaPath = 'node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/Bridge.java';
  await writeFile(javaPath, androidBridgeSource(await readFile(javaPath, 'utf8')));
  const bridgePath = 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js';
  const converted = await transformAsync(await readFile(bridgePath, 'utf8'), {
    babelrc: false, configFile: false, presets: [['@babel/preset-env', { targets: { chrome: '51' }, modules: false }]],
  });
  if (!converted?.code) throw new Error('Native bridge transpilation failed');
  parse(converted.code, { ecmaVersion: 2015, sourceType: 'script' });
  await writeFile(bridgePath, converted.code);
  const variables = 'android/variables.gradle';
  await writeFile(variables, androidVariables(await readFile(variables, 'utf8')));
  console.log('Prepared API 24+ Android platform and Chrome 51 native bridge.');
}
if (process.argv[1]?.endsWith('prepare-android.mjs')) await prepareAndroid();
