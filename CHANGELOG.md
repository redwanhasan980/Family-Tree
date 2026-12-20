# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security

- Next.js updated to 16.4.6, which fixes several published security issues. Patched versions of a few libraries used by Firebase and the PDF export are pinned, and CI now fails when a high or critical advisory affects what the app ships (docs/SECURITY.md).
- The Content Security Policy is now enforced, so the browser refuses scripts, frames and connections from anywhere the app doesn't use. CI checks every commit for leaked secrets. The security review and its results are in docs/SECURITY.md, and docs/DEPLOYMENT.md has a new step for turning on App Check.

### Fixed

- Link previews in WhatsApp, Facebook and Messenger now show the page's picture on the live site; the picture's address pointed to `localhost` on a self-hosted server.
- Deploys: the production image builds again; its install step was missing the `patches/` folder (the next-themes fix), so every image build and deploy stopped there.
- Deploys: the Firestore security rules and indexes are published from the repository in every Deploy run, before the new version starts, so a new server never runs without its rules (needs the new `FIREBASE_DEPLOY_SA` secret, docs/DEPLOYMENT.md). On the server, Caddy now does all compression, which keeps the app's Node process free for requests.
- Photos: a picked photo up to 20 MB (covers a typical 10-12 MB phone photo) is compressed toward 500 KB before upload, stepping quality down and then the photo's size itself for busy photos that resist compression, instead of always uploading at a fixed quality that could land well over that for detailed photos.
- Add sibling: a person with no parents yet can also get an unknown father placeholder in one tap, instead of only the full "add a parent" form, so the brother or sister form opens right away; the placeholder can be renamed afterwards like anyone else.
- Family card: moving between families now selects the person, and switching to the Tree, List or Circle centres on them instead of showing the tree from them; switching to the Family card opens the family of whoever is selected. Each parent and child also has a *Details* button, so their details open without leaving the family.
- Details panel: a husband's or wife's marriage date can now be set, and when someone married more than once, the marriages can be put in order (1st, 2nd …), which the Family card and the tree follow.
- Translations: eight unused messages were removed, `pnpm i18n:check` now fails on messages nothing uses, and a test keeps the Bangla wording to the glossary and the polite আপনি form.
- Dark mode: every screen and view was checked in dark mode, and the add-relative menu, the colours legend, the statistics and the guest explanation now announce their title to screen readers. The selected person's bar reads the name you see.
- Screen readers: the Tree view's cards now read their full name (with years and "deceased"), and the expand, add and arrow buttons are no longer inside the list of people, as accessibility checkers expect.

### Added

- Phase 8 (in progress), getting ready for v1.0:
  - **Landing page:** what শিকড় is and one button to start, with a sample family that draws itself, three reasons to use it, the four views and the privacy promise, in Bangla and English. It loads quickly and creates nothing until you press Start.
  - **Help and Privacy pages** in both languages: answers to the common questions, and what is stored, where, who can see it and how to remove it.
  - **A first visit that guides you:** choose Bangla or English, name the oldest ancestor you remember, then add their children, and a few short tips show how to choose a person, add relatives, switch views and undo. Every step can be skipped. Each view also shows one tip the first time it opens.
  - **Keeping a guest's trees safe:** a small card suggests a free account when a guest's tree reaches five people, on their third visit, and before their first export. *Not now* hides it for a week.
  - **Celebrations:** a burst of confetti and a message when a tree reaches 10, 50 or 100 people or five generations, once each (no confetti with reduced motion).
  - **Generations in the Tree view:** "Generation 1", "Generation 2" … ("১ম প্রজন্ম", "২য় প্রজন্ম" …) along the side, so you always know which generation a row is.
  - **Minimap** on computers for big trees: the whole tree in miniature with the part on screen outlined; press or drag in it to go there.
  - Search engines and link previews: page titles and descriptions in both languages, a sitemap, link previews with a picture in WhatsApp and Facebook, and an app icon.
- Phase 7, pictures, PDFs and backups:
  - **Save or share** (the download button in the header, or the menu on phones): save the Tree, Family card, Circle or List as a picture (PNG) or a document (PDF), to share straight from a phone (WhatsApp and others) or download. Bangla names come out exactly as on screen, conjuncts and vowel signs intact, because the browser draws every letter.
  - **Everything, not just the screen:** the whole tree as it is unfolded, or with *Include folded branches*; a title and subtitle; the colour key, photos and today's date if wanted; standard, high or highest quality. Exports are always light, even in dark mode. The choices are remembered.
  - **Paper:** A4, A3, Letter, or one page that fits everything, automatic or chosen orientation; shrink a big tree onto one page (with a warning when names get too small) or print it at full size across several pages, with overlap and corner marks to join them.
  - **Family sheet:** the Family card's family on one page, every marriage with its own children.
  - **The List on paper:** pages with the title on the first and page numbers on all, or the browser's own print for selectable text.
  - **Progress and Cancel**, and the page stays responsive while a big export runs.
  - **Backup (JSON file):** everything in a tree in one file, guests included, with photo links; a later version can restore it.
- **Show [name]'s family:** for a husband or wife who married into the family and whose parents are in the tree, the details panel and the person menu show the tree from their parents.
- **A warning before leaving** the page while a change is still on its way to the server (for example while offline).
- Phase 6, more ways to see the family:
  - **Family card:** one family at a time, the simplest view on a phone: the parents above, brothers and sisters beside, the couple in the middle and their children below, each with "N children ›". Tap anyone to open their family; the browser's Back button, a *Back to …* button and a breadcrumb take you back up, and a swipe moves between brothers and sisters. With more than one marriage, choose whose children to show ("1st wife: …", "2nd wife: …", or all). Empty places offer *Add father*, *Add mother*, *Add a wife* or *Add children*. Screen readers hear which family is shown, and the other views follow the same person.
  - **List view:** the family as an indented outline with d'Aboville numbers (1, 1.1, 1.1.2 …, in Bangla digits in Bangla), photos, years, profession, husbands and wives, and which mother or father a child is from when a parent had more than one family. Branches open and close like the tree, and long lists stay fast (only the rows on screen are drawn). The selected row adds a relative or moves a child up or down among their brothers and sisters; on a computer, rows can also be dragged. It is fully usable with the keyboard and a screen reader (arrow keys, Home/End, Enter for details, Alt+↑/↓ to move).
  - **Circle view:** the family as rings around the person in the centre, one ring per generation, each person's slice sized by their descendants and coloured by branch, generation or gender. Names follow the arcs or run outward when there is room; the rest show when you point at or tap a person, with their husbands or wives. Double-tap someone (or *Put … in the centre*) to zoom into their part of the family, and use the breadcrumb to go back. Show 2 to 8 generations; arrow keys move in, out and around.
  - **Ancestors:** *Show ancestors* (in a person's menu or details) turns the Tree view into that person's pedigree: parents to the right, father above mother, up to six generations, with an arrow to go further back and a way back to the family tree.
  - **Colours legend:** a palette button in the Tree and Circle views explains the colours: which branch, which generation, or man and woman.
  - **Moving between views** keeps the selected person and who the family is shown from.
  - **Everyone:** the List view can also show everyone in the tree at once, as a table on a computer and cards on a phone: find people by name in either script or by nickname, sort by name, year of birth or generation, and filter by living or deceased, men or women, generation and family branch.
- Phase 5, person details and photos:
  - **Full details:** birth and death dates that can be just a year or "about", places, profession, education, up to three phone numbers, an email address, present and permanent addresses, a description, and up to 20 details of your own (such as a blood group). Fields check themselves as you type, in Bangla or English, and accept Bangla digits; the form saves only what changed, as before.
  - **Details at a glance:** the panel shows a person's details with tappable phone numbers and email, their age or age at death, and gentle warnings about unlikely dates (died before being born, a parent younger than 12, alive at over 120). *Edit* switches to the form.
  - **"This is me":** mark yourself in a tree; a star shows on your card. The choice is yours alone, not shared with the tree.
  - **Photos:** take a photo or choose one (or drop it on a computer), crop it to a square with zoom and rotation, and watch it upload with Cancel and Retry. Photos show on the tree cards, in the details panel (tap for a large view), in pickers and lists, and as the dashboard cover. Replacing, removing and undoing work like any other change; old photos are deleted from Cloudinary only once nothing can bring them back. Photos need a connection and can be turned off per tree.
  - **Server:** signed Cloudinary uploads and photo deletion for owners and editors, with rate limits; deleting a tree, an account or a discarded guest tree deletes its photos too.
- Phase 4, the Tree view and building a family:
  - **Tree view:** a tidy family tree with husbands and wives side by side (two wives on either side), children under the right mother, dashed lines for divorce or separation, and cousin marriages shown once with a link to the other card. Pan and zoom, fit and centre, top-to-bottom or left-to-right, expand and collapse with "+N" counts (big trees open three generations deep), "show the tree from here" with a way back, and colours by branch, generation or gender. Cards wrap Bangla names correctly.
  - **Adding relatives in two taps:** the "+" on the selected person (in the bottom bar on phones) or a right-click or long-press menu offers a son or daughter, a husband or wife, a father or mother, a brother or sister, or someone already in the tree. *Add children* takes several names at once, each a son or daughter, in birth order, as one undo step; pasted lists become one row per name. Likely duplicates and unlikely dates ask first.
  - **Details panel:** names in Bangla and English, nickname, gender, living or not, and birth and death dates that save themselves as you type. The family section changes how a parent is related, a marriage's status and the children's order, removes a relationship, or moves someone with everyone below them under other parents. Deleting someone (alone or with their descendants) shows an Undo toast.
  - **Undo and redo** in the header, naming what they will change, and **Find someone** (Ctrl/⌘+K or "/"), which opens the branches on the way and centres the person.
  - **Keyboard:** arrow keys move between parents, children and the people beside them; Enter opens details; C, S and P add a child, spouse or parent; Del deletes; F fits. They work with a Bangla keyboard layout too.
  - **"Not yet in the tree":** people the tree can't reach from where it starts are listed with *Show* and *Connect*.
  - **Performance:** a benchmark (`pnpm bench:tree`) shows the 500-person tree rendering in under 0.2 s and panning at 53–60 fps at 4× CPU throttle; results in `docs/PERFORMANCE.md`.
  - Detail edits now move the tree's "last change" on the dashboard (at most once a minute).
- Phase 3, managing trees and accounts:
  - **Dashboard:** your trees, live, with the root person's initials, the number of people, the last change and your role. Create a tree with the oldest person you remember, rename it or add a description, and delete it (trees with more than ten people need their name typed).
  - **Editor frame:** each tree opens with a header (tree switcher, save status, statistics, tree settings, language and account), view tabs on desktop and a bottom bar with "More" on phones. The view and focus live in the link. Details open in a side panel on desktop and a drawer on phones. An empty tree offers "Add the first person"; until the views arrive, each view lists everyone in the tree.
  - **Tree settings** (names, card colours, photos, dates, the view a tree opens with) apply at once and can be undone. **Statistics** show people, generations, living and deceased, and the earliest birth year.
  - **Guest merge:** a guest who logs in to an existing account (email or Google) chooses, tree by tree, to move their trees into it or discard them. The choice survives a closed tab, and the guest account is removed afterwards.
  - **Deleting data:** registered users can delete their account and everything they own after confirming their email and password (or Google); guests can delete their guest data and start afresh.
  - **Server API:** merge tickets, the merge, account deletion and tree deletion, with rate limiting and tests that use real emulator sign-ins.
- Phase 2, the family data model underneath the editor:
  - **People and relationships:** types and schemas with the SRS field limits, partial dates in Bangla and English, display names in either language, and search across both scripts and nicknames.
  - **The graph engine:** families grouped by the other parent, descendant and ancestor trees that handle cousin marriages and adoption, and generations, numbering and "unplaced people". Validation stops loops (nobody can become their own ancestor) and more than one biological father or mother, and warns about unlikely dates and possible duplicates.
  - **Commands:** every change is an undoable command: add a person, several children at once, a spouse, a parent or a sibling; edit details; delete a person alone or with their descendants; link existing people; and change, reorder, move or remove relationships. Quick edits to the same person merge into one undo step.
  - **Security rules** for trees, people, relationships and sharing, tested path by path. Every command is checked against them on the Firebase emulator.
  - **Stores and the tree session:** the open tree renders from the device cache first, then keeps in sync live, with a saving/saved/offline status.
  - **Demo trees** of 10, 150, 500 and 2,000 people for local development (`pnpm seed`).
- Phase 1, authentication and guest sessions. Entering the app creates a guest that survives reloads and later visits; the landing page never creates one. Sign-up with email/password or Google keeps everything by linking to the guest. Also: log-in, password reset (which never reveals whether an account exists), email verification with a resend banner, and log-out. The header gets a guest chip that explains guest storage and an account menu. Settings cover name, language and theme, and the account's choices follow it to other devices. Google sign-in inside Facebook and other in-app browsers shows an "open in your browser" guide instead.
- Server foundation for Route Handlers: `verifyRequest()` (ID token with revocation check, App Check, guest policy), a shared error format with codes, and strict request validation. App Check with reCAPTCHA v3 in production once a site key is set. `/__/auth` is proxied to Firebase for redirect sign-in on the app's own domain.
- Security rules for user profiles (`users/{uid}`) with tests, and end-to-end tests for the guest and account flows that run against the emulators in CI.
- Deployment to the owner's Contabo VPS instead of Vercel: production Docker image, `/api/health`, Docker Compose stack with Caddy (automatic HTTPS), a one-time server setup script, a deploy script with automatic rollback, a GitHub Actions deploy workflow (enabled with the `DEPLOY_ENABLED` variable), a CI image build, and the owner guide `docs/DEPLOYMENT.md`.
- Phase 0 foundation: Next.js 16 app with Bangla and English routes (`/bn`, `/en`) and automatic language detection, a placeholder landing page with language and theme switches, design tokens for light and dark mode with an automated contrast check, Inter and Hind Siliguri fonts, the shadcn/ui component kit, and the product name শিকড় always shown in Bangla script.
- Developer tooling: ESLint with layering rules, Prettier, Husky and commitlint, Vitest, Playwright smoke and accessibility tests on mobile and desktop, Firebase Auth and Firestore emulators with a security-rules test harness, an emulator-only seed script, security headers, and GitHub Actions CI.
- Named the product **শিকড়**, always written in Bangla script in both languages (I18N-10); technical identifiers use the Latin `shikor` prefix.
- Planned the Family card (v1.0), Generation album (v1.1), Timeline (v1.2) and Family book (v1.2) in the SRS, Design Document and Implementation Plan. Later phases are renumbered: P11–P15.
- Project documentation baseline: Software Requirements Specification (`docs/SRS.md`), Design Document (`docs/DESIGN.md`), Implementation Plan (`docs/IMPLEMENTATION_PLAN.md`), `CLAUDE.md`, the `family-tree-dev` Claude skill, and this README and changelog.
