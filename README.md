# Molecule Kit

An offline Android chemistry app with an interactive 3D home screen, a molecule builder, a geometry lab, and a searchable VSEPR reference.

## Build the Android APK

Install Node.js, JDK 21, and the Android SDK with platform 36. Gradle downloads missing build tools. Set `JAVA_HOME` and `ANDROID_HOME` to those installations.

```sh
npm ci
npm run android:apk
```

Install `android/app/build/outputs/apk/optimized/app-optimized.apk` on an Android device, or run it from Android Studio. This optimized APK uses the local debug signing key for sideloading. The app bundles its models locally. The builder saves work on the device and uses Android's share sheet for file exports.

## Development

- `NEXT_PUBLIC_APP_TARGET=android npm run dev` previews the Android layout in a browser.
- `npm run android:sync` rebuilds and copies the bundled assets into the Android project.
- `npm test` runs the molecule builder and reference tests.
