import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createIdpAssetManifest } from '../scripts/generate-idp-assets.mjs';

test('IDP assets are discovered on build and disappear when removed', async () => {
  const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const root = await mkdtemp(join(tmpdir(), 'jawaaf-idp-assets-'));
  try {
    const directory = join(root, 'public/image/pricing');
    const manifest = join(root, 'src/components/pricing/idpAssets.generated.json');
    await mkdir(directory, { recursive: true });
    await mkdir(dirname(manifest), { recursive: true });
    const readManifest = async () => JSON.parse(await readFile(manifest, 'utf8'));
    createIdpAssetManifest(root);
    assert.deepEqual(await readManifest(), { logo: null, certificate: null, certificateSize: null });
    // Existing images exercise file detection and dimensions in an isolated temporary directory.
    await copyFile(join(frontend, 'public/image/pricing/idp-logo.png'), join(directory, 'idp-logo.png'));
    await copyFile(join(frontend, 'public/image/pricing/jawaaf-journey.png'), join(directory, 'idp-certificate.png'));
    createIdpAssetManifest(root);
    assert.deepEqual(await readManifest(), { logo: '/image/pricing/idp-logo.png', certificate: '/image/pricing/idp-certificate.png', certificateSize: { width: 2172, height: 724 } });
    await rm(join(directory, 'idp-certificate.png'));
    createIdpAssetManifest(root);
    assert.equal((await readManifest()).certificate, null);
  } finally { await rm(root, { recursive: true, force: true }); }
});
