import { _electron as electron, expect } from '@playwright/test';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
const output = path.resolve('outputs/desktop-smoke-' + Date.now());
await mkdir(output, { recursive: true });
const profile = path.join(output, 'profile');
const executablePath = path.resolve(
  process.env.WORDNEST_EXECUTABLE || 'release/win-unpacked/WordNest.exe',
);
const env = { ...process.env, WORDNEST_TEST_USER_DATA: profile };
delete env.ELECTRON_RUN_AS_NODE;
const errors = [];
const importButton = (page) =>
  page.getByRole('button', { name: /^Import (a word )?list$/ });
const libraryData = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wordnest:v1')));
const chooseWay = async (page, name) => {
  await page
    .locator('label.way')
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
  await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
};
async function launch() {
  const app = await electron.launch({
    executablePath,
    args: ['--wordnest-smoke'],
    env,
    timeout: 30000,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.waitForURL('wordnest://app/');
  await expect(importButton(page)).toBeVisible();
  return { app, page };
}
let active;
try {
  let { app, page } = await launch();
  active = app;
  const security = await app.evaluate(({ BrowserWindow }) => {
    const prefs =
      BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return {
      sandbox: prefs.sandbox,
      contextIsolation: prefs.contextIsolation,
      nodeIntegration: prefs.nodeIntegration,
    };
  });
  expect(security).toEqual({
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
  });
  expect(await page.evaluate(() => typeof window.require)).toBe('undefined');
  expect(await page.evaluate(() => window.wordnestDesktop?.isDesktop)).toBe(
    true,
  );
  expect(
    await page.evaluate(async () => {
      try {
        await fetch('https://example.com');
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
  // Exercise the native menu -> isolated preload -> import dialog.
  await app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu().getMenuItemById('import-txt').click(),
  );
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'Desktop vocabulary.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('1. câu hỏi 1? [1] A [2] B [3*] C [4] D'),
  });
  await expect(dialog.locator('.import-preview .success-line')).toContainText(
    '1 word is ready',
  );
  await dialog
    .getByRole('button', { name: 'Create deck', exact: true })
    .click();
  await chooseWay(page, 'Quiz');
  await page.locator('.setup button.primary').click();
  await expect(page.locator('.answers button.answer')).toHaveCount(4);
  await page
    .locator('.answers button.answer')
    .filter({ has: page.getByText('C', { exact: true }) })
    .click();
  // Single-answer practice is graded on selection; no extra submit click.
  await expect(
    page.getByRole('button', { name: 'Check answer', exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole('button', { name: 'See results', exact: true }),
  ).toBeVisible();
  await expect(page.locator('output.feedback')).toHaveClass(/right/);
  await expect(page.locator('output.feedback')).toContainText('Right.');
  const stored = await libraryData(page);
  expect(stored.decks).toHaveLength(1);
  expect(Object.values(stored.sessions[0].answers)[0].correct).toBe(true);
  // In-app addresses live in the fragment; a reload has to come back to them
  // with the isolated preload still in place.
  const sessionAddress = 'wordnest://app/#/session/' + stored.sessions[0].id;
  expect(page.url()).toBe(sessionAddress);
  await page.reload();
  await expect(page).toHaveURL(sessionAddress);
  await expect(page.locator('output.feedback')).toContainText('Right.');
  expect(await libraryData(page)).toEqual(stored);
  expect(await page.evaluate(() => typeof window.require)).toBe('undefined');
  expect(await page.evaluate(() => window.wordnestDesktop?.isDesktop)).toBe(
    true,
  );
  // --wordnest-smoke deliberately hides the native window. Its compositor
  // may never produce a screenshot frame on Windows CI. Verify DOM/storage
  // here; the browser journey captures the same renderer for documentation.
  await app.close();
  active = undefined;
  ({ app, page } = await launch());
  active = app;
  await page
    .locator('a.deck')
    .filter({ has: page.getByText('Desktop vocabulary', { exact: true }) })
    .click();
  await expect(page.locator('a.resume')).toContainText('Continue');
  const deckAddress = 'wordnest://app/#/deck/' + stored.decks[0].id;
  await expect(page).toHaveURL(deckAddress);
  await page.reload();
  await expect(page).toHaveURL(deckAddress);
  await expect(
    page.getByRole('heading', { name: 'Desktop vocabulary' }),
  ).toBeVisible();
  await chooseWay(page, 'Flashcards');
  await page.locator('.setup button.primary').click();
  await expect(page).toHaveURL(deckAddress + '/cards');
  await page.locator('.flash-card').click();
  await expect(page.locator('.back-face')).toHaveAttribute(
    'aria-hidden',
    'false',
  );
  await expect(page.locator('.back-face .flash-word')).toHaveText('C');
  // The speaker button goes through the preload from a route address. The main
  // process refuses any sender that is not the app page, fragment or not.
  const waveFile = path.join(profile, 'speech-test.wav');
  await rm(waveFile, { force: true });
  const listen = page.getByRole('button', { name: /^Listen to: / });
  await listen.click();
  await expect(listen).toBeEnabled({ timeout: 60000 });
  await expect(page.locator('.speech-error')).not.toBeVisible();
  expect((await readFile(waveFile)).length).toBeGreaterThan(1000);
  const bookmark = page.getByRole('button', { name: /^Bookmark / });
  await bookmark.click();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  // "Good" is the rating that used to be "remembered".
  await page.getByRole('button', { name: /^Good/ }).click();
  const after = await libraryData(page);
  expect(
    Object.values(after.reviews).some((r) => r.starred && r.interval >= 1),
  ).toBe(true);
  // On desktop the home address is the library, never the website front page.
  await page.locator('a.brand').click();
  await expect(page).toHaveURL('wordnest://app/#/');
  await expect(page.locator('ul.decks')).toBeVisible();
  // Native Save As is intentionally replaced only in this test process.
  const backupPath = path.join(output, 'backup.json');
  await app.evaluate(
    ({ session }, savePath) =>
      session.defaultSession.once('will-download', (_event, item) =>
        item.setSavePath(savePath),
      ),
    backupPath,
  );
  await page
    .getByRole('button', { name: 'Save a backup', exact: true })
    .click();
  await expect
    .poll(async () => {
      try {
        return JSON.parse(await readFile(backupPath, 'utf8')).decks.length;
      } catch {
        return 0;
      }
    })
    .toBe(1);
  console.log(
    'Available voices:',
    await page.evaluate(() =>
      speechSynthesis
        .getVoices()
        .map((v) => ({ name: v.name, lang: v.lang, local: v.localService })),
    ),
  );
  await page.locator('a.deck').first().click();
  await expect(page).toHaveURL(deckAddress);
  await rm(waveFile, { force: true });
  const speech = await page.evaluate(() =>
    window.wordnestDesktop.speak('resilient'),
  );
  expect(speech.ok, JSON.stringify(speech)).toBe(true);
  const wave = await readFile(waveFile);
  expect(wave.subarray(0, 4).toString()).toBe('RIFF');
  expect(wave.length).toBeGreaterThan(1000);
  expect(
    await page.evaluate(() => window.wordnestDesktop.speak('x'.repeat(501))),
  ).toEqual({ ok: false, error: 'invalid-text' });
  console.log('Native Windows speech:', speech.voice, wave.length, 'bytes');
  expect(errors).toEqual([]);
  await writeFile(
    path.join(output, 'result.json'),
    JSON.stringify(
      {
        passed: true,
        executablePath,
        security,
        checks: [
          'local bundled origin',
          'no renderer Node access',
          'external network blocked',
          'native import menu',
          'TXT file import',
          'four choices and C correct',
          'hash addresses survive reload',
          'session persistence after relaunch',
          'flashcard flip and scheduled review',
          'home address opens the library',
          'speech from a route address',
          'native backup download',
          'native speech audio and input limit',
        ],
        errors,
      },
      null,
      2,
    ),
  );
  console.log('PASS desktop smoke:', output);
} finally {
  if (active) await active.close();
}
