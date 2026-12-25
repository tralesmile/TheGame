# Building and publishing

Every push to `main` runs the tests and builds both apps on GitHub. Results appear in the **Actions** tab and in the **latest** release.

## Android

- **Fastest:** install `Embercrown.apk` from the latest release.
- **Yourself:** install [Android Studio](https://developer.android.com/studio) (2025.2.1 or newer), then `npm install` and `npm run android`, and press Run.
- **Google Play:** create your own signing key in Android Studio (Build → Generate Signed Bundle), upload the `.aab` in the [Play Console](https://play.google.com/console) (one-time registration fee). Raise `versionCode` in `android/app/build.gradle` for every upload. Keep the key safe: it cannot be replaced easily.

The APK in the release is signed with a shared test key. It is for trying the game, not for the store.

## iPhone and iPad

You need a Mac with Xcode 26 or newer.

1. `npm install`, then `npm run ios`.
2. In Xcode choose the **App** target → Signing & Capabilities → pick your Apple ID team. If the name is taken, change the bundle identifier.
3. Connect your iPhone, press Run. A free Apple ID works for 7 days at a time.

**App Store:** needs the paid Apple Developer Program. Product → Archive → Distribute App.

`Embercrown-unsigned.ipa` in the release proves the iOS build works, but an iPhone will not install it until it is signed.

## Before you publish

- Change the app ID `com.tralesmile.embercrown` in `capacitor.config.json`, `android/app/build.gradle` and Xcode if you want another one. It cannot change after release.
- Check that the name "Embercrown" is free in your countries.
- Both stores ask for a privacy policy. The game collects nothing and contacts no server, so it can be short.
- Test on real phones, old and new.
