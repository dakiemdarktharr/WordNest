import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import {
  resolveAsset,
  contentType,
  isAppPage,
  CSP,
} from '../desktop/security.mjs';
import { desktopText } from '../desktop/text.mjs';
const root = path.resolve('dist');
void test('Desktop protocol serves bundled index and assets', () => {
  assert.equal(
    resolveAsset('wordnest://app/', root),
    path.join(root, 'index.html'),
  );
  assert.equal(
    resolveAsset('wordnest://app/assets/main.js', root),
    path.join(root, 'assets/main.js'),
  );
  assert.equal(contentType('main.js'), 'text/javascript;charset=utf-8');
});
void test('Desktop protocol rejects foreign origins and encoded traversal', () => {
  for (const url of [
    'https://app/index.html',
    'wordnest://other/index.html',
    'wordnest://user@app/',
    'wordnest://app:123/',
    'wordnest://app/%2e%2e%2fsecret',
    'wordnest://app/%5c..%5csecret',
    'wordnest://app/%00',
    'wordnest://app/%GG',
  ])
    assert.equal(resolveAsset(url, root), null, url);
});
void test('Only the app page is trusted, at any hash address', () => {
  for (const url of [
    'wordnest://app/',
    'wordnest://app/#',
    'wordnest://app/#/library',
    'wordnest://app/#/deck/abc?mode=test',
    'wordnest://app/#https://example.com/',
  ])
    assert.equal(isAppPage(url), true, url);
  for (const url of [
    'wordnest://app',
    'wordnest://app/index.html#/library',
    'wordnest://app/library',
    'wordnest://app/?next=1#/',
    'wordnest://app.evil/#/',
    'wordnest://other/#wordnest://app/',
    'wordnest://user@app/',
    'wordnest://app:123/',
    'https://app/',
    'file:///app/',
    'data:text/html,wordnest://app/',
    'about:blank',
    '',
    undefined,
  ])
    assert.equal(isAppPage(url), false, String(url));
});
void test('Desktop texts follow the system language', () => {
  for (const locale of ['vi', 'vi-VN', 'VI'])
    assert.equal(desktopText(locale).file, 'Tệp', locale);
  for (const locale of ['en-US', 'fr', 'ja', '', undefined])
    assert.equal(desktopText(locale).file, 'File', String(locale));
  const vi = desktopText('vi');
  const en = desktopText('en');
  assert.deepEqual(Object.keys(en), Object.keys(vi));
  for (const key of Object.keys(en)) assert.ok(en[key] && vi[key], key);
});
void test('Desktop and web content security policies stay in step', () => {
  const vercel = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
  );
  const web = vercel.headers
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === 'Content-Security-Policy').value;
  assert.equal(web, CSP + '; upgrade-insecure-requests');
});
