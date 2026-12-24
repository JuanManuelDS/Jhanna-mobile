/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { compileModsAsync } from '@expo/config-plugins/build/plugins/mod-compiler';
import withHistoryBackup from '../plugins/withHistoryBackup';
import { HISTORY_DIR } from '../src/utils/historyFile';
import { AUDIO_DIR } from '../src/utils/audioManifest';

jest.unmock('fs');

let projectRoot;
const res = (name) =>
  fs.readFileSync(path.join(projectRoot, 'android/app/src/main/res/xml', name), 'utf8');

beforeAll(async () => {
  projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jhanna-backup-'));
  const main = path.join(projectRoot, 'android/app/src/main');
  fs.mkdirSync(main, { recursive: true });
  fs.writeFileSync(
    path.join(main, 'AndroidManifest.xml'),
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:name=".MainApplication" android:allowBackup="false"/></manifest>'
  );
  const config = withHistoryBackup({ name: 'x', slug: 'x', _internal: { projectRoot } });
  await compileModsAsync(config, { projectRoot, platforms: ['android'] });
});
afterAll(() => fs.rmSync(projectRoot, { recursive: true, force: true }));

test('the manifest turns backup on and points at rule files that exist', () => {
  const manifest = fs.readFileSync(
    path.join(projectRoot, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  expect(manifest).toContain('android:allowBackup="true"');
  expect(manifest).toContain('android:fullBackupContent="@xml/history_backup_rules"');
  expect(manifest).toContain('android:dataExtractionRules="@xml/history_data_extraction_rules"');
  expect(res('history_backup_rules.xml')).toContain('<full-backup-content>');
  expect(res('history_data_extraction_rules.xml')).toContain('<data-extraction-rules>');
});

test('every backup mode includes both copies of the history and never the audio', () => {
  const rules = res('history_data_extraction_rules.xml');
  const sections = [
    res('history_backup_rules.xml'),
    rules.match(/<cloud-backup>[\s\S]*<\/cloud-backup>/)[0],
    rules.match(/<device-transfer>[\s\S]*<\/device-transfer>/)[0],
  ];
  const historyFolder = HISTORY_DIR.replace('file:///doc/', '').replace('/', '');
  const audioFolder = AUDIO_DIR.replace('file:///doc/', '').replace('/', '');
  for (const s of sections) {
    const includes = [...s.matchAll(/<include domain="(\w+)" path="([^"]+)"\/>/g)].map((m) => [m[1], m[2]]);
    expect(includes).toEqual([
      ['database', '.'],
      ['file', historyFolder],
    ]);
    expect(s).not.toContain(audioFolder);
  }
});

test('the plugin is enabled in app.json', () => {
  expect(require('../app.json').expo.plugins).toContain('./plugins/withHistoryBackup');
});
