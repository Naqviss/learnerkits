import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";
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
  return localizedMetadata(locale, "/privacy", `Privacy policy · ${appName}`, `How ${appName} handles your information: no account, no tracking, and your work stays on your device.`, { unlisted: true });
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className={`appScreen ${styles.page}`}>
      <Link className={styles.back} href={`/${locale}/molecule-kit`}><BuilderIcon name="back" />Home</Link>
      <header>
        <h1>Privacy policy</h1>
        <p className={styles.updated}>Last updated {privacyUpdated}</p>
      </header>
      <p className={styles.lead}>{appName} is a chemistry app made by {developerName}. It does not ask who you are, and it does not collect, send or sell any information about you.</p>

      <section>
        <h2>What we collect</h2>
        <p>Nothing. The app has no account or sign-in. It contains no analytics, advertising, crash-reporting or tracking software, and it does not send your activity, your molecules or your device details to us or to anyone else.</p>
      </section>

      <section>
        <h2>What stays on your device</h2>
        <p>To work offline and remember where you left off, the app keeps a few things in its own storage on your phone:</p>
        <ul>
          <li>the molecule you are building, so you can continue later;</li>
          <li>your daily challenge results: streak, best streak and number of correct answers;</li>
          <li>molecules you save, challenges and daily builds you complete, badges, flashcard progress, practice test scores and mistakes, and equations you balance;</li>
          <li>whether the daily reminder is on and at what time;</li>
          <li>display preferences such as theme and motion;</li>
          <li>a short-lived note that the opening animation has played, cleared when the app closes.</li>
        </ul>
        <p>This information never leaves your device. Clearing the app’s storage in Android settings, or uninstalling the app, deletes it.</p>
      </section>

      <section>
        <h2>Files you import or export</h2>
        <p>When you export a molecule, the app writes the file to its temporary cache and opens Android’s share sheet. You choose where it goes, such as a file manager, a cloud drive or a message. That destination’s own privacy policy then applies. When you import, the app reads only the file you pick.</p>
      </section>

      <section>
        <h2>Permissions</h2>
        <p>The app includes Android’s standard internet permission, which the framework it is built on requires. All molecules, models and reference data are bundled with the app, so it works without a connection and makes no requests on your behalf. Links to outside websites open in your browser only when you tap them.</p>
        <p>If you turn on the daily reminder, Android asks for permission to show notifications. The reminder is scheduled on your phone and shown by the phone itself; nothing is sent to a server. The app also asks Android to restore scheduled reminders after the phone restarts. Turning the reminder off cancels them.</p>
        <p>When you share the molecule of the day, Android’s share sheet opens and you choose the app that receives it.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>The app is suitable for students. Because it collects no personal information from anyone, it collects none from children.</p>
      </section>

      <section>
        <h2>The website version</h2>
        <p>This policy is also published at learnerkits.com. When you open a web page, our hosting provider processes standard connection details, such as your IP address, to deliver it. The site’s pages contain no analytics or advertising code.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we will update the date above and the copy in the app. Questions? Email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      </section>
    </main>
  );
}
