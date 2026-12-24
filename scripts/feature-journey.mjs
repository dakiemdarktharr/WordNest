import { expect } from '@playwright/test';

// Colours the dark theme must produce, from app/globals.css.
const DARK_PAGE = 'rgb(14, 20, 49)';
const DARK_WRONG_ANSWER = 'rgb(84, 36, 47)';
const RIGHT_ANSWER = 'rgb(255, 203, 61)';

/** "Import a word list" in an empty library, "Import list" once it has decks. */
export const importButton = (page) =>
  page.getByRole('button', { name: /^Import (a word )?list$/ });
/** Pick one of the ways to study on a deck page, by clicking its card. */
export async function chooseWay(page, name) {
  await page
    .locator('label.way')
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
  await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
}
export const startButton = (page) => page.locator('.setup button.primary');

/** Runs against the bundled renderer on both OSes, as well as production web. */
export async function featureJourney(page, check, snapshot) {
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('wordnest:v1')));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const finish = button('See results');
  const next = button('Next question');
  const retry = button('Try it again');
  const prompt = page.locator('h2.prompt');
  const feedback = page.locator('output.feedback');
  async function openLibrary() {
    await page.locator('nav.tabs a[href="#/library"]').click();
    await expect(page.locator('ul.decks')).toBeVisible();
  }
  async function openDeck(title) {
    await openLibrary();
    await page
      .locator('a.deck')
      .filter({ has: page.getByText(title, { exact: true }) })
      .click();
    await expect(page.locator('.ways-grid')).toBeVisible();
  }
  await openLibrary();
  await check(
    'light/dark theme applies to app and dialogs and survives reload',
    async () => {
      if (
        await page
          .locator('html')
          .evaluate((el) => el.classList.contains('dark'))
      )
        await button('Switch to light colours').click();
      const light = await page
        .locator('body')
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      await button('Switch to dark colours').click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      await expect(page.locator('body')).not.toHaveCSS(
        'background-color',
        light,
      );
      await expect(page.locator('body')).toHaveCSS(
        'background-color',
        DARK_PAGE,
      );
      await page.reload();
      await expect(button('Switch to light colours')).toBeVisible();
      await button('Type words').click();
      await expect(page.getByRole('dialog')).toHaveCSS(
        'background-color',
        DARK_PAGE,
      );
    },
  );
  const dialog = page.getByRole('dialog');
  await check(
    'create vocabulary manually validates rows and persists an additional deck',
    async () => {
      const save = dialog.getByRole('button', {
        name: 'Create deck',
        exact: true,
      });
      await dialog
        .getByLabel('Deck name', { exact: true })
        .fill('Fruits manual');
      await save.click();
      await expect(dialog.getByRole('alert')).toContainText(
        'needs both a word and a meaning',
      );
      const rows = [
        ['apple', 'quả táo'],
        ['pear', 'quả lê'],
        ['grape', 'quả nho'],
      ];
      for (let i = 0; i < rows.length; i++) {
        if (i)
          await dialog
            .getByRole('button', { name: 'Add a row', exact: true })
            .click();
        await dialog
          .getByLabel('Word ' + (i + 1), { exact: true })
          .fill(rows[i][0]);
        await dialog
          .getByLabel('Meaning ' + (i + 1), { exact: true })
          .fill(rows[i][1]);
      }
      await snapshot('06-create-dark');
      await save.click();
      await expect(dialog).not.toBeVisible();
      const data = await stored();
      expect(data.decks).toHaveLength(2);
      expect(data.decks[0].source).toBe(
        'apple :: quả táo\npear :: quả lê\ngrape :: quả nho',
      );
      await chooseWay(page, 'Flashcards');
      await startButton(page).click();
      await page.locator('.flash-card').click();
      await expect(page.locator('.back-face')).toHaveAttribute(
        'aria-hidden',
        'false',
      );
      await expect(page.locator('.back-face .flash-word')).toHaveText(
        'quả táo',
      );
      await page.locator('a.back').click();
    },
  );
  await chooseWay(page, 'Quiz');
  await page.getByRole('switch', { name: 'Shuffle', exact: true }).uncheck();
  await startButton(page).click();
  async function answer(text) {
    await page
      .locator('.answers button.answer')
      .filter({ has: page.getByText(text, { exact: true }) })
      .click();
  }
  /** Reload where we are, then come back through the deck's resume link. */
  async function resume() {
    const address = page.url();
    expect(address).toMatch(/#\/session\/[\w-]+$/);
    await page.reload();
    await expect(page).toHaveURL(address);
    await expect(prompt).toBeVisible();
    await openDeck('Fruits manual');
    await page.locator('a.resume').click();
    await expect(page).toHaveURL(address);
    await expect(prompt).toBeVisible();
  }
  await check(
    'practice advances after mistakes, repeats wrong questions later and requires 100% completion',
    async () => {
      await answer('quả lê');
      await expect(feedback).toContainText('Answer: quả táo');
      await expect(page.locator('.answer.wrong')).toHaveCSS(
        'background-color',
        DARK_WRONG_ANSWER,
      );
      const pending = await stored();
      await resume();
      expect(await stored()).toEqual(pending);
      await expect(feedback).toContainText('Answer: quả táo');
      await expect(button('Previous')).not.toBeVisible();
      await next.click();
      await expect(prompt).toHaveText('pear');
      await answer('quả lê');
      await next.click();
      await expect(prompt).toHaveText('grape');
      await answer('quả nho');
      await expect(finish).not.toBeVisible();
      await next.click();
      await expect(prompt).toHaveText('apple');
      await answer('quả nho');
      await expect(retry).toBeVisible();
      await expect(next).not.toBeVisible();
      await resume();
      await expect(prompt).toHaveText('apple');
      await expect(feedback).toContainText('Answer: quả táo');
      await expect(finish).not.toBeVisible();
      await retry.click();
      await expect(feedback).toBeEmpty();
      await answer('quả táo');
      await expect(page.locator('.answer.right')).toHaveCSS(
        'background-color',
        RIGHT_ANSWER,
      );
      await snapshot('07-practice-dark');
      await finish.click();
      await expect(
        page.getByRole('heading', { name: 'You got them all in the end' }),
      ).toBeVisible();
      await expect(page.locator('.result')).toContainText(
        'It took 5 answers to finish.',
      );
      await expect(page.locator('.result-score')).toHaveText('2/3');
      const done = await stored();
      expect(done.sessions[0].mastery.queue).toEqual([]);
      expect(done.sessions[0].mastery.attempts).toBe(5);
      expect(
        Object.values(done.sessions[0].answers).filter((a) => a.correct),
      ).toHaveLength(2);
      expect(done.reviews[done.decks[0].id + ':q1'].wrong).toBe(1);
      expect(done.reviews[done.decks[0].id + ':q1'].interval).toBe(1 / 1440);
      expect(done.reviews[done.decks[0].id + ':q2'].interval).toBe(1);
      await button('Switch to light colours').click();
      await page.reload();
      await expect(button('Switch to dark colours')).toBeVisible();
      expect(await stored()).toEqual(done);
    },
  );
  await check(
    'writing repeats mistakes after other questions and cannot finish early, including after reload',
    async () => {
      await openDeck('Fruits manual');
      await chooseWay(page, 'Typing');
      await page
        .getByRole('switch', { name: 'Shuffle', exact: true })
        .uncheck();
      await startButton(page).click();
      await expect(prompt).toHaveText('quả táo');
      for (const [i, word] of [
        'wrong',
        'pear',
        'wrong',
        'apple',
        'grape',
      ].entries()) {
        expect((await stored()).sessions[0].index).toBe([0, 1, 2, 0, 2][i]);
        await page
          .getByRole('textbox', { name: 'Your answer', exact: true })
          .fill(word);
        await button('Check answer').click();
        if (i === 0) await resume();
        if (i < 4) {
          await expect(finish).not.toBeVisible();
          expect((await stored()).sessions[0].finishedAt).toBeNull();
        }
        await (i === 4 ? finish : next).click();
      }
      await expect(page.locator('.result')).toBeVisible();
      const done = await stored();
      expect(done.sessions[0].mastery.attempts).toBe(5);
      expect(
        Object.values(done.sessions[0].answers).filter((a) => a.correct),
      ).toHaveLength(1);
      expect(done.sessions[0].finishedAt).not.toBeNull();
    },
  );
  await check(
    'multiple-choice retry requires the exact answer set; failed save cannot unlock the next question',
    async () => {
      await openLibrary();
      await importButton(page).click();
      const importer = page.getByRole('dialog');
      await importer.locator('input[type=file]').setInputFiles({
        name: 'Multiple answers.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(
          '1. Pick two fruits [1*] apple [2*] pear [3] chair',
        ),
      });
      await importer
        .getByRole('button', { name: 'Create deck', exact: true })
        .click();
      await chooseWay(page, 'Quiz');
      await startButton(page).click();
      const box = (name) => page.getByRole('checkbox', { name, exact: true });
      const submit = button('Check answer');
      await expect(page.getByRole('checkbox')).toHaveCount(3);
      await expect(submit).toBeDisabled();
      // The whole answer row is the control: its text toggles the box once.
      const chairRow = page
        .locator('label.answer')
        .filter({ has: page.getByText('chair', { exact: true }) });
      await chairRow.getByText('chair', { exact: true }).click();
      await expect(box('chair')).toBeChecked();
      await expect(submit).toBeEnabled();
      await chairRow.getByText('chair', { exact: true }).click();
      await expect(box('chair')).not.toBeChecked();
      await expect(submit).toBeDisabled();
      await box('apple').check();
      await submit.click();
      await expect(feedback).toContainText('Not quite.');
      await expect(page.locator('label.answer.right')).toHaveCount(2);
      await expect(box('apple')).toBeDisabled();
      await expect(finish).not.toBeVisible();
      await retry.click();
      await expect(feedback).toBeEmpty();
      for (const name of ['apple', 'pear', 'chair'])
        await expect(box(name)).not.toBeChecked();
      const before = await stored();
      await box('apple').check();
      await box('pear').check();
      await page.evaluate(() => {
        window.wordnestStorageDescriptor = Object.getOwnPropertyDescriptor(
          Storage.prototype,
          'setItem',
        );
        Storage.prototype.setItem = () => {
          throw new DOMException('quota', 'QuotaExceededError');
        };
      });
      try {
        await submit.click();
        await expect(page.getByRole('alert')).toContainText(
          'That change was not saved.',
        );
        await expect(finish).not.toBeVisible();
        expect(await stored()).toEqual(before);
      } finally {
        await page.evaluate(() => {
          Object.defineProperty(
            Storage.prototype,
            'setItem',
            window.wordnestStorageDescriptor,
          );
          delete window.wordnestStorageDescriptor;
        });
      }
      await submit.click();
      await expect(feedback).toContainText('Right.');
      await expect(page.getByRole('alert')).not.toBeVisible();
      await finish.click();
      await expect(page.locator('.result')).toBeVisible();
      expect((await stored()).sessions[0].finishedAt).not.toBeNull();
      expect((await stored()).sessions[0].mastery.attempts).toBe(2);
    },
  );
  await check(
    'visible word-count choice rejects invalid counts and practices exactly the chosen subset until all correct',
    async () => {
      await openDeck('Fruits manual');
      await chooseWay(page, 'Quiz');
      const count = page.getByRole('spinbutton', {
        name: 'Questions',
        exact: true,
      });
      const start = startButton(page);
      await expect(count).toBeVisible();
      for (const invalid of ['', '0', '-1', '1.5', '4']) {
        await count.fill(invalid);
        await expect(start).toBeDisabled();
      }
      await count.fill('2');
      await expect(start).toBeEnabled();
      await snapshot('08-study-count');
      const before = await stored();
      await start.click();
      await expect(prompt).toBeVisible();
      const selected = (await stored()).sessions[0];
      expect(selected.questions).toHaveLength(2);
      const first = selected.questions[0];
      await answer(first.choices.find((c) => !c.correct).text);
      await next.click();
      await expect(prompt).toHaveText(selected.questions[1].prompt);
      await answer(selected.questions[1].choices.find((c) => c.correct).text);
      await expect(finish).not.toBeVisible();
      await next.click();
      await expect(prompt).toHaveText(first.prompt);
      await answer(first.choices.find((c) => c.correct).text);
      await finish.click();
      await expect(page.locator('.result-score')).toHaveText('1/2');
      await expect(page.locator('.result')).toContainText(
        'It took 3 answers to finish.',
      );
      await expect(page.locator('.review-list li')).toHaveCount(2);
      const done = await stored();
      expect(done.sessions[0].mastery.queue).toEqual([]);
      expect(done.sessions[0].mastery.attempts).toBe(3);
      const deck = done.decks.find((d) => d.id === selected.deckId);
      const excluded = deck.questions.find(
        (q) => !selected.questions.some((s) => s.id === q.id),
      );
      expect(done.reviews[deck.id + ':' + excluded.id]).toEqual(
        before.reviews[deck.id + ':' + excluded.id],
      );
    },
  );
}
