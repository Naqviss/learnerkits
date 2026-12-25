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
// accounts or other network requests, update this page and the Play Data safety form together.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/privacy", `Privacy policy · ${appName}`, `How ${appName} handles your information: no account, your work stays on your device, and the ads and optional Remove ads purchase.`, { unlisted: true });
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
      <p className={styles.lead}>{appName} is a chemistry app made by {developerName}. It does not ask who you are, and we do not collect, send or sell any information about you. The app is free and shows ads through Google AdMob; those are described below.</p>

      <section>
        <h2>What we collect</h2>
        <p>Nothing. The app has no account or sign-in. It contains no analytics, crash-reporting or tracking software of ours, and it does not send your activity, your molecules or your device details to us. The only outside services it uses are Google AdMob for ads and Google Play for the optional purchase, both described below.</p>
      </section>

      <section>
        <h2>Ads</h2>
        <p>The app shows banner ads and occasional full-screen ads, supplied by Google AdMob. Because the app is made for students, including children, we tell Google to treat it as child-directed and to serve non-personalised ads with a General audience rating. That limits what Google collects and prevents ad personalisation and interest-based advertising.</p>
        <p>To show and measure ads, Google may still process technical data from your device, such as its IP address, device and app details and, where the law allows, an advertising identifier. Google acts as an independent controller of that data under its own policies: <a href="https://policies.google.com/technologies/ads">how Google uses data in ads</a> and <a href="https://support.google.com/admob/answer/6128543">AdMob and Firebase data disclosure</a>. In some regions the app first shows Google’s consent form, and you can decline there. We never receive this data and cannot see which ads you are shown or tap.</p>
      </section>

      <section>
        <h2>Remove ads purchase</h2>
        <p>You can pay once, through Google Play, to hide the ads. Google Play handles the payment: we never see your card or payment details. The app asks Google Play whether you own the purchase, and keeps a note of that on your device so ads stay off when you are offline. Use Restore purchase in the About sheet after reinstalling or changing phone.</p>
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
        <p>The app asks for Android’s internet and network-state permissions so that ads and the Google Play purchase can work. All molecules, models and reference data are bundled with the app, so everything else works without a connection. Links to outside websites open in your browser only when you tap them.</p>
        <p>Because it shows ads, the app also declares Android’s advertising-ID permission. If you reset or delete your advertising ID in Android settings, ads use it no longer. The Google Play purchase needs the billing permission.</p>
        <p>If you turn on the daily reminder, Android asks for permission to show notifications. The reminder is scheduled on your phone and shown by the phone itself; nothing is sent to a server. The app also asks Android to restore scheduled reminders after the phone restarts. Turning the reminder off cancels them.</p>
        <p>When you share the molecule of the day, Android’s share sheet opens and you choose the app that receives it.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>The app is suitable for students. We collect no personal information from anyone, including children. Its ads are set as child-directed and non-personalised, as described above.</p>
      </section>

      <section>
        <h2>The website version</h2>
        <p>This policy covers the Molecule Kit app and is published at learnerkits.com so Google Play can link to it. The learnerkits.com website is covered by its own privacy information.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we will update the date above and the copy in the app. Questions? Email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      </section>
    </main>
  );
}
