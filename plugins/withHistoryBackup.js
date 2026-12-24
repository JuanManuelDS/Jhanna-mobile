const {
  withAndroidManifest,
  withAppDelegate,
  withDangerousMod,
  withInfoPlist,
} = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');
const path = require('path');
const fs = require('fs');

// Android stops backing up an app entirely once its data passes 25 MB, and the
// downloaded meditation audio is ~444 MB. So only the history is listed here:
// anything not included (audio, or any big file added later) stays out.
//   database/.                 → AsyncStorage (sessions, streak, settings)
//   file/meditation-history    → second copy of the history (HISTORY_DIR in src/utils/historyFile.js)
const INCLUDES = [
  '<include domain="database" path="."/>',
  '<include domain="file" path="meditation-history"/>',
];

const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';

function section(name, indent) {
  return [`<${name}>`, ...INCLUDES.map((line) => `  ${line}`), `</${name}>`]
    .map((line) => indent + line)
    .join('\n');
}

// Android 11 and lower.
const FULL_BACKUP_CONTENT = `${HEADER}${section('full-backup-content', '')}\n`;

// Android 12 and higher: cloud backup and phone-to-phone transfer.
const DATA_EXTRACTION_RULES = `${HEADER}<data-extraction-rules>
${section('cloud-backup', '  ')}
${section('device-transfer', '  ')}
</data-extraction-rules>
`;

function withBackupAttributes(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application[0];
    application.$['android:allowBackup'] = 'true';
    application.$['android:fullBackupContent'] = '@xml/history_backup_rules';
    application.$['android:dataExtractionRules'] = '@xml/history_data_extraction_rules';
    return mod;
  });
}

function withBackupRuleFiles(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const xmlDir = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'history_backup_rules.xml'), FULL_BACKUP_CONTENT);
      fs.writeFileSync(
        path.join(xmlDir, 'history_data_extraction_rules.xml'),
        DATA_EXTRACTION_RULES
      );
      return mod;
    },
  ]);
}

// iCloud works the other way round: everything is backed up unless excluded.
// AsyncStorage excludes itself by default, so that is turned off here.
function withAsyncStorageInICloudBackup(config) {
  return withInfoPlist(config, (mod) => {
    mod.modResults.RCTAsyncStorageExcludeFromBackup = false;
    return mod;
  });
}

// The audio (AUDIO_DIR in src/utils/audioManifest.js) can be downloaded again and
// would fill most people's free 5 GB, which stops the backup.
const EXCLUDE_AUDIO_SWIFT = `    if var audioDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?
      .appendingPathComponent("meditation-audio", isDirectory: true) {
      try? FileManager.default.createDirectory(at: audioDir, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try? audioDir.setResourceValues(values)
    }`;

function withAudioOutOfICloudBackup(config) {
  return withAppDelegate(config, (mod) => {
    mod.modResults.contents = mergeContents({
      src: mod.modResults.contents,
      newSrc: EXCLUDE_AUDIO_SWIFT,
      tag: 'jhanna-audio-out-of-backup',
      anchor: /let delegate = ReactNativeDelegate\(\)/,
      offset: 0,
      comment: '//',
    }).contents;
    return mod;
  });
}

module.exports = function withHistoryBackup(config) {
  config = withBackupRuleFiles(withBackupAttributes(config));
  return withAudioOutOfICloudBackup(withAsyncStorageInICloudBackup(config));
};
