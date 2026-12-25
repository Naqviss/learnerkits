# Molecule Kit: Google Play store listing

Copy each block into Play Console › Grow › Store presence › Main store listing. Limits are Google's.
Package name: `com.learnerkits.moleculekit` · Category: **Education** · Free, contains ads, in-app purchase.

## App name (30 characters max)

```
Molecule Kit: 3D Chemistry Lab
```

The first words carry the most weight in search, so "Molecule Kit" (the brand) is followed by the words students search for.
Alternative that leads with the keyword: `Molecule Builder 3D: Kit` (24).

## Short description (80 characters max)

```
Build 3D molecules, learn VSEPR shapes, periodic table, practice. Study offline.
```

## Full description (4000 characters max)

```
Molecule Kit is a 3D chemistry app for students, teachers and anyone curious about how molecules are put together. Build a molecule atom by atom, spin it in 3D, check its shape and bond angles, look up any element and practice what you have learned. The whole app works offline. Ads and the optional Remove ads purchase need internet.

BUILD MOLECULES IN 3D
• Molecule builder: add atoms, attach them, draw single, double and triple bonds, then drag atoms to move them
• Valence guide shows what each atom still needs, and Fill H completes the hydrogens for you
• Check your molecule: it tells you which atoms need more bonds and names the molecule when it recognizes it
• Measure bond lengths and angles, switch between ball and stick, sticks and space filling, undo and redo
• Import and export XYZ and MOL files, save your molecules and share a picture of your model

EXPLORE MORE THAN 450 MOLECULES, IONS AND CRYSTALS
• A searchable molecule library: water, methane, ethanol, caffeine, benzene, amino acids, plastics, salts and more
• Rotate, zoom and show lone pairs, bond angles, bond lengths and atom labels
• Learn molecular geometry and VSEPR theory: linear, bent, trigonal planar, tetrahedral, trigonal bipyramidal, octahedral and more
• Real facts for each molecule, plus its functional groups, rings and isomers
• Crystal lattices such as sodium chloride, diamond, graphite and ice

PERIODIC TABLE OF THE ELEMENTS
• All 118 elements with atomic number, mass, family, period, group and valence electrons
• Electronegativity, ionization energy, atomic size and oxidation states
• Compare two elements or two groups side by side
• Tap Build with an element to start a molecule with it

PRACTICE AND KEEP A STREAK
• A daily shape question and a daily molecule to build
• Flashcards for symbols, ions and shapes, with spaced repetition
• Timed and untimed practice tests that keep your mistakes for review
• A balance-the-equation game
• Streaks, daily goals and badges, with an optional daily reminder

WORKS OFFLINE, PRIVATE BY DESIGN
• No account or sign-in. Your work stays on your phone
• Ads are chosen for children and are not personalized
• Pay once to remove ads for good

Perfect for GCSE, A level, AP, IB and high-school or first-year university chemistry: molecular geometry, bonding, organic chemistry, the periodic table and revision.

Questions or ideas? Write to contactus@learnerkits.com. Made by LearnerKits.
```

(About 2,350 characters.) The description only claims features that exist in the app today. Update it when you add or remove one.

## Tags (pick up to 5 in Console)

Education · Chemistry · Science · Study tool · Periodic table (use the closest ones offered)

## Contact and policy

- Email: contactus@learnerkits.com
- Website: https://www.learnerkits.com (or your new `moleculekit.com` once registered)
- Privacy policy URL: `https://www.learnerkits.com/en/privacy` (the app's own page: ads, purchase and permissions are covered)

## Graphics in this folder

| Play field | File | Size |
|---|---|---|
| App icon | `icon-512.png` | 512×512 |
| Feature graphic | `feature-graphic-1024x500.png` | 1024×500 |
| Phone screenshots (2–8) | `screenshots/01…07-*.png` | 1080×1920 |
| Phone screenshot, landscape (optional 8th) | `screenshots/08-periodic-table-fullscreen.png` | 1920×1080 |

Suggested screenshot order and captions (add the caption as text over the image if you want, in your editor):
1. `02-molecule-3d`: "Spin molecules in 3D"
2. `03-builder`: "Build any molecule atom by atom"
3. `07-caffeine`: "Explore 450+ molecules"
4. `01-home`: "Daily challenges and streaks"
5. `05-elements`: "The full periodic table"
6. `06-practice`: "Flashcards, tests and quizzes"
7. `04-library`: "Search every molecule"
8. `08-periodic-table-fullscreen` (landscape): "All 118 elements on one screen"

Tablet (7" and 10") screenshots are optional but improve ranking on tablets. Take them from a tablet emulator.

## What's new (first release)

```
First release: 3D molecule builder, a library of 450+ molecules, the periodic table, daily challenges and practice. Works offline.
```

## Play Console answers

**Target audience and content.** Students include children, so choose carefully:
- If you select any age **under 13**, Google's Families policy applies. The app already tells AdMob it is child-directed and non-personalised, which is what the policy needs, but expect a stricter review.
- Selecting **13 and over** only is simpler. Pick what matches who the app is really for.

**Content rating questionnaire.** Category: Reference, news or educational. No violence, sexual content, language, gambling or user-generated content: expect **Everyone**.

**Ads.** Yes, the app contains ads.

**Data safety form.** Be consistent with the privacy page.
- Does the app collect or share data? Yes, only through ads: Google AdMob. Check Google's current "AdMob data disclosure" page and copy its list (typically device or other IDs such as the advertising ID, approximate location from IP address, app interactions and diagnostics), purpose "Advertising or marketing", not required for core features, data handled by a third party.
- Data collected by you (the developer): none. No account, analytics or crash reporting.
- Purchases: Google Play handles payment; you receive no payment details.
- Encrypted in transit: yes. Users can request deletion: not applicable, because you hold no user data.

**Advertising ID declaration.** Yes, the app uses it (AdMob adds the `AD_ID` permission to the manifest by itself). Purpose: advertising.
- This answer goes with a target audience of **13 and over**. If you target children under 13, Google's Families policy does not allow the advertising ID: answer **No** and remove the permission from the manifest (`tools:node="remove"` on `com.google.android.gms.permission.AD_ID`), then rebuild with a higher `versionCode`.

**App access.** All functionality available without login.

**In-app product.** Create `remove_ads` (one-time, non-consumable) under Monetise › Products › In-app products and activate it. Play only lets you create it after an app bundle with the billing permission has been uploaded.

## Upload checklist

1. Upload `android/app/build/outputs/bundle/release/app-release.aab` as an Internal testing release first.
2. Add your own Google account as a licence tester, install from the testing link and test the Remove ads purchase.
3. Link the AdMob app (`ca-app-pub-8975485796928825~5832022851`) to the Play listing in the AdMob console once the app is published.
4. Raise `versionCode` in `app-version.json` before every later upload.
