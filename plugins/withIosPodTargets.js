const { withPodfile } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

// Some libraries ask for an iOS older than Xcode 27 can build for (15.0), which
// stops the build. This raises those to the app's own minimum.
const RAISE_TARGETS = `    app_minimum = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |pod_target|
      pod_target.build_configurations.each do |pod_config|
        pod_minimum = pod_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        next if pod_minimum.nil? || Gem::Version.new(pod_minimum) >= Gem::Version.new(app_minimum)
        pod_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = app_minimum
      end
    end`;

module.exports = function withIosPodTargets(config) {
  return withPodfile(config, (mod) => {
    mod.modResults.contents = mergeContents({
      src: mod.modResults.contents,
      newSrc: RAISE_TARGETS,
      tag: 'jhanna-pod-targets',
      anchor: /post_install do \|installer\|/,
      offset: 1,
      comment: '#',
    }).contents;
    return mod;
  });
};
