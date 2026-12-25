import version from "@/app-version.json";

// One source for the app's identity. app-version.json is also read by android/app/build.gradle,
// so the version shown in the About sheet always matches the build Google Play receives.
export const appName = "Molecule Kit";
export const appVersion = version.versionName;
export const developerName = "LearnerKits";
export const contactEmail = "contactus@learnerkits.com";
// Change this date whenever the privacy policy text changes.
export const privacyUpdated = "24 December 2026";
