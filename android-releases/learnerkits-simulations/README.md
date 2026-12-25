# LearnerKits (simulations): build the APK and bundle

- **Branch:** `android-simulation`
- **App ID:** `com.learnerkits.app`
- **App name:** LearnerKits
- **Contents:** all 105 simulations, offline
- **Version:** set in `app-version.json` at the repository root

Do the one-time setup in [../README.md](../README.md) first.

## 1. Switch to the branch and install

```sh
git checkout android-simulation
npm ci
export JAVA_HOME=~/android-dev/jdk-21.0.13.1+2/Contents/Home
export ANDROID_HOME=~/android-dev/sdk
```

## 2. Check the Android project

This branch git-ignores `android/`, so the project lives only on this computer. Before building, check that `android/app/build.gradle` contains `applicationId "com.learnerkits.app"`.

If `android/` is missing or belongs to Molecule Kit, rebuild it:

1. Copy Molecule Kit's project: `git checkout android-moleculer-kit -- android`, then `git reset android` so git stops tracking it on this branch.
2. Rename it in `android/app/build.gradle`: set `namespace` and `applicationId` to `com.learnerkits.app`.
3. Move `MainActivity.java` to `android/app/src/main/java/com/learnerkits/app/`, and change its `package` line to `com.learnerkits.app`.
4. In `android/app/src/main/res/values/strings.xml`, set `app_name` and `title_activity_main` to `LearnerKits`, and `package_name` and `custom_url_scheme` to `com.learnerkits.app`.
5. Run `npm run android:sync`.

## 3. Raise the version (Google Play uploads only)

Edit `app-version.json`. Raise `versionCode` by one for every Play upload, and change `versionName` when users should see a new version.

## 4. Build the APK for testing

```sh
npm run android:apk
mkdir -p android-releases/learnerkits-simulations/apk
cp android/app/build/outputs/apk/optimized/app-optimized.apk android-releases/learnerkits-simulations/apk/learnerkits-<versionName>-code<versionCode>.apk
```

This APK is signed with the local debug key. Install it with `adb install -r <file>`, or copy it to the phone. Don't upload it to Google Play.

## 5. Build the bundle for Google Play

Play needs the bundle signed with this app's own upload key, set in `android/keystore.properties`. Create a separate upload key for LearnerKits rather than reusing Molecule Kit's, and back it up:

```sh
keytool -genkeypair -v -keystore android/learnerkits-upload.jks -alias learnerkits -keyalg RSA -keysize 2048 -validity 10000
```

Then point `storeFile`, `storePassword`, `keyAlias` and `keyPassword` in `android/keystore.properties` at it, and build:

```sh
npm run android:bundle
mkdir -p android-releases/learnerkits-simulations/bundle
cp android/app/build/outputs/bundle/release/app-release.aab android-releases/learnerkits-simulations/bundle/learnerkits-<versionName>-code<versionCode>.aab
```

Upload the `.aab` in Play Console under Test and release → Create new release.

## Before the first Play submission

Play Console needs a public privacy policy URL for this app. `learnerkits.com/en/privacy` is the website's policy, so publish one that describes the app.
