# Security

WordNest is a static web app and an Electron desktop app. It has no server of
its own and no accounts.

## Your data

- Decks and progress are kept in your browser's or desktop app's local storage,
  along with your language and theme choice. WordNest does not upload them.
- Anyone who can use your device or browser profile can read them. Local storage
  and backup files are not encrypted.
- The web host receives ordinary page requests (IP address, browser type), as
  any website does.
- Reading a word aloud on the web prefers a voice installed on your device. If
  only online voices are available, the browser sends the word to its voice
  provider. The desktop app uses the voices installed on your computer.

## What is protected

- **Imported files are untrusted.** A backup over 12 MB or with the wrong shape
  is refused, only known fields are kept, and answers are graded again. Imported
  text is shown as text, never run as code.
- **Web pages** may load scripts, fonts and data only from WordNest's own
  address. The site cannot be framed by another site.
- **Desktop app:** the page runs sandboxed with no Node.js access, cannot reach
  the network, open windows or leave the app's page, and is refused all device
  permissions. Words sent to speech travel as data, not as a command.

## Web headers

Set in [`vercel.json`](../vercel.json) and checked by tests.

| Header | Effect |
| --- | --- |
| `Content-Security-Policy` | Same-origin only; no inline or evaluated scripts, plugins, workers, media, forms or framing. Inline styles are allowed because the interface needs them. |
| `Strict-Transport-Security` | HTTPS only, for two years, including subdomains. |
| `X-Content-Type-Options` | No content type guessing. |
| `X-Frame-Options` | No framing, for older browsers. |
| `Referrer-Policy` | No referrer is sent to other sites. |
| `Permissions-Policy` | Camera, microphone, location, payment, clipboard and other device features are off. |
| `Cross-Origin-Opener-Policy` | Other sites' windows cannot reach this one. |
| `Cross-Origin-Resource-Policy` | Other sites cannot embed WordNest's files, except the link preview image `/og.png`. |

## Known limits

- Desktop installers are not signed with a paid publisher certificate, so your
  system cannot confirm who built them. Download them only from this project's
  GitHub releases and compare the published SHA-256.

## Checking

`npm test`, `npm run test:security` and `npm audit`.

## Reporting a problem

Use **Report a vulnerability** on the Security tab of the GitHub repository. If
that button is missing, open an issue that only asks for a private contact, with
no details. Say what you did, what happened and which version you used. Please
do not attach your own vocabulary files or backups.
