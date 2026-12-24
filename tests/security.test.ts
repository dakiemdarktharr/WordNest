import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  emptyData,
  makeSession,
  parseTxt,
  reviewKey,
  type StudyData,
} from '../lib/learning.ts';
import { answerMastery } from '../lib/mastery.ts';
import { parseBackup } from '../lib/storage.ts';

// A small, legitimate library with a part-finished written session.
function library(): StudyData {
  const deck = {
    id: 'deck-1',
    title: 'Words',
    source: 'a :: b\nc :: d',
    createdAt: 1,
    questions: parseTxt('a :: b\nc :: d').questions,
  };
  const session = makeSession(deck, 'write', 2, false, 0, false);
  return {
    ...emptyData(),
    decks: [deck],
    reviews: {
      [reviewKey(deck.id, 'q1')]: {
        due: Date.now(),
        interval: 0.5,
        repetitions: 1,
        starred: true,
        correct: 1,
        wrong: 0,
      },
    },
    sessions: [answerMastery(session, [], 'wrong')],
  };
}
const RESERVED = ['__proto__', 'constructor', 'toString', 'hasOwnProperty'];
// Edit the serialised text, so that "__proto__" is a real key as in a file.
const inject = (raw: string, after: string, extra: string) => {
  assert.ok(raw.includes(after), after);
  return raw.replace(after, after + extra);
};

void test('a legitimate backup is returned unchanged', () => {
  const data = library();
  assert.deepEqual(parseBackup(JSON.stringify(data)), data);
});

void test('ids that collide with object properties are refused', () => {
  for (const name of RESERVED) {
    const raw = JSON.stringify(library());
    // Deck, question and choice ids, each renamed everywhere it is used.
    for (const [from, to] of [
      ['"deck-1"', `"${name}"`],
      ['"q1"', `"${name}"`],
      ['"id":"1"', `"id":"${name}"`],
    ]) {
      assert.ok(raw.includes(from), from);
      assert.throws(() => parseBackup(raw.replaceAll(from, to)), name + from);
    }
    const data = library();
    data.sessions[0].id = name;
    assert.throws(() => parseBackup(JSON.stringify(data)), name);
  }
});

void test('prototype keys in reviews and answers are refused', () => {
  const review = JSON.stringify(Object.values(library().reviews)[0]);
  const answer = '{"selected":[],"typed":"x","correct":false}';
  for (const name of RESERVED) {
    const raw = JSON.stringify(library());
    assert.throws(
      () => parseBackup(inject(raw, '"reviews":{', `"${name}":${review},`)),
      name,
    );
    assert.throws(
      () => parseBackup(inject(raw, '"answers":{', `"${name}":${answer},`)),
      name,
    );
  }
  assert.equal(Object.hasOwn(Object.prototype, 'selected'), false);
});

void test('unknown keys are dropped at every level', () => {
  const data = library();
  let raw = JSON.stringify(data);
  const junk = '"__proto__":{"polluted":1},"constructor":2,"junk":"x",';
  // After every "{" except the two maps whose keys are data.
  raw = raw.replace(/\{(?!})/g, (brace, at: number) =>
    /"(reviews|answers)":$/.test(raw.slice(0, at)) ? brace : brace + junk,
  );
  const parsed = parseBackup(raw);
  assert.deepEqual(parsed, data);
  assert.doesNotMatch(JSON.stringify(parsed), /junk|polluted|constructor/);
  assert.equal('polluted' in {}, false);
});

void test('deeply nested junk cannot reach storage', () => {
  const depth = 200_000;
  const nested = '['.repeat(depth) + ']'.repeat(depth);
  const raw = inject(JSON.stringify(library()), '{', `"junk":${nested},`);
  assert.deepEqual(Object.keys(parseBackup(raw)).sort(), [
    'decks',
    'reviews',
    'sessions',
    'version',
  ]);
});

void test('huge, infinite and negative numbers are refused', () => {
  const raw = JSON.stringify(library());
  for (const field of [
    'createdAt',
    'due',
    'interval',
    'repetitions',
    'correct',
    'wrong',
    'startedAt',
    'attempts',
  ])
    for (const value of ['1e308', '1e400', '-1', '"5"']) {
      const hostile = raw.replace(
        new RegExp(`"${field}":[0-9.]+`),
        `"${field}":${value}`,
      );
      assert.notEqual(hostile, raw, field);
      assert.throws(() => parseBackup(hostile), field + '=' + value);
    }
});

void test('values that only look like an allowed kind or mode are refused', () => {
  const raw = JSON.stringify(library());
  for (const [from, to] of [
    ['"kind":"pair"', '"kind":["pair"]'],
    ['"mode":"write"', '"mode":["write"]'],
    ['"mode":"write"', '"mode":{"toString":1}'],
  ])
    assert.throws(() => parseBackup(raw.replaceAll(from, to)), to);
});

void test('files over 12 MB are refused before parsing', () => {
  assert.throws(() => parseBackup(' '.repeat(12_000_001)), /12 MB/);
});

// A time budget for the worst shape allowed: every id lookup at full length.
void test('a file near the size limit is checked in seconds', () => {
  const questions = Array.from({ length: 1000 }, (_, i) => ({
    id: 'q' + i,
    prompt: 'p',
    choices: [{ id: '1', text: 'a', correct: true }],
    explanation: '',
    kind: 'pair' as const,
  }));
  const deck = { id: 'd', title: 't', source: '', createdAt: 0, questions };
  const sessions = Array.from({ length: 100 }, (_, i) => ({
    id: 's' + i,
    deckId: 'd',
    mode: 'practice' as const,
    // Reversed, so that a linear search walks the whole list each time.
    questions: [...questions].reverse(),
    answers: {},
    index: 999,
    startedAt: 0,
    deadline: null,
    finishedAt: null,
    reverse: false,
    mastery: {
      queue: questions.map((q) => q.id),
      attempts: 0,
      feedback: null,
    },
  }));
  const raw = JSON.stringify({ ...emptyData(), decks: [deck], sessions });
  assert.ok(raw.length < 12_000_000, String(raw.length));
  const started = performance.now();
  assert.equal(parseBackup(raw).sessions.length, 100);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 5000, `took ${Math.round(elapsed)} ms`);
});

type Rule = { source: string; headers: { key: string; value: string }[] };
const vercel = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
) as { headers: Rule[] };
// Enough for the patterns this file uses; not a general path-to-regexp.
const headersFor = (path: string, key: string) =>
  vercel.headers
    .filter((rule) => new RegExp(`^${rule.source}$`).test(path))
    .flatMap((rule) => rule.headers)
    .filter((header) => header.key === key)
    .map((header) => header.value);
const csp = () =>
  new Map(
    headersFor('/', 'Content-Security-Policy')[0]
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values.join(' ')]),
  );

void test('production CSP allows only same-origin scripts and no framing', () => {
  const policy = csp();
  assert.equal(policy.get('default-src'), "'none'");
  assert.equal(policy.get('script-src'), "'self'");
  assert.equal(policy.has('script-src-elem'), false);
  assert.equal(policy.has('script-src-attr'), false);
  assert.doesNotMatch([...policy.values()].join(' '), /unsafe-eval|\*|http/);
  for (const name of [
    'frame-ancestors',
    'object-src',
    'base-uri',
    'form-action',
  ])
    assert.equal(policy.get(name), "'none'", name);
});

void test('every path gets the security headers', () => {
  for (const path of ['/', '/index.html', '/assets/a-1.js', '/og.png'])
    for (const key of [
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'X-Frame-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'Cross-Origin-Opener-Policy',
      'Cross-Origin-Resource-Policy',
    ])
      assert.equal(headersFor(path, key).length, 1, `${path} ${key}`);
});

void test('only the link preview image may be read cross-origin', () => {
  const corp = (path: string) =>
    headersFor(path, 'Cross-Origin-Resource-Policy');
  assert.deepEqual(corp('/og.png'), ['cross-origin']);
  for (const path of ['/', '/index.html', '/assets/og.png', '/og.png.js'])
    assert.deepEqual(corp(path), ['same-origin'], path);
  assert.match(headersFor('/assets/a-1.js', 'Cache-Control')[0], /immutable/);
  assert.deepEqual(headersFor('/index.html', 'Cache-Control'), []);
});

void test('a long hostile word list is read quickly', () => {
  const blank = '1. word\n' + '\n'.repeat(400_000) + '[1*] a\n[2] b';
  const many = Array.from(
    { length: 999 },
    (_, i) => `${i + 1}. q\n[1*] a\n[2] b\n${'\n'.repeat(900)}`,
  ).join('');
  const started = performance.now();
  parseTxt(blank);
  parseTxt(many);
  assert.ok(performance.now() - started < 3000);
});
