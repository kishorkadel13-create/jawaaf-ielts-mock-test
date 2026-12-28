import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { hlsPackage, protectedPlaylist, sendCourseHls } from '../src/utils/courseHls.js';

const env = {
  COURSE_HLS_VERSIONS: '{"sample":"v1"}',
  COURSE_CDN_ORIGIN: 'https://media.example.test',
  COURSE_CDN_KEY_ID: 'test',
  COURSE_CDN_PRIVATE_KEY: 'fixture',
};
test('HLS is opt-in for each lesson, requiring a complete CDN setup', () => {
  assert.equal(hlsPackage('other', env), null);
  for (const key of Object.keys(env)) assert.equal(hlsPackage('sample', { ...env, [key]: '' }), null);
  assert.equal(hlsPackage('sample', env).base, 'https://media.example.test/courses/sample/v1/');
});
test('manifests keep both levels and segments behind the lesson session', () => {
  for (const path of ['master.m3u8','360.m3u8','480-000002.ts']) {
    assert.equal(protectedPlaylist('#EXTM3U\n'+path, 'abc'), '#EXTM3U\nvideo?session=abc&hls='+path);
  }
  for (const path of ['../other.ts','https://example.test','malformed','#EXT-X-KEY:URI="link"']) {
    assert.throws(() => protectedPlaylist('#EXTM3U\n'+path, 'abc'));
  }
});
test('redirect is scoped to a single private segment with a short expiry', async () => {
  const config = hlsPackage('sample', env);
  config.privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({type:'pkcs8',format:'pem'});
  const headers = {};
  const res = { set(name, value) { headers[name] = value; }, sendStatus: code => code,
    redirect: (code, url) => ({ code, url: new URL(url) }) };
  for (const file of ['../master.m3u8','480-0.ts','file.mp4',['720.m3u8']]) {
    assert.equal(await sendCourseHls(res, config, file, 'abc'), 404);
  }
  const { code, url } = await sendCourseHls(res, config, '720-000003.ts', 'abc');
  assert.equal(code, 302);
  assert.equal(headers['Cache-Control'], 'private, no-store');
  assert.equal(url.pathname, '/courses/sample/v1/720-000003.ts');
  assert.ok(url.searchParams.get('Signature'));
  assert.equal(url.searchParams.get('Key-Pair-Id'), 'test');
  const ttl = Number(url.searchParams.get('Expires')) - Date.now()/1000;
  assert.ok(ttl > 55 && ttl <= 61);
});
