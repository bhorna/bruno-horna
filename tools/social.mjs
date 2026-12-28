import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE_ROOT = fileURLToPath(new URL('../docs/', import.meta.url));
const FEED_LIMIT = 6;
const REQUEST_LIMIT = 20;
const IMAGE_LIMIT = 4 * 1024 * 1024;
const ASSET_DIR = 'assets/feed';
const GRAPH_VERSION = 'v27.0';
const CDN_HOSTS = {
  instagram: ['cdninstagram.com', 'fbcdn.net', 'instagram.com'],
  tiktok: ['tiktokcdn.com', 'tiktokcdn-us.com'],
};

class SyncError extends Error {}

async function fetchJson(fetcher, url, options, label) {
  try {
    const response = await fetcher(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new SyncError(`${label} (HTTP ${response.status})`);
    return await response.json();
  } catch (error) {
    if (error instanceof SyncError) throw error;
    throw new SyncError(`${label} (respuesta ilegible o problema de conexión)`);
  }
}

function httpsUrl(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  return url;
}

function postUrl(value, network) {
  const url = httpsUrl(value);
  if (!url || ![network + '.com', 'www.' + network + '.com'].includes(url.hostname)) return null;
  const path = network === 'instagram'
    ? /^\/(?:p|reel|tv)\/[a-zA-Z0-9_-]+\/?$/
    : /^\/@[a-zA-Z0-9_.-]+\/video\/\d+\/?$/;
  if (!path.test(url.pathname)) return null;
  const pathname = url.pathname.replace(/\/$/, '');
  url.hostname = 'www.' + network + '.com';
  url.pathname = network === 'instagram' ? pathname + '/' : pathname;
  url.search = '';
  url.hash = '';
  return url.href;
}

function titleFrom(values, fallback) {
  const title = values.find((value) => typeof value === 'string' && value.trim());
  if (!title) return fallback;
  const characters = [...title.replace(/\s+/g, ' ').trim()];
  return characters.length <= 100 ? characters.join('') : characters.slice(0, 99).join('') + '…';
}

function candidate({ id, title, url, date, imageUrl }, network) {
  const permalink = postUrl(url, network);
  if (typeof id !== 'string' || !/^\d{1,25}$/.test(id) || !permalink || !Number.isFinite(date)) {
    return null;
  }
  const timestamp = new Date(date);
  if (!Number.isFinite(timestamp.getTime())) return null;
  return { id, title, url: permalink, date: timestamp.toISOString(), imageUrl };
}

async function getInstagram(env, fetcher) {
  const token = env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) return null;

  let userId = env.INSTAGRAM_USER_ID?.trim();
  if (!userId) {
    const profileUrl = new URL(`https://graph.instagram.com/${GRAPH_VERSION}/me`);
    profileUrl.searchParams.set('fields', 'user_id');
    profileUrl.searchParams.set('access_token', token);
    const profile = await fetchJson(fetcher, profileUrl, {}, 'Instagram /me');
    userId = String(profile?.user_id ?? profile?.data?.[0]?.user_id ?? '');
  }
  if (!/^\d{1,25}$/.test(userId)) throw new SyncError('Instagram no devolvió un ID de cuenta válido');

  const url = new URL(`https://graph.instagram.com/${GRAPH_VERSION}/${userId}/media`);
  url.searchParams.set('fields', 'id,alt_text,media_type,media_url,thumbnail_url,permalink,timestamp');
  url.searchParams.set('limit', String(REQUEST_LIMIT));
  url.searchParams.set('access_token', token);
  const result = await fetchJson(fetcher, url, {}, 'Instagram /media');
  if (result?.error || !Array.isArray(result?.data)) throw new SyncError('Instagram /media devolvió datos inesperados');

  const types = new Map([['IMAGE', 'Foto de Instagram'], ['CAROUSEL_ALBUM', 'Carrusel de Instagram'], ['VIDEO', 'Video de Instagram']]);
  return result.data.map((post) => candidate({
    id: post?.id,
    title: titleFrom([post?.alt_text], types.get(post?.media_type) ?? 'Publicación de Instagram'),
    url: post?.permalink,
    date: typeof post?.timestamp === 'string' ? Date.parse(post.timestamp) : NaN,
    imageUrl: post?.media_type === 'VIDEO' ? post.thumbnail_url : post?.media_url,
  }, 'instagram'));
}

function saveGithubRefreshToken(env, value) {
  // Passing the new token over stdin keeps it out of CLI arguments and workflow logs.
  const result = spawnSync('gh', ['secret', 'set', 'TIKTOK_REFRESH_TOKEN', '--repo', env.GITHUB_REPOSITORY], {
    env: { PATH: env.PATH, HOME: env.HOME, GH_TOKEN: env.TIKTOK_SECRET_WRITER, GH_PROMPT_DISABLED: '1' },
    input: value,
    stdio: ['pipe', 'ignore', 'ignore'],
    timeout: 15000,
  });
  if (result.status !== 0) throw new SyncError('No se pudo guardar el token de TikTok en los secretos de GitHub');
}

async function getTikTokToken(env, fetcher, saveRefreshToken) {
  const accessToken = env.TIKTOK_ACCESS_TOKEN?.trim();
  if (accessToken) return accessToken;

  const refreshToken = env.TIKTOK_REFRESH_TOKEN?.trim();
  if (!refreshToken) return null;
  if (!env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET || !env.TIKTOK_SECRET_WRITER ||
      !/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY ?? '')) {
    throw new SyncError('La renovación de TikTok necesita la configuración de GitHub Actions indicada en REDES.md');
  }

  // Check that the runner can write the secret before TikTok invalidates the old token.
  await saveRefreshToken(env, refreshToken);
  const result = await fetchJson(fetcher, 'https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_key: env.TIKTOK_CLIENT_KEY,
      client_secret: env.TIKTOK_CLIENT_SECRET,
      refresh_token: refreshToken,
    }),
  }, 'Renovación de TikTok');

  const renewed = result?.refresh_token;
  if (typeof renewed !== 'string' || !renewed) throw new SyncError('TikTok no devolvió el token de renovación');
  if (renewed !== refreshToken) await saveRefreshToken(env, renewed);
  if (typeof result?.access_token !== 'string' || !result.access_token) {
    throw new SyncError('TikTok no devolvió un token de acceso válido');
  }
  return result.access_token;
}

async function getTikTok(env, fetcher, saveRefreshToken) {
  const token = await getTikTokToken(env, fetcher, saveRefreshToken);
  if (!token) return null;

  const url = new URL('https://open.tiktokapis.com/v2/video/list/');
  url.searchParams.set('fields', 'id,title,video_description,share_url,cover_image_url,create_time');
  const result = await fetchJson(fetcher, url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ max_count: REQUEST_LIMIT }),
  }, 'Listado de TikTok');
  if (result?.error?.code !== 'ok' || !Array.isArray(result?.data?.videos)) {
    throw new SyncError('TikTok no devolvió un listado válido');
  }

  return result.data.videos.map((post) => candidate({
    id: post?.id,
    title: titleFrom([post?.title, post?.video_description], 'Video de TikTok'),
    url: post?.share_url,
    date: Number.isSafeInteger(post?.create_time) && post.create_time > 0 ? post.create_time * 1000 : NaN,
    imageUrl: post?.cover_image_url,
  }, 'tiktok'));
}

function cdnUrl(value, network) {
  const url = httpsUrl(value);
  return url && CDN_HOSTS[network].some((host) => url.hostname === host || url.hostname.endsWith('.' + host))
    ? url
    : null;
}

const IMAGE_FORMATS = {
  'image/jpeg': { extension: 'jpg', signature: 'ffd8ff' },
  'image/png': { extension: 'png', signature: '89504e470d0a1a0a' },
  'image/webp': { extension: 'webp', signature: '52494646', webp: true },
};

async function downloadImage(fetcher, value, network) {
  const url = cdnUrl(value, network);
  if (!url) throw new SyncError('Origen de miniatura inesperado');

  const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
  const format = IMAGE_FORMATS[response.headers.get('content-type')?.split(';')[0]];
  if (!response.ok || !format?.signature || !response.body || Number(response.headers.get('content-length')) > IMAGE_LIMIT) {
    await response.body?.cancel();
    throw new SyncError('Respuesta de miniatura inválida');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.byteLength;
    if (length > IMAGE_LIMIT) throw new SyncError('Miniatura demasiado grande');
    chunks.push(chunk);
  }

  const data = Buffer.concat(chunks, length);
  if (!data.subarray(0, format.signature.length / 2).equals(Buffer.from(format.signature, 'hex')) ||
      (format.webp && data.toString('ascii', 8, 12) !== 'WEBP')) {
    throw new SyncError('El contenido de la miniatura no coincide con su formato');
  }
  return { data, extension: format.extension };
}

async function createCards(posts, prior, network, fetcher, root) {
  const candidates = posts.filter(Boolean).sort((left, right) => right.date.localeCompare(left.date));
  const previousByUrl = new Map(prior.map((post) => [postUrl(post?.url, network), post?.image]));
  const entries = [];
  const images = new Map();
  const seen = new Set();
  for (const { id, title, url, date, imageUrl } of candidates) {
    if (seen.has(url)) continue;
    seen.add(url);

    let image;
    try {
      const { data, extension } = await downloadImage(fetcher, imageUrl, network);
      const hash = createHash('sha256').update(data).digest('hex').slice(0, 16);
      image = `${ASSET_DIR}/${network}-${id}-${hash}.${extension}`;
      images.set(image, data);
    } catch {
      const previous = previousByUrl.get(url);
      if (typeof previous === 'string' && /^assets\/feed\/(?:[\w.-]+\/)*[\w.-]+\.(?:avif|jpeg|jpg|png|webp)$/i.test(previous) &&
          previous.split('/').every((segment) => segment !== '..' && segment !== '.') &&
          (await stat(join(root, previous)).catch(() => null))?.isFile()) {
        image = previous;
      }
    }
    if (image) entries.push({ title, url, image, date });
    if (entries.length === FEED_LIMIT) break;
  }
  if (posts.length && !entries.length) throw new SyncError('No se encontró ninguna publicación con datos y miniatura utilizables');
  return { entries, images };
}

function parseFeed(source) {
  if (source === null) return { instagram: [], tiktok: [] };
  const match = source.match(/^\s*window\.BRUNO_FEED\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  const data = match && JSON.parse(match[1]);
  if (!Array.isArray(data?.instagram) || !Array.isArray(data?.tiktok)) {
    throw new SyncError('El archivo feed.js debe asignar un objeto JSON con instagram y tiktok a window.BRUNO_FEED');
  }
  return { instagram: data.instagram, tiktok: data.tiktok };
}

async function writeAtomic(path, data) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, data, { flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function syncSocial({
  root = SITE_ROOT,
  env = process.env,
  fetcher = globalThis.fetch,
  saveRefreshToken = saveGithubRefreshToken,
  log = console.log,
} = {}) {
  const feedPath = join(root, 'feed.js');
  const source = await readFile(feedPath, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  const previous = parseFeed(source);
  const feed = { ...previous };
  const collected = await Promise.allSettled([
    getInstagram(env, fetcher).then((posts) => posts && createCards(posts, previous.instagram, 'instagram', fetcher, root)),
    getTikTok(env, fetcher, saveRefreshToken).then((posts) => posts && createCards(posts, previous.tiktok, 'tiktok', fetcher, root)),
  ]);

  let failures = 0;
  let succeeded = 0;
  for (const [index, network] of ['instagram', 'tiktok'].entries()) {
    const result = collected[index];
    if (result.status === 'rejected') {
      failures++;
      const message = result.reason instanceof SyncError ? result.reason.message : 'Error de sincronización';
      log(`${network}: ${message}. Se conserva el feed existente.`);
    } else if (result.value === null) {
      log(`${network}: sin credenciales, se conserva el feed existente.`);
    } else {
      const { entries, images } = result.value;
      try {
        if (images.size) await mkdir(join(root, ASSET_DIR), { recursive: true });
        for (const [path, data] of images) {
          await writeAtomic(join(root, path), data);
        }
        feed[network] = entries;
        succeeded++;
        log(`${network}: ${entries.length} publicaciones disponibles.`);
      } catch {
        failures++;
        log(`${network}: no se pudieron escribir las miniaturas. Se conserva el feed existente.`);
      }
    }
  }
  if (!succeeded) return { changed: false, failures };

  const updated = `window.BRUNO_FEED = ${JSON.stringify(feed, null, 2).replaceAll('<', '\\u003c')};\n`;
  if (updated === source) return { changed: false, failures };
  await writeAtomic(feedPath, updated);

  const imagesInUse = new Set(Object.values(feed).flat().map((post) => post?.image));
  for (const { image } of Object.values(previous).flat().filter(Boolean)) {
    if (typeof image === 'string' && /^assets\/feed\/(instagram|tiktok)-\d{1,25}-[a-f0-9]{16}\.(jpg|png|webp)$/.test(image) &&
        !imagesInUse.has(image)) {
      await rm(join(root, image), { force: true });
    }
  }
  return { changed: true, failures };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { failures } = await syncSocial();
    process.exitCode = failures ? 1 : 0;
  } catch {
    console.error('No se pudo leer o actualizar feed.js. Revisá su formato y los permisos de escritura.');
    process.exitCode = 1;
  }
}
