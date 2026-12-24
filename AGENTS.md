# Notes for AI coding agents

WordNest is a vocabulary app: a static React site and an Electron desktop app built from the same code. The current code is on the `main` branch.

## Which guide to follow

| The person wants | Do this |
| --- | --- |
| A Mac app or installer | Follow [docs/BUILD-MACOS.md](docs/BUILD-MACOS.md) from top to bottom. It must run on a Mac. |
| The Windows app | Send them to the [latest release](https://github.com/dakiemdarktharr/WordNest/releases/latest). To build it on Windows: `npm ci`, then `npm run desktop:dist`. |
| To run the site or change code | See "Run it" in [README.md](README.md). |

## Rules

- Use Node.js 24 and `npm ci`. Do not swap the package manager or upgrade packages to get past an error.
- Do not edit source code just to make a build pass. Report the failing command and its output instead.
- Keep the desktop security settings in `desktop/main.mjs` and `desktop/security.mjs` as they are.
- `dist/`, `desktop-app/`, `release/` and `outputs/` are generated. Do not commit them.
- Before proposing a code change, run `npm test`, `npm run test:security`, `npm run lint` and `npm run build`.
