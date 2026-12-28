import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { syncSocial } from './social.mjs';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jgKkAAAAASUVORK5CYII=',
  'base64',
);
const instagramCover = 'https://scontent.cdninstagram.com/cover.png?signed=short-lived';
const tiktokCover = 'https://p19-sign.tiktokcdn-us.com/cover.png?signed=short-lived';
const tiktokConfig = { TIKTOK_ACCESS_TOKEN: 'token-privado-tiktok' };
const instagramConfig = { INSTAGRAM_ACCESS_TOKEN: 'token-privado-instagram' };

const previous = {
  instagram: [{
    title: 'Publicación de archivo',
    url: 'https://www.instagram.com/p/archivo/',
    image: 'assets/feed/instagram-editorial.png',
    date: '2026-11-01T00:00:00.000Z',
  }],
  tiktok: [],
};

function instagramPost(id, properties = {}) {
  return {
    id: String(id),
    media_type: 'IMAGE',
    media_url: instagramCover,
    permalink: `https://www.instagram.com/p/publicacion${id}/?utm_source=api`,
    timestamp: `2026-12-${String(id).padStart(2, '0')}T15:00:00+0000`,
    alt_text: `Portada ${id}`,
    ...properties,
  };
}

function tiktokResponse(videos) {
  return Response.json({ data: { videos }, error: { code: 'ok' } });
}

function tiktokPost(properties = {}) {
  return {
    id: '7812345678901234567',
    create_time: 1798372800,
    cover_image_url: tiktokCover,
    share_url: 'https://www.tiktok.com/@brunohorna/video/7812345678901234567?utm_source=api',
    video_description: 'Actuación',
    ...properties,
  };
}

async function fixture(t, feed = previous) {
  const root = await mkdtemp(join(tmpdir(), 'bruno-redes-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const path = join(root, 'feed.js');
  const source = `window.BRUNO_FEED = ${JSON.stringify(feed)};\n`;
  await writeFile(path, source);
  const notes = [];
  return {
    root, path, source, notes,
    sync: (options) => syncSocial({ root, env: {}, log: (note) => notes.push(note), ...options }),
    read: async () => {
      const source = await readFile(path, 'utf8');
      const window = {};
      runInNewContext(source, { window });
      return JSON.parse(JSON.stringify(window.BRUNO_FEED));
    },
  };
}

function imageResponse() {
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
}

test('sin secretos conserva exactamente feed.js y evita llamadas', async (t) => {
  const { sync, source, path, root } = await fixture(t);
  assert.deepEqual(await sync({ fetcher: () => assert.fail('llamada inesperada') }), { changed: false, failures: 0 });
  assert.equal(await readFile(path, 'utf8'), source);
  assert.deepEqual(await readdir(root), ['feed.js']);
});

test('Instagram resuelve la cuenta profesional, ordena, limita y elige la portada de videos', async (t) => {
  const { sync, read, root, path, notes } = await fixture(t);
  let mediaRequests = 0;
  const fetcher = async (input) => {
    const url = new URL(input);
    if (url.hostname === 'graph.instagram.com') {
      assert.equal(url.searchParams.get('access_token'), instagramConfig.INSTAGRAM_ACCESS_TOKEN);
      if (url.pathname === '/v27.0/me') {
        return Response.json({ data: [{ user_id: '17841400008460056' }] });
      }
      assert.equal(url.pathname, '/v27.0/17841400008460056/media');
      assert.ok(url.searchParams.get('fields').includes('thumbnail_url'));
      assert.equal(url.searchParams.get('limit'), '20');
      mediaRequests++;
      return Response.json({ data: [
        ...Array.from({ length: 11 }, (_, index) => instagramPost(index + 1)),
        instagramPost(12, { media_type: 'VIDEO', media_url: 'https://scontent.cdninstagram.com/video.mp4',
          thumbnail_url: instagramCover, alt_text: 'Portada <nueva>' }),
        instagramPost(13, { thumbnail_url: 'https://example.org/trampa.png', permalink: 'https://example.org/' }),
        null,
      ] });
    }
    assert.equal(url.href, instagramCover);
    return imageResponse();
  };

  assert.deepEqual(await sync({ env: instagramConfig, fetcher }), { changed: true, failures: 0 });
  assert.equal(mediaRequests, 1);
  const { instagram, tiktok } = await read();
  assert.equal(instagram.length, 6);
  assert.equal(instagram[0].title, 'Portada <nueva>');
  assert.match(instagram[0].image, /^assets\/feed\/instagram-12-[a-f0-9]{16}\.png$/);
  assert.equal(instagram[0].date, '2026-12-12T15:00:00.000Z');
  assert.deepEqual(await readFile(join(root, instagram[0].image)), png);
  assert.equal(instagram[5].title, 'Portada 7');
  assert.equal(instagram[0].url, 'https://www.instagram.com/p/publicacion12/');
  assert.deepEqual(tiktok, []);
  const output = await readFile(path, 'utf8');
  assert.doesNotMatch(output + notes.join(' '), /token-privado|short-lived|<nueva>/);
  assert.deepEqual(await sync({ env: instagramConfig, fetcher }), { changed: false, failures: 0 });
});

test('un error de Instagram no impide guardar un TikTok válido', async (t) => {
  const { sync, read, notes } = await fixture(t);
  const fetcher = async (input, options) => {
    const url = new URL(input);
    if (url.hostname === 'graph.instagram.com') {
      return Response.json({ error: { message: 'detalle-privado' } }, { status: 401 });
    }
    if (url.hostname === 'open.tiktokapis.com') {
      assert.equal(url.pathname, '/v2/video/list/');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, `Bearer ${tiktokConfig.TIKTOK_ACCESS_TOKEN}`);
      assert.deepEqual(JSON.parse(options.body), { max_count: 20 });
      return tiktokResponse([tiktokPost()]);
    }
    assert.equal(url.href, tiktokCover);
    return imageResponse();
  };
  assert.deepEqual(await sync({ env: { ...instagramConfig, ...tiktokConfig }, fetcher }), { changed: true, failures: 1 });
  const { instagram, tiktok } = await read();
  assert.deepEqual(instagram, previous.instagram);
  assert.equal(tiktok.length, 1);
  assert.equal(tiktok[0].title, 'Actuación');
  assert.match(tiktok[0].image, /^assets\/feed\/tiktok-7812345678901234567-[a-f0-9]{16}\.png$/);
  assert.equal(tiktok[0].url, 'https://www.tiktok.com/@brunohorna/video/7812345678901234567');
  assert.equal(tiktok[0].date, new Date(1798372800 * 1000).toISOString());
  assert.doesNotMatch(notes.join(' '), /detalle-privado|token-privado/);
});

test('TikTok conserva inmediatamente el token rotado, aunque después falle el listado', async (t) => {
  const { sync, path, source, notes } = await fixture(t);
  const events = [];
  const env = {
    TIKTOK_REFRESH_TOKEN: 'refresh-anterior',
    TIKTOK_CLIENT_KEY: 'cliente',
    TIKTOK_CLIENT_SECRET: 'secreto',
    TIKTOK_SECRET_WRITER: 'secret-writer',
    GITHUB_REPOSITORY: 'ejemplo/web',
  };
  const fetcher = async (input, options) => {
    const url = new URL(input);
    if (url.pathname === '/v2/oauth/token/') {
      events.push('renovar');
      assert.equal(options.body.get('refresh_token'), 'refresh-anterior');
      assert.equal(options.body.get('grant_type'), 'refresh_token');
      return Response.json({ access_token: 'acceso-nuevo', refresh_token: 'refresh-nuevo' });
    }
    events.push('listar');
    assert.equal(options.headers.Authorization, 'Bearer acceso-nuevo');
    return Response.json({ error: { code: 'internal_error' } });
  };
  const saveRefreshToken = async (_env, value) => events.push(value);
  assert.deepEqual(await sync({ env, fetcher, saveRefreshToken }), { changed: false, failures: 1 });
  assert.deepEqual(events, ['refresh-anterior', 'renovar', 'refresh-nuevo', 'listar']);
  assert.equal(await readFile(path, 'utf8'), source);
  assert.doesNotMatch(notes.join(' '), /acceso-nuevo|refresh-nuevo|secret-writer/);
});

test('una portada temporalmente caída aprovecha una imagen local previa para la misma publicación', async (t) => {
  const { sync, read, root } = await fixture(t);
  await mkdir(join(root, 'assets/feed'), { recursive: true });
  await writeFile(join(root, previous.instagram[0].image), png);
  const fetcher = async (input) => {
    const url = new URL(input);
    if (url.hostname === 'graph.instagram.com') return Response.json({
      data: [instagramPost(8, { permalink: previous.instagram[0].url, alt_text: 'Título actualizado' })],
    });
    return new Response(null, { status: 503 });
  };
  assert.deepEqual(await sync({ env: { ...instagramConfig, INSTAGRAM_USER_ID: '17841400008460056' }, fetcher }),
    { changed: true, failures: 0 });
  assert.equal((await read()).instagram[0].image, previous.instagram[0].image);
  assert.equal((await read()).instagram[0].title, 'Título actualizado');
});

test('ignora una portada de otro dominio y conserva los datos ante un listado inutilizable', async (t) => {
  const { sync, path, source } = await fixture(t);
  const fetcher = async (input) => {
    assert.equal(new URL(input).hostname, 'open.tiktokapis.com');
    return tiktokResponse([tiktokPost({ cover_image_url: 'https://tiktokcdn-us.com.example.com/portada.png' })]);
  };
  assert.deepEqual(await sync({ env: tiktokConfig, fetcher }), { changed: false, failures: 1 });
  assert.equal(await readFile(path, 'utf8'), source);
});

test('un listado confirmado sin publicaciones retira únicamente las portadas generadas obsoletas', async (t) => {
  const generated = 'assets/feed/tiktok-12-abcdef0123456789.png';
  const initialFeed = { ...previous, tiktok: [{ ...tiktokPost(), image: generated }] };
  const { sync, read, root } = await fixture(t, initialFeed);
  await mkdir(join(root, 'assets/feed'), { recursive: true });
  await writeFile(join(root, generated), png);
  await writeFile(join(root, previous.instagram[0].image), png);
  assert.deepEqual(await sync({ env: tiktokConfig, fetcher: async () => tiktokResponse([]) }), { changed: true, failures: 0 });
  assert.deepEqual(await read(), previous);
  assert.deepEqual(await readdir(join(root, 'assets/feed')), ['instagram-editorial.png']);
});
