const { withAppDelegate, withInfoPlist } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

// Built with Xcode 27, an app only opens if it uses scenes, which Expo generates
// from SDK 58. Until then, this moves the start of React Native from the app
// delegate to a scene delegate. Remove it when updating to SDK 58 or later.
const START_IN_APP_DELEGATE = `#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif
`;

const SCENE_DELEGATE = `class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }

    // iOS can drop the scene of an app that is still running and connect a new one.
    // Starting React Native again would lose the session in progress, so keep its window.
    if let running = appDelegate.window {
      running.windowScene = windowScene
      window = running
      running.makeKeyAndVisible()
      return
    }

    let newWindow = UIWindow(windowScene: windowScene)
    window = newWindow
    appDelegate.window = newWindow
    appDelegate.reactNativeFactory?.startReactNative(
      withModuleName: "main",
      in: newWindow,
      launchOptions: nil)
  }
}
`;

function withSceneManifest(config) {
  return withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return mod;
  });
}

function withSceneDelegate(config) {
  return withAppDelegate(config, (mod) => {
    const withoutStart = mod.modResults.contents.replace(START_IN_APP_DELEGATE, '');
    if (withoutStart.includes('factory.startReactNative(')) {
      throw new Error('withIosScenes: AppDelegate.swift has changed, update START_IN_APP_DELEGATE');
    }
    mod.modResults.contents = mergeContents({
      src: withoutStart,
      newSrc: SCENE_DELEGATE,
      tag: 'jhanna-scene-delegate',
      anchor: /^class ReactNativeDelegate/,
      offset: 0,
      comment: '//',
    }).contents;
    return mod;
  });
}

module.exports = function withIosScenes(config) {
  return withSceneDelegate(withSceneManifest(config));
};
