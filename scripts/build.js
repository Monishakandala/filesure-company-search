import { cp, mkdir, rm, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const item of ['index.html', 'assets', 'src', 'companies.csv']) {
  await access(join(root, item));
  await cp(join(root, item), join(out, item), { recursive: true });
}
console.log('Built static site in dist/');
