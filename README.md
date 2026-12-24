# WordNest

**Paste a word list. Learn it by heart.** WordNest turns plain text into flashcards, quizzes, typing drills and a matching game, then brings each word back just before you forget it. Free, no account, in English and Vietnamese.

**[Open the live app](https://wordnest-eta.vercel.app)** or [download it for Windows](https://github.com/dakiemdarktharr/WordNest/releases/latest) to study offline. On a Mac, ask your AI assistant to follow [the Mac build guide](docs/BUILD-MACOS.md).

![The WordNest front page: word cards standing in a nest woven from printed paper](docs/demo/redesign-home.jpg)

| Write it like a note | See it again at the right moment |
| --- | --- |
| ![A notepad on the left becomes a row of 3D word cards](docs/demo/redesign-note.jpg) | ![A word card climbing a 3D staircase of review dates](docs/demo/redesign-stairs.jpg) |

| Library and today's review | Studying a card |
| --- | --- |
| ![The library with the learner's own paper nest](docs/demo/redesign-library.jpg) | ![A flashcard with four rating buttons](docs/demo/redesign-card.jpg) |

## The design

The logo is a pair of cards carrying a four-point star, and the TXT format marks a right answer with `*`. The interface is built from those two things.

- **The star always means "right".** Yellow is kept for a remembered word, a right answer and the next step.
- **A deck looks like a pack of cards**, thicker when it holds more words. Every flashcard turns and can be thrown aside.
- **The nest is your progress.** It is woven from strips of paper printed with words, and each word you remember adds more strips. Drag it to look around.
- **One 3D scene runs through the front page.** The same seven cards stand in the nest, line up beside the note, stack for practice, climb the review stairs and return home. The note, the practice panel and the ratings are working parts of the app, not pictures.

All 3D models are generated in code with three.js, so there are no model files to download. Type is Dela Gothic One and Be Vietnam Pro, both free and self-hosted. Reduced motion and light, dark and system themes are supported, and the app still works where WebGL is not available.

## What it does

- **Four ways to practise and a test.** Flashcards, quiz, typing and matching. Missed questions come back until they are right. A test hides the answers until you hand it in and can be timed.
- **Spaced repetition.** Card ratings and quiz results feed one schedule: minutes for a forgotten word, days and then months for a known one. It is a small set of fixed rules, not an AI model or a tested prediction of memory.
- **Honest scores.** The score uses first attempts, even when a word is corrected later in the session.
- **Your own lists.** Paste text, import a UTF-8 TXT file ([format](docs/TXT-FORMAT.md)) or type words in. Files with mistakes are refused with the reason.
- **Your data stays with you.** Decks and progress live in the browser or desktop app. One JSON backup file moves them to another device.

## How it is built

| Part | Where |
| --- | --- |
| App frame, addresses, dialogs | `app/page.tsx`, `lib/router.ts` |
| Front page and its 3D scene | `components/landing.tsx`, `components/scene/` |
| Screens | `components/screens/`, `components/flashcards.tsx`, `components/quiz-session.tsx`, `components/match-game.tsx` |
| Study rules | `lib/learning.ts` (parsing, scoring, schedule), `lib/mastery.ts` (repeat until right) |
| Saving and backups | `lib/storage.ts`, `components/use-study-data.ts` |
| Languages | `lib/i18n.ts` |
| Desktop app | `desktop/` (Electron, sandboxed page, no network access) |

React 19, TypeScript, Vite, Tailwind CSS, Motion, three.js and Electron. The site is static files; there is no server or database. The 3D code loads separately from the rest of the app.

Security measures and limits are described in [docs/SECURITY.md](docs/SECURITY.md).

## Run it

You need Node.js 24 and npm.

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:3000/`. For the desktop app from source, use `npm run desktop`.

Checks:

```powershell
npm test
npm run test:security
npm run lint
npm run build
```

The browser walkthrough runs against a production build. Keep `npm run start -- --port 4173` open in one terminal and run this in another. It uses Microsoft Edge unless `WORDNEST_BROWSER_CHANNEL` names another browser.

```powershell
npm run test:journey
```

Windows packages come from `npm run desktop:dist`, and macOS packages from the [Mac build guide](docs/BUILD-MACOS.md). Hosting is covered in the [Vercel guide](docs/VERCEL.vi.md). Results from earlier releases are in the [acceptance record](docs/ACCEPTANCE.md).

## Known limits

- The web app needs a connection to open or reload. Once open, it keeps working offline. Use the desktop app for offline starts.
- Learning data does not sync between devices, browsers or the desktop app. Use a backup.
- A TXT file can hold up to 1,000 questions and 1,000,000 bytes, and a library up to 200 decks. Browser storage may fill sooner.
- Quizzes made from word pairs use other meanings in the same deck as wrong choices. Write your own choices where two meanings are close.
- Speech depends on the voices installed on the device.
- Windows installers are unsigned. Mac packages are built by the user, signed ad hoc and not notarized.
