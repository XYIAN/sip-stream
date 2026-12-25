// Runs after `next build`: writes public/sw.js with the list of files this build needs offline.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';

const PAGES = ['/', '/new', '/play', '/deck', '/past', '/safety'];
const PUBLIC_FILES = ['/cup.webp', '/icon-192.png', '/icon-512.png'];
const NEEDED = /\.(js|css|woff2)$/;

const build = (await readFile('.next/BUILD_ID', 'utf8')).trim();
const files = await readdir('.next/static', { recursive: true });
const assets = [
  ...files.filter(file => NEEDED.test(file)).map(file => `/_next/static/${file}`),
  ...PUBLIC_FILES,
].sort();

const template = await readFile('scripts/service-worker.js', 'utf8');
const version = createHash('sha256')
  .update(build + template + assets.join())
  .digest('hex')
  .slice(0, 12);

const worker = template
  .replace("'__VERSION__'", JSON.stringify(version))
  .replace("['__PAGES__']", JSON.stringify(PAGES))
  .replace("['__ASSETS__']", JSON.stringify(assets, null, 2));
if (worker.includes("'__")) throw new Error('A placeholder in service-worker.js was not filled in');

await writeFile('public/sw.js', worker);
console.log(`Service worker ${version}: ${PAGES.length} pages, ${assets.length} files`);
