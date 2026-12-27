import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";
import { appName, contactEmail, developerName, privacyUpdated } from "@/lib/app/info";
import styles from "@/components/app/infoPage.module.css";

// Linked from the About sheet and given to Google Play Console as the app's privacy policy URL
// (https://www.learnerkits.com/en/privacy). Keep it true to the code: if the app ever adds analytics,
// ads, accounts or network requests, update this page and the Play Data safety form together.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/privacy", `Privacy policy · ${appName}`, `How ${appName} handles your information: no tracking, sign-in is optional, and your work stays on your device unless you sign in to sync it.`, { unlisted: true });
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className={`appScreen ${styles.page}`}>
      <header>
        <h1>Privacy policy</h1>
        <p className={styles.updated}>Last updated {privacyUpdated}</p>
      </header>
      <p className={styles.lead}>{appName} is a collection of interactive science simulations made by {developerName}. You can use all of it without an account. If you choose to sign in, your missions and measurements are saved to your account so they follow you between devices. We never sell information about you. The app shows ads from Google AdMob.</p>

      <section>
        <h2>What we collect</h2>
        <p>There is no account requirement, and the app contains no analytics, crash-reporting or tracking software of our own. Unless you sign in, we collect nothing; showing ads involves Google, as described below.</p>
        <p>If you tap Sign in with Google, Google tells us your account’s email address and a unique account ID. We use them only to recognise your account and to store your notebook. We do not receive your Google password. We do not see your activity in the simulations, only the notes you choose to write.</p>
      </section>

      <section>
        <h2>What stays on your device</h2>
        <p>To work offline and remember where you left off, the app keeps a few things in its own storage on your phone:</p>
        <ul>
          <li>your favourite simulations and the ones you opened recently;</li>
          <li>your mission answers and measurement notes (also kept in your account if you are signed in), and your progress in the simulations that keep score;</li>
          <li>the molecule you are building in the Molecule Builder, so you can continue later;</li>
          <li>the subjects you chose, your streaks and lesson answers, and your reminder time;</li>
          <li>display preferences such as theme and motion.</li>
        </ul>
        <p>Apart from the notebook of a signed-in account, this information never leaves your device. Clearing the app’s storage in Android settings, or uninstalling the app, deletes it.</p>
      </section>

      <section>
        <h2>Your account and notebook</h2>
        <p>When you are signed in, each mission answer, completed-mission mark and measurement trial you save is sent over an encrypted connection to our account service (Supabase), which stores it against your account ID. It is the same account and notebook you see on the LearnerKits website. Only you can read your notebook; it is protected by access rules in the database. We use it for nothing but showing it back to you.</p>
        <p>Signing out removes the notebook from this device but leaves it in your account. To delete your account and everything saved in it, email {contactEmail} from the address you signed in with, and we will delete it.</p>
      </section>

      <section>
        <h2>Streak leaderboard</h2>
        <p>If you are signed in, finishing a lesson sends the subject, the date and your points to our account service (Supabase), stored against your account ID. Other signed-in users see only a made-up nickname, your streak length and your points, never your name or email. Deleting your account removes them.</p>
      </section>

      <section>
        <h2>Ads</h2>
        <p>When you are online, the app shows a banner ad under the menu bar, and a full-screen ad from Google AdMob between screens or after a lesson, at most once every two minutes. You can also choose to watch a video ad to restore a broken streak. We ask AdMob for child-directed, non-personalised ads rated for general audiences. Google still receives technical details such as your IP address and device information to deliver the ad and prevent fraud; see <a href="https://policies.google.com/technologies/partner-sites">how Google uses this data</a>.</p>
      </section>

      <section>
        <h2>Ad-free subscription</h2>
        <p>You can subscribe to remove ads. Google Play takes the payment and manages the subscription; we never see your card or billing details. The app asks Google Play whether a subscription is active and keeps that yes-or-no answer on your phone. Cancel at any time in Google Play.</p>
      </section>

      <section>
        <h2>Reminders</h2>
        <p>Daily reminders are off until you turn them on. They are created on your phone and nothing is sent to a server.</p>
      </section>

      <section>
        <h2>Files you import or export</h2>
        <p>When you export a molecule or an image, the app writes the file to its temporary cache and opens Android’s share sheet. You choose where it goes, such as a file manager, a cloud drive or a message. That destination’s own privacy policy then applies. When you import, the app reads only the file you pick.</p>
      </section>

      <section>
        <h2>Permissions</h2>
        <p>The app uses the internet permission for signing in, syncing your notebook, the leaderboard and ads. All simulations, models, textures and reference data are bundled with the app, so it works without a connection when you are signed out. Links to outside websites, and Google sign-in, open in your browser.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>The app is suitable for students. Signing in is optional. We do not knowingly collect personal information from children, and a parent or teacher can ask us to delete an account at the address below.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we will update the date above and the copy in the app. Questions? Email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      </section>
    </main>
  );
}
