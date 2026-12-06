import Link from "next/link";
import { ContactForm } from "@/components/contact/ContactForm";
import { CookieSettingsButton } from "@/components/privacy/ConsentManager";
import { faqJsonLd, jsonLd, publicSiteUrl, siteName } from "@/lib/seo/metadata";
import { SocialIcon } from "@/components/navigation/SocialIcon";
import { socialLinks } from "@/lib/social";
import { articles, getArticle } from "@/lib/articles";
import { FaqSearch, type FaqEntry } from "./FaqSearch";
import type { Locale } from "@/lib/i18n/config";
import { boards } from "@/lib/exam-prep/catalog";
import { mockExams } from "@/lib/mock-exams/catalog";
import { moleculeReferences } from "@/lib/seo/molecules";
import { subjectsCatalog, visibleSubjectSlugs } from "@/lib/subjects/catalog";

export type InfoPageKey = "about" | "contact" | "privacy" | "cookies" | "terms" | "refunds" | "disclaimer" | "editorial-policy" | "faq" | "accessibility";
export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contactus@learnerkits.com";
export const informationUpdatedAt = "2026-11-09";
// seoTitle: the <title> where the heading would repeat the site name that the title template already adds.
export const infoMeta: Record<InfoPageKey, { title: string; seoTitle?: string; description: string }> = {
  about: { title: `About ${siteName}`, seoTitle: "About Us: Free Interactive Science Education", description: "Meet the people behind LearnerKits and discover our approach to free, interactive science education." },
  contact: { title: `Contact ${siteName}`, seoTitle: "Contact Us", description: "Send LearnerKits a question, report a science correction, or get help with accessibility, privacy, and classroom use." },
  privacy: { title: "Privacy Policy", description: "How LearnerKits handles contact messages, browser storage, analytics, advertising, and your privacy choices." },
  cookies: { title: "Cookie Policy", description: "Understand essential browser storage, optional analytics, advertising cookies, and how to change your choices." },
  terms: { title: "Terms and Conditions", description: "Terms for using LearnerKits simulations, articles, classroom resources, and contact services." },
  refunds: { title: "Refund Policy", description: "Full refunds of any LearnerKits Premium payment requested within 14 days, how to ask for one, and how cancelling works." },
  disclaimer: { title: "Educational Disclaimer", description: "The scope and limitations of LearnerKits science models, learning materials, and external references." },
  "editorial-policy": { title: "Editorial Policy", description: "Our approach to educational content, scientific sources, corrections, AI assistance, and advertising independence." },
  faq: { title: "Frequently Asked Questions", description: "Answers to common questions about LearnerKits and how to use the site." },
  accessibility: { title: "Accessibility", description: "Accessibility features, known limitations of interactive simulations, and how to request help." },
};
// Meta descriptions for the Spanish copies of these pages, so they do not repeat the English ones
// (Bing's site scan flags identical descriptions even on noindex pages).
const infoDescriptionsEs: Record<InfoPageKey, string> = {
  about: "Quiénes están detrás de LearnerKits y cómo creamos educación científica interactiva y gratuita, basada en predecir, experimentar y explicar.",
  contact: "Escribe a LearnerKits para hacer una pregunta, señalar un error científico o pedir ayuda con la accesibilidad, la privacidad o el uso en clase.",
  privacy: "Cómo trata LearnerKits los mensajes de contacto, el almacenamiento del navegador, la analítica, la publicidad y tus opciones de privacidad.",
  cookies: "El almacenamiento esencial del navegador, las cookies opcionales de analítica y publicidad, y cómo cambiar tus preferencias en LearnerKits.",
  terms: "Condiciones de uso de las simulaciones, los artículos, los recursos para el aula y los servicios de contacto de LearnerKits.",
  refunds: "Reembolso completo de cualquier pago de LearnerKits Premium solicitado en un plazo de 14 días, cómo pedirlo y cómo funciona la cancelación.",
  disclaimer: "El alcance y los límites de los modelos científicos, los materiales de aprendizaje y las referencias externas de LearnerKits.",
  "editorial-policy": "Cómo elabora LearnerKits su contenido educativo: fuentes científicas, correcciones, uso de la IA e independencia frente a la publicidad.",
  faq: "Respuestas sobre el acceso gratuito, el uso en clase, el progreso guardado, los navegadores compatibles y cómo informar de un problema.",
  accessibility: "Funciones de accesibilidad de LearnerKits, límites conocidos de las simulaciones interactivas y cómo pedir ayuda.",
};
export const infoDescription = (page: InfoPageKey, locale: string) => (locale === "es" ? infoDescriptionsEs[page] : infoMeta[page].description);
const Updated = ({ date = informationUpdatedAt, label = "November 9, 2026" }: { date?: string; label?: string }) => <p className="legalUpdated">Last updated: <time dateTime={date}>{label}</time></p>;
// The editorial policy gained its sources and checking sections on 2026-11-28; the other policy pages did not change.
export const editorialUpdatedAt = "2026-11-28";
/** Pages revised after informationUpdatedAt, for sitemap lastmod. */
export const infoPageUpdatedAt: Partial<Record<string, string>> = { about: "2026-11-28", "editorial-policy": editorialUpdatedAt, privacy: "2026-12-06", cookies: "2026-12-06" };
const ContactLink = () => <a href={`mailto:${contactEmail}`}>{contactEmail}</a>;

function About({ locale }: { locale: string }) {
  const labCount = visibleSubjectSlugs.reduce((sum, slug) => sum + subjectsCatalog[slug].simulations.length, 0);
  return <>
    <p className="legalLead">Science makes more sense when you can change something and see what happens. LearnerKits is an independent educational website built around that idea: predict, experiment, and explain.</p>
    <section><h2>What you can learn here</h2><p>Our browser-based activities cover space and astronomy, physics and engineering, geography and Earth science, environmental science, chemistry, and mathematics. Move a slider, compare two trials, or build a model to explore how variables affect an outcome.</p><p>Science guides and articles add explanations, investigation prompts, and links to supporting sources. Together, these resources give learners a starting point for asking better questions, rather than simply memorizing an answer.</p></section>
    <section><h2>Who is behind LearnerKits?</h2><p>LearnerKits is owned by Shafaq Sheikh, Abbas Haider, and Ali Faraz. The owners share responsibility for the website and welcome questions about its content and operation.</p><ul><li><a href="https://www.linkedin.com/in/shafaq-shaikh/" target="_blank" rel="noreferrer">Shafaq Sheikh — LinkedIn</a></li><li><a href="https://www.linkedin.com/in/abbashaider-n/" target="_blank" rel="noreferrer">Abbas Haider — LinkedIn</a></li><li><a href="https://www.linkedin.com/in/ali-faraz-358162209/" target="_blank" rel="noreferrer">Ali Faraz — LinkedIn</a></li></ul><p>For website enquiries, use our <Link href={`/${locale}/contact`}>contact form</Link> or email <ContactLink/>.</p></section>
    <section><h2>Follow LearnerKits</h2><p>Keep up with LearnerKits news and new learning resources on social media.</p><ul>{socialLinks.map(({label,href})=><li key={href}><a href={href} target="_blank" rel="noopener noreferrer"><SocialIcon label={label} />LearnerKits on {label}</a></li>)}</ul></section>
    <section><h2>What is on LearnerKits today</h2><p>The lab library has {labCount} simulations: {visibleSubjectSlugs.map((slug) => `${subjectsCatalog[slug].simulations.length} in ${subjectsCatalog[slug].eyebrow.toLowerCase()}`).join(", ")}. Alongside them sit a VSEPR shapes chart with {moleculeReferences.length} molecules and ions you can rotate in 3D, and {articles.length} long-form articles on science concepts, study methods and using AI carefully.</p><p>Signed-in students also get exam preparation organized by board ({boards.map((board) => board.name).join(", ")}), with topic lessons, short topic tests and virtual practicals, plus {mockExams.length} timed mock exam sets. Teachers can use the Teacher Kit to plan lessons around the labs, build question papers and run classes. Everything is written in English.</p><p>The labs, the molecule chart and the articles are open without payment, and each exam-prep course has two free sample lessons and a free starter mock. An optional Premium subscription adds the AI science tutor, the remaining topic lessons and the extra mock sets, and removes advertising; schools that need more student seats can ask about larger Teacher Kit plans. Several 3D labs also include a keyboard alternative for devices that cannot show 3D.</p></section>
    <section><h2>How a lab is made</h2><p>Every lab calculates what you see from a stated model rather than playing back an animation. The tsunami lab works out wave speed from water depth with v = √(g × d); the Kepler lab places a planet by solving Kepler’s equation; the bridge challenge checks each steel member against a 150 MPa stress limit and against buckling. Each English lab page then carries a guide written for that lab alone, whose readings and worked examples come from the same model, and a note that says plainly what the model leaves out.</p></section>
    <section><h2>Accounts, data and analytics</h2><p>You can open any public lab, article or the molecule chart without an account. Signing in with Google is needed only for the parts that keep personal work: the measurement and mission tools on lab pages, exam preparation, mock exams, the student classroom and the Teacher Kit. Supported labs remember completed missions in your browser. Google Analytics measures visits for everyone, but in the EEA, the UK and Switzerland it sets no analytics cookies until you allow analytics. Microsoft Clarity loads only after you allow analytics. You can change that choice at any time; the <Link href={`/${locale}/privacy`}>privacy policy</Link> lists what each service receives.</p></section>
    <section><h2>Sharing a lab and getting in touch</h2><p>Every lab page has a share button with a direct link and an embed code, so a teacher can place a lab on a school website or learning platform; an embedded lab keeps a small learnerkits.com credit in the corner. To reach us, the <Link href={`/${locale}/contact`}>contact form</Link> asks you to pick a topic, from technical problems and science corrections to accessibility, privacy requests, classroom use, donations and partnership or licensing, so each message reaches the right place.</p></section>
    <section><h2>For learners, families, and teachers</h2><p>Many activities are designed around middle- and secondary-school concepts, with suggested grade bands on individual labs. Curious learners of any age can explore. Teachers and guardians should choose activities that fit the learner’s needs and supervise younger children.</p><p>Try one investigation at a time: write down a prediction, change one variable, record an observation, and explain the result. Teachers can project a lab, share a link, or use a guide alongside a lesson. The site does not award qualifications or replace a school curriculum.</p></section>
    <section><h2>Our approach to accuracy</h2><p>A useful learning model is not a complete copy of the real world. We explain assumptions and limitations and welcome corrections with a page link and supporting reference. Our <Link href={`/${locale}/editorial-policy`}>editorial policy</Link> describes how we approach sources and updates.</p></section>
    <section><h2>Free access and support</h2><p>Public learning activities do not require a learner account or paid subscription. Optional donations help support the project. Advertising, when enabled, may also support its operation; it does not determine scientific explanations or activity outcomes. A donation does not purchase a grade, certificate, or additional learning access.</p></section>
    <section><h2>Start with a question</h2><div className="legalActions"><Link className="button primary" href={`/${locale}/subjects`}>Browse subjects</Link><Link className="button" href={`/${locale}/simulations`}>Explore simulations</Link><Link className="button" href={`/${locale}/faq`}>Read common questions</Link></div></section>
  </>;
}

function Contact({ locale }: { locale: string }) {
  return <>
    <p className="legalLead">Have a question, found an error, or need help using a lab? Send the LearnerKits team a message.</p>
    <section><h2>Send us a message</h2><p>Choose the topic that best matches your enquiry. For a technical problem, include the page link, browser or device, and what you expected to happen. For a scientific correction, include the explanation in question and a supporting source if available.</p><ContactForm locale={locale}/></section>
    <section className="contactCard"><span aria-hidden="true">✉</span><div><h2>Prefer email?</h2><p><ContactLink/></p><small>This address also handles privacy requests, accessibility feedback, licensing enquiries, and donation questions.</small></div></section>
    <section><h2>What happens next?</h2><p>Your message is saved for the LearnerKits team to review. We may reply to the email address you provide if we need more details or have an answer. Response times vary; this is not an emergency or live-support service.</p><p>For donation support, include the payment date and amount or receipt reference. Do not send complete card details. Contact messages are used to handle your enquiry, not to sign you up for marketing. See our <Link href={`/${locale}/privacy`}>Privacy Policy</Link> for details.</p></section>
  </>;
}

function Privacy({ locale }: { locale: string }) {
  return <><Updated date="2026-12-06" label="December 6, 2026"/>
    <p className="legalLead">This policy explains the information processed when you use LearnerKits, send an enquiry, or choose optional services.</p>
    <section><h2>Who is responsible</h2><p>LearnerKits is operated by its owners, Shafaq Sheikh, Abbas Haider, and Ali Faraz. Contact <ContactLink/> or use the <Link href={`/${locale}/contact`}>contact form</Link> for questions about this policy or your information.</p></section>
    <section><h2>Learning without an account</h2><p>You can browse public learning resources without creating a learner account. Language, theme, accessibility preferences, and supported activity progress may be saved in your browser using local storage or a preference cookie. These settings are not a cloud learner profile and do not automatically sync across devices, even if you sign in.</p></section>
    <section><h2>Optional Google sign-in</h2><p>Public simulations, guides, and articles are available without signing in. Exam Prep, Mock Exams, and classroom workspaces require an account. If you choose “Sign in with Google,” Google shares your name, email address, and profile picture with us after you approve it. Supabase, our authentication provider, stores this account record together with sign-in timestamps. We use it to show that you are signed in, keep you signed in on that device, and associate saved simulation measurements and mission progress with your account. We do not post to your Google account or read your contacts, files, or other Google data.</p><p>When you use a signed-in simulation notebook, we store the trial names, conditions, observations, mission responses, completion status, simulation identifier, and timestamps that you choose to save. These records let you return to your work after signing in again and are only available to your account.</p><p>A sign-in session token is kept in your browser’s local storage until you sign out or it expires. Signing out ends the session on that device. To delete your account record and saved simulation progress, contact us using the details above. You can also remove LearnerKits from your Google account’s third-party connections. Google processes sign-in under <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">its privacy policy</a>.</p></section>
    <section><h2>Registration and profile settings</h2>
      <p>After signing in, you select a role such as student, parent, teacher, or institute. The registration form asks for your name, country, city, language, and exam board. Depending on your role and what you enter, your profile can also include your level, institution, phone number, subjects taught, student and teacher counts, and newsletter preference.</p>
      <p>We store these details in Supabase to set up your workspace, tailor the options shown for your role, and record your preferences. You can update your details in Settings or contact us with a correction or deletion request.</p>
    </section>
    <section><h2>Exam Prep, Mock Exams, and classroom records</h2>
      <p>Some study progress and practice attempts are saved in your browser. When you submit a signed-in mock attempt, we also store your account identifier, the exam, score, total marks, and time taken so you can review attempt history.</p>
      <p>Teacher Kit stores classes, membership records, teaching materials, assignments, and submissions in Supabase. When you join a class, its teacher can see your class membership and the work and results you submit there. LearnerKits uses these records to deliver assignments, mark supported multiple-choice answers, and let teachers review written responses and give feedback. Contact us about access to or deletion of account and classroom records.</p>
    </section>
    <section><h2>AI lesson planning</h2>
      <p>When a teacher requests an AI lesson draft, LearnerKits sends the lesson planning inputs to the configured AI provider to generate an editable outline. Saved lessons are stored in the teacher workspace. Use topic and teaching details in prompts and keep identifiable student information out of them.</p>
    </section>
    <section><h2>Embedded simulations</h2>
      <p>When a school website or learning management system loads an embedded simulation, your browser requests it from LearnerKits. The hosting and security processing described below applies to those requests. The site that hosts the embed may collect information under its own privacy policy.</p>
    </section>
    <section><h2>Contact messages</h2><p>When you submit the contact form, we collect your name or preferred name, email address, topic, message, page language, submission time, and the version of the privacy notice you acknowledged. We use this information to respond, investigate issues, handle rights requests, and protect the form against abuse.</p><p>Messages are stored in a Supabase-hosted database. Access is restricted to the service and authorized people handling enquiries. The form does not deliberately store your IP address or browser user agent with your message. Hosting and security services may separately process request information.</p><p>We keep correspondence for as long as it is needed to handle the enquiry, follow-up, or relevant legal obligations, and review it for removal when no longer needed. You may ask us to delete a message using the contact details above. Email correspondence may also remain with our email provider. Do not include sensitive personal information or other people’s student records.</p></section>
    <section><h2>Hosting and security</h2><p>Our hosting provider, Cloudflare, processes requests to deliver the website and protect it from abuse. This can include IP addresses, requested URLs, timestamps, browser information, and technical logs. Read <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noreferrer">Cloudflare’s privacy policy</a> and <a href="https://supabase.com/privacy" target="_blank" rel="noreferrer">Supabase’s privacy policy</a> for provider information.</p></section>
    <section><h2>Analytics</h2><p>Google Analytics loads on every page using Google Consent Mode. It receives page visits, device and browser details, referral information and approximate location. Google signals and advertising features are turned off, so analytics data is not used for ads. In the European Economic Area, the United Kingdom and Switzerland, Google Analytics sets no cookies and sends only cookieless measurements until you select “Allow analytics.” Elsewhere it may set analytics cookies unless you select “Essential only,” which turns them off.</p><p>Microsoft Clarity loads only after you select “Allow analytics.” Clarity may provide recordings of interactions to help us understand usability problems. Contact-form fields are marked for masking in Clarity.</p><p> You can reopen your choices through the <Link href={`/${locale}/cookies`}>Cookie Policy</Link>. Withdrawing permission stops Clarity and Google Analytics cookies from then on; it does not automatically erase data already collected by providers.</p><p>See <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google’s Privacy Policy</a> and <a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noreferrer">Microsoft’s Privacy Statement</a>.</p></section>
    <section><h2>Advertising and Google AdSense</h2><p>When advertising is enabled, third-party vendors, including Google, may place or read cookies, use web beacons, and process IP addresses or other identifiers to serve, measure, and, where permitted, personalize ads. Google’s use of advertising cookies enables it and its partners to serve ads based on visits to this website and other websites.</p><p>You can manage personalized advertising through <a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">Google Ads Settings</a> and participating vendors through <a href="https://www.aboutads.info/choices/" target="_blank" rel="noreferrer">YourAdChoices</a>. Learn <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">how Google uses information from sites that use its services</a>. Advertising consent, when requested, is separate from this site’s optional analytics choice. Non-personalized ads may still involve cookies or other data processing.</p></section>
    <section><h2>LearnerKits Premium subscriptions</h2><p>Premium is optional, and every simulation, the molecule builder, and the molecule kit stay free without it. If you subscribe, Paddle acts as our reseller and merchant of record. It collects your email address, billing details, and payment information and processes the payment under <a href="https://www.paddle.com/legal/privacy" target="_blank" rel="noreferrer">its privacy policy</a>. We receive the subscription’s status, renewal and end dates, and Paddle customer and subscription identifiers, and store them in Supabase linked to your Google sign-in account. We do not receive full payment-card details. We keep subscription records while your account exists and as needed for payment support and accounting obligations.</p></section>
    <section><h2>AI science tutor</h2><p>Premium subscribers can ask the AI tutor questions inside simulations. When you send a question, your message, earlier messages in the same tutor conversation, the page language, and the simulation’s name and topic are sent to Cloudflare Workers AI to generate an answer. We do not store tutor conversations. We count how many questions each account asks per day to keep the service fair and affordable. Do not include personal information in questions. Answers are generated automatically and can be wrong, so check important facts with a teacher or another trusted source.</p></section>
    <section><h2>Donations</h2><p>If you choose to donate, the amount and language are used to prepare a hosted checkout. Stripe processes payment details under <a href="https://stripe.com/privacy" target="_blank" rel="noreferrer">its privacy policy</a>. We do not collect full payment-card details through our contact form or store them in the contact database. Donation records may be retained for payment support and accounting obligations.</p></section>
    <section><h2>Purposes, providers, and international processing</h2><p>We process enquiries to respond to requests and maintain the service, rely on your consent for optional analytics where required, and may retain information to meet legal obligations. Where applicable, legitimate interests include protecting the website and resolving support issues. We do not use contact messages as advertising mailing lists or sell them to advertisers.</p><p>Hosting, database, analytics, advertising, and payment providers may process information in countries other than your own. Applicable protections depend on the service and relevant law; their privacy notices describe their practices.</p></section>
    <section><h2>Children and classroom use</h2><p>The learning activities do not require children to submit personal information. Premium subscriptions should be bought by an adult, or by a student only with a parent’s or guardian’s permission. Children under 13 should ask a parent, guardian, or teacher to contact us instead of using the form. Please tell us if you believe a child has sent personal information so we can review and remove it where appropriate. Teachers should avoid including identifiable student work or records in enquiries.</p></section>
    <section><h2>Your choices and rights</h2><p>You can clear browser storage, decline optional analytics, manage advertising preferences, and contact us about your messages. Depending on your location, you may have rights to access, correct, erase, restrict, object to processing, request portability, withdraw consent, or complain to your local data-protection authority. We may need reasonable information to verify a request; please do not send identity documents unless a necessary secure process has been agreed.</p></section>
    <section><h2>Updates</h2><p>We will revise this page when our practices change. The date above identifies the current policy.</p></section>
  </>;
}

function Cookies() {
  return <><Updated/><p className="legalLead">LearnerKits uses browser storage to remember your choices. Optional analytics and advertising have separate purposes.</p>
    <section><h2>Essential preferences and local progress</h2><div className="legalTable"><div><b>Language preference</b><span>The science-sim-locale cookie and local storage remember the language you select.</span><em>Cookie: up to 1 year</em></div><div><b>Settings and local progress</b><span>science-sim-settings-v1 and science-sim-progress-v1 store display preferences and supported activity progress on your device.</span><em>Until cleared</em></div><div><b>Signed-in simulation progress</b><span>Supabase stores the measurements, observations, mission responses, and completion status you save in a simulation notebook.</span><em>Until you delete a record or request account deletion</em></div><div><b>Sign-in session</b><span>learnerkits-auth keys store your session token after you choose to sign in with Google, and a temporary verification code while sign-in is in progress.</span><em>Until you sign out or the session expires</em></div><div><b>Premium reminder and checkout</b><span>learnerkits-premium-prompt-shown limits the Premium reminder to once per visit, and learnerkits-premium-checkout continues checkout after you sign in. Both use session storage.</span><em>Until the browser tab is closed</em></div><div><b>Analytics choice</b><span>learnerkits-cookie-consent-v1 remembers whether you chose optional analytics or essential storage only.</span><em>Until reset or cleared</em></div></div></section>
    <section><h2>Analytics</h2><p>Google Analytics runs with Google Consent Mode. In the EEA, the UK and Switzerland it sets no cookies (such as _ga) until you select “Allow analytics”; elsewhere it may set them unless you select “Essential only.” Without cookies it sends only cookieless measurements of the page visit. Microsoft Clarity and its cookies load only after “Allow analytics.” Provider cookie lifetimes vary by configuration, and choosing “Essential only” lets you keep using every learning activity.</p></section>
    <section><h2>Advertising technologies</h2><p>When advertising is enabled, Google and its partners may use cookies or similar identifiers to deliver and measure ads. Advertising choices are handled separately through the advertising privacy message where available. The “Allow analytics” button does not grant advertising consent. You can also manage personalization in <a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">Google Ads Settings</a>.</p></section>
    <section><h2>Change your analytics choice</h2><p>The button below resets your choice and reopens the notice. If analytics was already running, the page reloads to stop it. Browser privacy settings can remove existing cookies and storage; clearing all site data also removes saved settings and activity progress.</p><CookieSettingsButton/></section>
  </>;
}

function Refunds({ locale }: { locale: string }) {
  return <><Updated/><p className="legalLead">This policy applies to LearnerKits Premium, our optional monthly subscription. Every simulation, the molecule builder, the molecule kit, guides, and articles are free and never require payment.</p>
    <section><h2>14-day refunds on every payment</h2><p>If you are not happy with Premium, you can get a full refund of <strong>any</strong> Premium payment, whether it is your first payment or a monthly renewal, by asking within <strong>14 days of that charge</strong>. You do not need to give a reason.</p></section>
    <section><h2>How to request a refund</h2><p>Premium is sold by Paddle, our reseller and merchant of record, so refunds are issued through Paddle. You can request one in either of these ways:</p><ul><li>Use the link in your Paddle receipt email, or visit <a href="https://paddle.net" target="_blank" rel="noreferrer">paddle.net</a> and look up your order with the email address you used at checkout.</li><li>Contact us using the <Link href={`/${locale}/contact`}>contact form</Link> (choose “Donation support”) or email <ContactLink/>. Include the email address used at checkout and the date and amount of the charge, or the receipt number. Never send card details.</li></ul><p>Refunds go back to the original payment method. Banks usually take 5 to 10 business days to show the money in your account.</p></section>
    <section><h2>What happens to Premium after a refund</h2><p>When a payment is refunded, the Premium access it paid for ends, and we cancel the subscription so you are not charged again, unless you tell us you would like to keep it. Any free learning activities stay available as always.</p></section>
    <section><h2>Cancelling instead</h2><p>You can cancel at any time from “Manage subscription” in your account menu. Cancelling stops future renewals, and Premium continues until the end of the period you have already paid for. Cancelling on its own does not refund past payments. To get money back as well, request a refund within 14 days of the charge.</p></section>
    <section><h2>After 14 days</h2><p>Payments more than 14 days old are not normally refunded. We always refund billing mistakes, such as a duplicate charge or a charge made after you cancelled, and any payment where the law requires a refund. Your statutory consumer rights are not affected. <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noreferrer">Paddle’s buyer terms</a> also apply to your purchase.</p></section>
    <section><h2>Prices and the launch discount</h2><p>Premium costs $10.00 per month. During the launch offer, a 51% discount makes it $4.90 per month for your first 6 monthly payments, after which the regular price applies. The exact amounts, including any tax, are shown at checkout before you pay. See <Link href={`/${locale}/premium`}>LearnerKits Premium</Link> for details.</p></section>
  </>;
}

function Terms({ locale }: { locale: string }) {
  return <><Updated date="2026-12-06" label="December 6, 2026"/><p className="legalLead">These terms apply to LearnerKits, including its simulations, articles, exam practice, Teacher Kit, and classroom tools. By using the website, you agree to these terms.</p>
    <section><h2>About the service</h2><p>LearnerKits is an educational project owned by Shafaq Sheikh, Abbas Haider, and Ali Faraz. Public activities are available for personal learning and ordinary classroom teaching. You may share links to public pages. The site does not provide accredited qualifications, professional advice, or guaranteed learning outcomes.</p></section>
    <section><h2>Responsible use</h2><p>Use the site lawfully and respect other people’s rights. Do not attempt unauthorized access, introduce malicious software, disrupt activities, submit abusive or deceptive messages, or send other people’s private information without permission. Automated access must not overload the service or bypass access restrictions.</p><p>Do not generate artificial ad impressions or clicks, encourage others to click ads to support the site, or misrepresent an advertisement as learning content. You never need to click an advertisement to complete an activity.</p></section>
    <section id="content-and-intellectual-property"><h2>Content and intellectual property</h2><p>Original text, code, designs, and visualizations belong to their respective owners. Third-party sources, assets, and libraries retain their own licenses and attribution requirements. Ordinary classroom use does not transfer ownership or grant permission to resell, republish substantial parts of the site, or remove attribution. Contact us about broader reuse; rights provided by applicable law remain unaffected.</p></section>
    <section><h2>Accounts and classroom workspaces</h2>
      <p>Use your own account and keep your profile details accurate. Teachers and institutes should share class codes only with intended participants, manage access to student work, and obtain any permissions required for their use of the service. Submit or upload only materials you are authorized to share.</p>
      <p>Teachers review written submissions, confirm marks before relying on them, and check AI-generated lesson drafts before sharing them with students. See the <Link href={`/${locale}/privacy`}>Privacy Policy</Link> for how we handle classroom records.</p>
    </section>
    <section><h2>Exam preparation and mock exams</h2>
      <p>Exam Prep and Mock Exams provide revision and original practice material. LearnerKits is independent of exam boards. Use your board’s published syllabus for official requirements and check whether a course is labelled “Published syllabus” or “Illustrative preview.” Access depends on the course or paper and any plan requirements shown before use.</p>
    </section>
    <section><h2>Embedding simulations and citing articles</h2>
      <p>Schools and institutes may use the Share menu’s embed code to place public simulations on school websites and learning management systems for teaching. Keep LearnerKits credit visible. Contact us for commercial licensing or other uses beyond ordinary classroom teaching.</p>
      <p>You may reference LearnerKits articles in lessons, websites, and AI-assisted writing by citing the specific article and linking to its original page. The content rights described above apply to republication. See our <Link href={`/${locale}/faq#embed-simulations`}>embedding instructions</Link> and <Link href={`/${locale}/faq#cite-articles`}>citation example</Link>.</p>
    </section>
    <section><h2>Messages and feedback</h2><p>Only submit information you are entitled to share. You allow us to use a message to respond, investigate a reported issue, and improve the service. Sending feedback does not transfer ownership of your unrelated work. Personal information is handled as described in the <Link href={`/${locale}/privacy`}>Privacy Policy</Link>.</p></section>
    <section><h2>LearnerKits Premium</h2><p>Premium is an optional monthly subscription. The plan details shown before purchase describe the included features, which can include AI tutor access, ad-free use, and additional study content. Simulations, the molecule builder, and the molecule kit remain free without it. The price, any launch discount, and how long that discount lasts are shown before you pay. Paddle sells the subscription as our reseller and merchant of record, so <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noreferrer">Paddle’s buyer terms</a> also apply to the payment, taxes, and refunds.</p><p>The subscription renews automatically each month until you cancel. You can cancel at any time from “Manage subscription” in your account menu. Premium then continues until the end of the period you have already paid for. If we change the price, we will tell subscribers before it applies to their next renewal. The AI tutor has a fair-use daily question limit, can be unavailable at times, and can give incorrect answers. It supports learning and does not replace a teacher. You can get a full refund of any Premium payment by asking within 14 days of the charge; see the <Link href={`/${locale}/refunds`}>Refund Policy</Link>. Statutory consumer rights, including any right to cancel or obtain a refund, are not affected.</p></section><section><h2>Donations and third-party services</h2><p>Donations are voluntary and do not buy a subscription or access advantage. Payment processing is subject to the checkout provider’s terms. Contact us about a duplicate or mistaken payment; any applicable statutory rights remain in place. We do not represent donations as tax-deductible charitable contributions.</p><p>External references and advertisements lead to services we do not control. A link or advertisement is not an endorsement or a promise about an external service.</p></section>
    <section><h2>Availability and model limitations</h2><p>Activities may be changed, corrected, or withdrawn. Browser compatibility and saved local progress are not guaranteed. Content is provided “as is” and “as available” to the extent allowed by law. Read the <Link href={`/${locale}/disclaimer`}>Educational Disclaimer</Link> before applying a model’s results outside a learning exercise.</p></section>
    <section><h2>Liability and your legal rights</h2><p>To the extent permitted by applicable law, LearnerKits and its owners are not liable for indirect or consequential loss from use of the website. Nothing in these terms excludes liability or consumer rights that cannot legally be excluded.</p></section>
    <section><h2>Changes and questions</h2><p>We may update these terms as the service changes; the date above identifies the current version. Questions about these terms or use of content can be sent to <ContactLink/>.</p></section>
  </>;
}

function Disclaimer({ locale }: { locale: string }) {
  return <><Updated/><p className="legalLead">LearnerKits simulations explain concepts. They are educational models, not professional calculators or systems for real-world decisions.</p>
    <section><h2>Why a simulation differs from reality</h2><p>A model may omit friction, simplify materials, assume ideal conditions, compress time, rescale objects, or use a representative relationship instead of a full scientific forecast. Attractive 3D visuals do not establish physical precision. Read each activity’s model assumptions, units, and explanation before interpreting its output.</p></section>
    <section><h2>Learning and safety</h2><p>Do not use this website to make medical, engineering, environmental-safety, emergency, financial, legal, or other professional decisions. Earthquake, tsunami, weather, and climate activities are not live warnings or forecasts. Chemistry demonstrations do not authorize mixing real substances; practical work requires suitable supervision and safety procedures.</p></section>
    <section><h2>Accuracy and sources</h2><p>Errors and outdated explanations can occur. Sources are provided for further study, and a link does not imply endorsement of every statement on another site. Compare important claims with appropriate authoritative references.</p></section>
    <section><h2>Help us correct a problem</h2><p>Send the page link, the settings or steps that produced the result, and a supporting source through the <Link href={`/${locale}/contact`}>contact page</Link>. Our <Link href={`/${locale}/editorial-policy`}>editorial policy</Link> explains how we approach corrections.</p></section>
  </>;
}

function Editorial({ locale }: { locale: string }) {
  return <><Updated date={editorialUpdatedAt} label="November 28, 2026"/><p className="legalLead">Our goal is to make interactive science understandable and transparent about what a model can and cannot show.</p>
    <section><h2>Responsibility for content</h2><p>The LearnerKits owners are responsible for the website’s educational content and its updates. Content is not represented as independently peer-reviewed or certified by a scientific institution unless a specific resource explicitly states that and provides evidence.</p></section>
    <section><h2>How we approach a learning resource</h2><ol><li><b>Start with a question.</b> Identify a concept a learner can investigate.</li><li><b>Choose a model.</b> Make the variables, relationships, and useful range of the model clear.</li><li><b>Connect controls with observations.</b> Give learners a way to compare outcomes and test a prediction.</li><li><b>Check the explanation against the activity.</b> Review calculations, units, controls, and representative cases as changes are made.</li><li><b>Describe limitations.</b> Explain omitted factors and distinguish illustrative models from predictive tools.</li></ol></section>
    <section><h2>Sources and original work</h2><p>We prefer primary and authoritative references, such as scientific agencies, universities, official documentation, and relevant research. Guides and articles include source links for further reading. A list of references is not a claim that those organizations endorse LearnerKits. Third-party material should retain its required attribution.</p></section>
    <section><h2>Where our numbers come from</h2><p>Reference values are taken from named sources and linked where they are shown. Bond lengths in the molecule chart come from the NIST Computational Chemistry Comparison and Benchmark Database, with a link beside each value. The background on each molecule is written in our own words from the source linked under it. The population labs use World Bank estimates for 2000 to 2020, the world maps draw country outlines and disputed areas from Natural Earth, and exam-paper formats are quoted from each board’s published specification, such as Cambridge’s 2025–2027 syllabus for AS Level Physics 9702.</p></section>
    <section><h2>How each lab guide is checked</h2><p>The guide under every English lab is written for that lab, and any reading it quotes is computed from the lab’s own model, so a reader who repeats the setting should see the same number. Automated tests check every guide: required sections must be present, answers must stay within set lengths, stock filler phrases are rejected, and no sentence of six or more words may appear on two different lab pages. The date at the top of a guide shows when it was last reviewed.</p></section>
    <section><h2>Models that simplify on purpose</h2><p>We say where a model departs from reality rather than hiding it. The ocean acidification lab leaves out borate buffering, so its pH at 280 ppm is 8.27 against about 8.2 measured before industrialization; the tsunami lab computes speed and shoaling but not run-up or flooding, and warns against using it for safety decisions; and bond angles in the molecule chart are approximate textbook or experimental values. Each lab’s model note gives its own list.</p></section>
    <section><h2>Exam preparation and mock exams</h2><p>All practice questions are written by LearnerKits and are not taken from past papers. Course pages label a topic list “Published syllabus” only when it follows a board’s current specification, and “Illustrative preview” otherwise. Lab links inside a lesson say when a lab is only related to a topic and does not cover all of it. LearnerKits is not affiliated with or endorsed by any exam board.</p></section>
    <section><h2>Dates, versions and values to treat with care</h2><p>Each lab guide shows the date it was last reviewed, articles show their own dates, and this page shows when the policy last changed. Exam-paper formats are quoted with the syllabus years they apply to, such as 2026–2028 for IGCSE Chemistry 0620, so you can tell when a format may have moved on. In the molecule chart, angles written with ≈ are approximate, shapes such as seesaw and square pyramidal have their angles described rather than given as one number, and a bond length appears only where a source is linked beside it.</p></section>
    <section><h2>AI-assisted development and writing</h2><p>Automated tools may help draft text, develop simulations, translate interface content, create illustrations, and test code. AI output is not a scientific authority and may contain mistakes. Readers should use the linked references and report unclear or inconsistent explanations. Translations may vary in completeness; information and policy pages are currently written in English.</p></section>
    <section><h2>Corrections and updates</h2><p>Use the <Link href={`/${locale}/contact`}>contact form</Link> and select “Science correction.” Include the page link, the statement or result in question, and a reliable reference if available. We assess reports against the activity’s intended scope and supporting material, then revise the model, text, or explanation of limitations when a correction is needed. Article dates and policy revision dates identify updates where shown.</p></section>
    <section><h2>Advertising and editorial independence</h2><p>Advertising and voluntary donations may support running the site. They do not determine scientific conclusions, simulation outcomes, or source selection. Sponsored editorial material or affiliate relationships, if introduced, should be clearly disclosed alongside the relevant content. Advertisements are separate from learning instructions.</p></section>
  </>;
}

function FAQ({ locale }: { locale: Locale }) {
  const article = getArticle("what-are-interactive-learning-simulations")!;
  const articleUrl = `${publicSiteUrl}/en/articles/${article.slug}`;
  const entries: FaqEntry[] = [
    {
      id: "free-access",
      q: "Is LearnerKits free? Do I need an account?",
      a: "Public simulations, guides, and articles are free to explore without a learner account. Donations are optional. LearnerKits Premium is an optional subscription that adds an AI science tutor and removes ads. It requires Google sign-in.",
      links: [{ href: `/${locale}/premium`, label: "LearnerKits Premium" }],
    },
    {
      id: "embed-simulations",
      q: "Can schools and institutes embed LearnerKits simulations on a website or LMS?",
      a: "Yes. Open a public simulation, choose Share, and copy the Embed code. Paste the iframe code into the HTML editor of your school website or learning management system (LMS). The embed link uses ?embed=1 and requires no separate embed token or API key. Keep the LearnerKits credit visible. If your platform blocks iframes, share the public simulation link instead. For broader licensing or commercial use, contact LearnerKits.",
      links: [
        { href: `/${locale}/simulations`, label: "Browse simulations to embed" },
        { href: `/${locale}/contact`, label: "Contact LearnerKits about licensing" },
      ],
    },
    {
      id: "cite-articles",
      q: "How do I cite a LearnerKits article in a lesson, assignment, or blog post?",
      a: "Cite the specific article you used. Include LearnerKits as the author, the publication date, the full article title, and the direct article URL. Link the citation to the claim or explanation it supports. If you report an activity or result from a simulation, cite the simulation page and describe the settings you used.",
      example: {
        label: "Example citation",
        text: `LearnerKits. (${article.publishedAt}). ${article.title}`,
        href: articleUrl,
      },
      links: [{ href: "/en/articles", label: "Browse LearnerKits articles" }],
    },
    {
      id: "cite-articles-with-ai",
      q: "Can I cite LearnerKits when writing with ChatGPT or another AI tool?",
      a: "Yes. Give the AI tool the direct URL of the LearnerKits article you want it to use. Ask it to cite the article beside each claim it supports and include a reference at the end. Before publishing, open the source and confirm the title, date, and that the article supports the claim. If the tool cannot open the page, give it the relevant excerpt and the article details.",
      example: {
        label: "Prompt to reuse",
        text: `Write an explainer for [audience] about [topic]. Read ${articleUrl} and cite LearnerKits beside the claims the article supports. Include the verified title, publication date, and URL in the references. Flag claims you cannot verify.`,
      },
    },
    {
      id: "classroom-use",
      q: "Can I use a simulation in my classroom?",
      a: "Yes. Share a public link or display an activity during ordinary classroom teaching. Choose activities that match your learners and review model limitations with them. Contact us about republishing material, commercial licensing, or other uses beyond ordinary teaching.",
    },
    {
      id: "getting-started",
      q: "Where should I start?",
      a: "Choose a topic in the subject library. Make a prediction, change one setting, and explain what you observe. A short comparison of two trials is often more useful than changing every setting at once.",
      links: [{ href: `/${locale}/subjects`, label: "Browse the subject library" }],
    },
    {
      id: "webgl-troubleshooting",
      q: "Why does a 3D activity look blank or run slowly?",
      a: "Interactive labs need JavaScript and a modern browser. 3D scenes also need WebGL support. Try an updated browser, close other graphics-heavy tabs, and check whether your browser allows hardware acceleration. Some school-managed devices restrict these features. Tell us the page link and device/browser if a problem continues.",
      links: [{ href: `/${locale}/contact`, label: "Report a problem" }],
    },
    {
      id: "saved-progress",
      q: "Will my progress follow me to another device?",
      a: "No. Supported progress and settings are saved in the current browser. Private browsing, clearing site data, or switching devices can remove or separate those records. The site does not provide cloud progress synchronization.",
    },
    {
      id: "model-limitations",
      q: "Are simulation results exact?",
      a: "They depend on the model and its assumptions. Some activities use idealized equations, while others use illustrative relationships. Read the activity’s explanation and our Educational Disclaimer.",
      links: [{ href: `/${locale}/disclaimer`, label: "Educational Disclaimer" }],
    },
    {
      id: "reporting-and-privacy",
      q: "How do I report an error or change privacy choices?",
      a: "Use the contact form to report an error, request help, or ask about personal information. Open the Cookie Policy to change optional analytics choices.",
      links: [
        { href: `/${locale}/contact`, label: "Contact form" },
        { href: `/${locale}/cookies`, label: "Cookie Policy" },
      ],
    },
  ];
  const structured = faqJsonLd("en", entries.map(({ q, a }) => ({ q, a })));
  return <>
    {locale === "en" && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />}
    <FaqSearch entries={entries} />
  </>;
}

function Accessibility({ locale }: { locale: string }) {
  return <><Updated/><p className="legalLead">We want more people to be able to explore science. Accessibility feedback helps us identify barriers in both reading pages and interactive activities.</p>
    <section><h2>Available options</h2><p>The <Link href={`/${locale}/settings`}>settings page</Link> includes display and motion preferences. Browser zoom can enlarge text and controls. The contact form uses visible labels, keyboard-accessible fields, and status messages for submission results.</p></section>
    <section><h2>Known limitations</h2><p>Some simulations depend on visual canvas or 3D WebGL scenes, color, motion, or precise pointer interaction. These experiences may not convey all information to screen readers or offer an equivalent keyboard-only interaction. Written explanations provide context but may not fully replace an interactive scene. We do not claim complete conformance with an accessibility standard.</p></section>
    <section><h2>Tell us what would help</h2><p>Choose “Accessibility” on the <Link href={`/${locale}/contact`}>contact form</Link> or email <ContactLink/>. Include the page link, the task you were trying to complete, and, if useful, the browser or assistive technology involved. You do not need to disclose a medical condition. We will review the barrier and consider a correction or alternative explanation.</p></section>
  </>;
}

export function InfoPage({ page, locale }: { page: InfoPageKey; locale: Locale }) {
  const meta = infoMeta[page];
  const content = { about: <About locale={locale}/>, contact: <Contact locale={locale}/>, privacy: <Privacy locale={locale}/>, cookies: <Cookies/>, terms: <Terms locale={locale}/>, refunds: <Refunds locale={locale}/>, disclaimer: <Disclaimer locale={locale}/>, "editorial-policy": <Editorial locale={locale}/>, faq: <FAQ locale={locale}/>, accessibility: <Accessibility locale={locale}/> };
  return <main className="container legalPage sitePage" lang="en" dir="ltr">
    <header className="legalHero sitePageIntro"><span className="eyebrow">LearnerKits information</span><h1>{meta.title}</h1>{page !== "faq" && <p>{meta.description}</p>}</header>
    <article className="legalArticle">{content[page]}</article>
    <aside className="legalHelp"><strong>{page === "contact" ? "Looking for help getting started?" : "Need clarification or want to report a correction?"}</strong><Link href={`/${locale}/${page === "contact" ? "faq" : "contact"}`}>{page === "contact" ? "Read common questions" : "Contact LearnerKits"} →</Link></aside>
  </main>;
}
