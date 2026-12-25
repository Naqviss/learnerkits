# Molecule Kit: build the APK and bundle

- **Branch:** `android-moleculer-kit`
- **App ID:** `com.learnerkits.moleculekit`
- **Version:** set in `app-version.json` at the repository root

Do the one-time setup in [../README.md](../README.md) first.

## 1. Switch to the branch and install

```sh
git checkout android-moleculer-kit
npm ci
export JAVA_HOME=~/android-dev/jdk-21.0.13.1+2/Contents/Home
export ANDROID_HOME=~/android-dev/sdk
```

## 2. Raise the version (Google Play uploads only)

Edit `app-version.json`. Raise `versionCode` by one for every Play upload, for example 2 → 3, and change `versionName` when users should see a new version, for example `1.1`. Don't edit the version lines in `android/app/build.gradle`: they read this file.

## 3. Build the APK for testing

```sh
npm run android:apk
mkdir -p android-releases/molecule-kit/apk
cp android/app/build/outputs/apk/optimized/app-optimized.apk android-releases/molecule-kit/apk/molecule-kit-<versionName>-code<versionCode>.apk
```

This APK is signed with the local debug key. Install it on a phone by USB with `adb install -r <file>`, or by copying the file to the phone. Don't upload it to Google Play.

## 4. Build the bundle for Google Play

Check that `android/keystore.properties` and `android/molecule-kit-upload.jks` are present. Without them the bundle is unsigned and Play rejects it.

```sh
npm run android:bundle
mkdir -p android-releases/molecule-kit/bundle
cp android/app/build/outputs/bundle/release/app-release.aab android-releases/molecule-kit/bundle/molecule-kit-<versionName>-code<versionCode>.aab
```

In Play Console, upload the `.aab` under Test and release → Production (or a testing track) → Create new release.

## If something goes wrong

- **"SDK location not found":** `ANDROID_HOME` isn't set in this terminal, or `android/local.properties` is missing. Set the variable and try again.
- **"Version code has already been used":** raise `versionCode` in `app-version.json` and rebuild.
- **The app shows LearnerKits instead of Molecule Kit:** `android/` was left over from the other app. Run `git checkout android-moleculer-kit -- android` to restore this app's Android project, then build again.
