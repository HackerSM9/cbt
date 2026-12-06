import { copyFile, mkdir, rm } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
const assets = [
  'index.html', 'account.html', 'confetti-preview.html', 'app.js',
  'account-auth.js', 'account-home.js', 'account-page.js',
  'style.css', 'account.css', 'logo.jpg', 'fav.ico',
];
await Promise.all(assets.map((name) => copyFile(new URL(`../${name}`, import.meta.url), new URL(name, dist))));
