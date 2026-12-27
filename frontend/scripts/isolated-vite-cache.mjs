import { rmSync } from 'node:fs';
import { join } from 'node:path';

export function isolatedViteCache(root) {
  const cache = join(root, 'node_modules', '.vite-script-' + process.pid);
  process.once('exit', () => rmSync(cache, { recursive: true, force: true }));
  return cache;
}
