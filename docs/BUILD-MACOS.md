# Build the WordNest installer on a Mac

This guide is written for an AI agent working on the person's Mac. A person can follow it too. The result is a `.dmg` installer made on, and for, that Mac.

**To start, the person can paste this to their AI:**

> Clone the `main` branch of https://github.com/dakiemdarktharr/WordNest and follow `docs/BUILD-MACOS.md` to build the Mac installer. Ask me before installing any software or replacing an app I already have.

## Before you start

Run each check and compare.

| Check | Needed |
| --- | --- |
| `uname -s` | `Darwin`. Mac packages cannot be built on Windows or Linux. |
| `sw_vers -productVersion` | 13 or newer |
| `uname -m` | `arm64` (Apple Silicon) or `x86_64` (Intel). You need this in step 2. |
| `xcode-select -p` | Prints a path. If not, ask the person, then run `xcode-select --install`. |
| `node -v` | `v24` |
| `node -p process.arch` | `arm64` on Apple Silicon, `x64` on Intel. If an Apple Silicon Mac prints `x64`, Node is running under Rosetta: install the Apple Silicon version. |
| `df -h .` | About 5 GB free |

If Node 24 is missing, ask the person before installing it from https://nodejs.org or with their version manager. No Apple Developer account is needed, and no command here needs `sudo`.

## 1. Get the code

```bash
git clone --branch main https://github.com/dakiemdarktharr/WordNest.git
cd WordNest
npm ci
```

Use `main`. Other branches hold the older design.

## 2. Build

Apple Silicon (`arm64`):

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run desktop:dist:mac -- --arm64
```

Intel (`x86_64`):

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run desktop:dist:mac -- --x64
```

The first run downloads Electron and the packaging tools. A warning about large chunks is normal.

Success means `release/` holds both files, where `<version>` is the version in `package.json` and `<arch>` is `arm64` or `x64`:

- `WordNest-<version>-<arch>.dmg`
- `WordNest-<version>-<arch>.zip`

## 3. Test the packages

```bash
npm run test:mac
```

This unpacks both files into `outputs/`, checks the signature, chip type and version, and uses the app the way a learner would. It takes several minutes and uses a temporary profile, so the person's own words are not touched. Continue only if it ends with `PASS Mac distribution checks`.

## 4. Install

1. If WordNest is already in Applications, ask the person to open it and export a backup first, then quit it.
2. Open the file: `open release/WordNest-*.dmg`.
3. Ask the person to drag **WordNest** into **Applications**, choosing **Replace** if asked. Saved words are kept outside the app.
4. Eject the disk image and open WordNest from Applications.

An app built and opened on the same Mac normally opens without a warning.

## Giving the file to someone else

Send the `.dmg` that matches their chip. The app is signed ad hoc, not by a registered Apple developer, so a Mac that downloads it will say it cannot verify the developer. After trying to open it once, that person can go to **System Settings → Privacy & Security → Open Anyway**, if they trust the sender.

Removing the warning needs a paid Apple Developer account and notarization, which this project does not set up. Never turn off Gatekeeper to get around it.

## If something fails

| What you see | What to do |
| --- | --- |
| `npm ci` complains about the Node version | Switch to Node 24, delete `node_modules`, run `npm ci` again. |
| `xcrun: error: invalid active developer path` | Install the command line tools: `xcode-select --install`. |
| A download fails or times out | Check the connection and run the same command again. |
| `hdiutil` reports `Resource busy` | Eject any mounted WordNest disk image and build again. |
| `test:mac` cannot find a file | Build for this Mac's own chip. The test looks for that one. |
| macOS says the app is damaged | Rebuild and rerun step 3. Do not turn off security checks. |
| Anything else | Stop, and show the person the command and its full error. Do not change source code to get past it. |

## Report back

Tell the person the full path of the `.dmg`, the version, the chip it is for, whether step 3 passed, and that it is not notarized by Apple.
