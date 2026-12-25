# Android releases

Finished Android builds are kept here, one folder per app. The APK and AAB files are git-ignored, only these READMEs are tracked.

| App | Git branch | App ID | Folder |
| --- | --- | --- | --- |
| LearnerKits (all simulations) | `android-simulation` | `com.learnerkits.app` | [learnerkits-simulations/](learnerkits-simulations/) |
| Molecule Kit | `android-moleculer-kit` | `com.learnerkits.moleculekit` | [molecule-kit/](molecule-kit/) |

Each app folder has:

- `apk/`: APK files to install on a phone for testing (sideloading).
- `bundle/`: AAB files (Android App Bundles) to upload to Google Play.

Name every file `<app>-<versionName>-code<versionCode>.apk` or `.aab`, for example `molecule-kit-1.0-code2.aab`, so you can tell builds apart.

## One-time setup (both apps)

1. Install Node.js, JDK 21 and the Android SDK with platform 36. On this Mac they are already in `~/android-dev`.
2. Set these two variables in the terminal before every build:

   ```sh
   export JAVA_HOME=~/android-dev/jdk-21.0.13.1+2/Contents/Home
   export ANDROID_HOME=~/android-dev/sdk
   ```

3. For Google Play uploads, the app needs its upload key: `android/keystore.properties` plus the `.jks` file it names. Both are git-ignored. Keep a backup of them outside this folder: without them you cannot publish updates to the same Play listing.

## Important: both apps share the `android/` folder

Both branches build from the same `android/` folder at the repository root, but each app needs its own Android project there.

- **Molecule Kit:** the `android-moleculer-kit` branch keeps its Android project in git, so checking out that branch restores it.
- **LearnerKits:** the `android-simulation` branch git-ignores `android/`, so its project exists only on this computer.

Before you build, check that `android/` belongs to the app you're building. Open `capacitor.config.ts` and look at `appId`. Then check that `applicationId` in `android/app/build.gradle` matches it. See each app's README for details.
