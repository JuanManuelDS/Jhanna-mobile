/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { compileModsAsync } from '@expo/config-plugins/build/plugins/mod-compiler';
import withHistoryBackup from '../plugins/withHistoryBackup';
import withIosBells from '../plugins/withIosBells';
import withIosPodTargets from '../plugins/withIosPodTargets';
import withIosScenes from '../plugins/withIosScenes';
import { BELL_NAMES, NONE_BELL } from '../src/utils/bells';
import { AUDIO_DIR } from '../src/utils/audioManifest';

jest.unmock('fs');

const appRoot = path.join(__dirname, '..');
const template = path.join(appRoot, 'node_modules/expo/template.tgz');
const appJson = require('../app.json').expo;

let projectRoot;
const ios = (name) => path.join(projectRoot, 'ios/HelloWorld', name);

async function prebuild() {
  let config = { name: 'HelloWorld', slug: 'x', _internal: { projectRoot } };
  config = withIosScenes(withIosPodTargets(withIosBells(withHistoryBackup(config))));
  await compileModsAsync(config, { projectRoot, platforms: ['ios'] });
}

beforeAll(async () => {
  expect(fs.existsSync(template)).toBe(true);
  projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jhanna-ios-'));
  require('child_process').execFileSync('tar', [
    'xzf', template, '-C', projectRoot, '--strip-components=1', 'package/ios',
  ]);
  fs.cpSync(path.join(appRoot, 'assets/bells'), path.join(projectRoot, 'assets/bells'), {
    recursive: true,
  });
  await prebuild();
  await prebuild(); // `expo run:ios` may run the plugins again on the same folder
});
afterAll(() => fs.rmSync(projectRoot, { recursive: true, force: true }));

test('AsyncStorage, which holds the sessions, is part of the iCloud backup', () => {
  expect(fs.readFileSync(ios('Info.plist'), 'utf8')).toMatch(
    /<key>RCTAsyncStorageExcludeFromBackup<\/key>\s*<false\/>/
  );
});

test('only the audio folder is left out of the iCloud backup, before the app starts', () => {
  const swift = fs.readFileSync(ios('AppDelegate.swift'), 'utf8');
  const folder = AUDIO_DIR.replace('file:///doc/', '').replace('/', '');
  expect(swift.match(/appendingPathComponent\("([^"]+)"/g)).toEqual([
    `appendingPathComponent("${folder}"`,
  ]);
  expect(swift.match(/isExcludedFromBackup = true/g)).toHaveLength(1);
  expect(swift.indexOf('isExcludedFromBackup')).toBeLessThan(
    swift.indexOf('ReactNativeDelegate()')
  );
});

test('every bell has a notification sound that iOS accepts, once in the app bundle', () => {
  const project = fs.readFileSync(
    path.join(projectRoot, 'ios/HelloWorld.xcodeproj/project.pbxproj'),
    'utf8'
  );
  for (const name of BELL_NAMES.filter((n) => n !== NONE_BELL)) {
    const file = `${name.toLowerCase()}.wav`;
    const wav = fs.readFileSync(ios(file));
    expect(wav.toString('latin1', 0, 4)).toBe('RIFF');
    const bytesPerSecond = wav.readUInt32LE(28);
    expect(wav.length / bytesPerSecond).toBeLessThan(30);
    expect(project.match(new RegExp(`${file} in Resources \\*/ = `, 'g'))).toHaveLength(1);
  }
});

test('libraries made for an iOS too old for Xcode are raised, once, after installing', () => {
  const podfile = fs.readFileSync(path.join(projectRoot, 'ios/Podfile'), 'utf8');
  expect(podfile.match(/\['IPHONEOS_DEPLOYMENT_TARGET'\] = app_minimum/g)).toHaveLength(1);
  expect(podfile.indexOf('app_minimum')).toBeGreaterThan(podfile.indexOf('post_install do'));
});

test('the app opens on iOS 27: React Native starts once, in the scene delegate', () => {
  const swift = fs.readFileSync(ios('AppDelegate.swift'), 'utf8');
  expect(swift.match(/startReactNative\(/g)).toHaveLength(1);
  expect(swift.match(/class SceneDelegate/g)).toHaveLength(1);
  expect(swift.indexOf('startReactNative(')).toBeGreaterThan(swift.indexOf('class SceneDelegate'));
  // A scene that comes back keeps the running app, and the session in it.
  expect(swift.indexOf('if let running = appDelegate.window')).toBeLessThan(
    swift.indexOf('startReactNative(')
  );
  expect(fs.readFileSync(ios('Info.plist'), 'utf8')).toMatch(
    /<key>UISceneDelegateClassName<\/key>\s*<string>\$\(PRODUCT_MODULE_NAME\)\.SceneDelegate</
  );
});

// Without this, iOS says that the phone is in English whatever its language.
test('app.json declares both languages, so the first open starts on the phone\'s', () => {
  expect(appJson.ios.infoPlist.CFBundleLocalizations).toEqual(['en', 'es']);
});

test('app.json lets audio play with the screen locked and enables the plugins', () => {
  expect(appJson.ios.infoPlist.UIBackgroundModes).toEqual(['audio']);
  expect(appJson.ios.bundleIdentifier).toBeTruthy();
  expect(appJson.plugins).toContain('./plugins/withIosBells');
  expect(appJson.plugins).toContain('./plugins/withIosPodTargets');
  expect(appJson.plugins).toContain('./plugins/withIosScenes');
});
