// Runs after `ng build`. GitHub Pages only serves files, so every route gets its own copy
// of index.html, and 404.html covers any other address.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist/scorekeeping-by-rounds';
const index = join(dist, 'index.html');

const paths = [...readFileSync('src/app/app.routes.ts', 'utf8').matchAll(/path: '([^']+)'/g)].map(match => match[1]);
if (paths.length === 0) {
  throw new Error('No routes found in src/app/app.routes.ts');
}

for (const path of paths) {
  mkdirSync(join(dist, path), { recursive: true });
  copyFileSync(index, join(dist, path, 'index.html'));
}
copyFileSync(index, join(dist, '404.html'));

console.log(`index.html copied to: ${paths.join(', ')}, 404.html`);
