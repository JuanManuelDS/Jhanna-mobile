const { withDangerousMod, withXcodeProject, IOSConfig } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

// iOS plays a notification sound only if it is a WAV, AIFF or CAF of at most 30
// seconds inside the app; otherwise it uses the default sound. assets/bells/ios
// holds copies of the bells that meet that.
const SOUNDS_DIR = 'assets/bells/ios';
const SOUND_FILES = ['aguda.wav', 'grave.wav', 'larga.wav', 'media.wav', 'suave.wav'];

function withSoundFiles(config) {
  return withDangerousMod(config, [
    'ios',
    (mod) => {
      const { projectRoot, platformProjectRoot, projectName } = mod.modRequest;
      for (const file of SOUND_FILES) {
        fs.copyFileSync(
          path.join(projectRoot, SOUNDS_DIR, file),
          path.join(platformProjectRoot, projectName, file)
        );
      }
      return mod;
    },
  ]);
}

function withSoundResources(config) {
  return withXcodeProject(config, (mod) => {
    const { projectName } = mod.modRequest;
    for (const file of SOUND_FILES) {
      const filepath = `${projectName}/${file}`;
      if (mod.modResults.hasFile(filepath)) continue;
      mod.modResults = IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath,
        groupName: projectName,
        project: mod.modResults,
        isBuildFile: true,
      });
    }
    return mod;
  });
}

module.exports = function withIosBells(config) {
  return withSoundResources(withSoundFiles(config));
};
