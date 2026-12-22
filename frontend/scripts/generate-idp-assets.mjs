import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const names = {
  logo: ['idp-logo.svg', 'idp-logo.png'],
  certificate: ['idp-certificate.png', 'idp-certificate.webp'],
};
const directories = ['image/pricing', 'images/pricing'];

function imageSize(path) {
  const bytes = readFileSync(path);
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Some uploaded certificates have a .png filename but contain JPEG data.
    let offset = 2;
    while (offset + 3 < bytes.length) {
      if (bytes[offset++] !== 0xff) break;
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) break;
      const length = bytes.readUInt16BE(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 8) {
        return { width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
      }
      offset += length;
    }
  }
  if (bytes.length >= 24 && bytes.toString('hex', 0, 8) === '89504e470d0a1a0a') {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length >= 30 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    const kind = bytes.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
    if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const bits = bytes.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

export function createIdpAssetManifest(root) {
  const output = resolve(root, 'src/components/pricing/idpAssets.generated.json');
  const assets = Object.fromEntries(Object.entries(names).map(([key, candidates]) => {
    for (const directory of directories) {
      const name = candidates.find(candidate => existsSync(join(root, 'public', directory, candidate)));
      if (name) return [key, '/' + directory + '/' + name];
    }
    return [key, null];
  }));
  const certificate = assets.certificate && imageSize(join(root, 'public', assets.certificate.slice(1)));
  assets.certificateSize = certificate && certificate.width > 0 && certificate.height > 0 ? certificate : null;
  if (!assets.certificateSize) assets.certificate = null;
  const contents = JSON.stringify(assets, null, 2) + '\n';
  if (!existsSync(output) || readFileSync(output, 'utf8') !== contents) writeFileSync(output, contents);
}

export function idpAssetsPlugin() {
  let root;
  return {
    name: 'jawaaf-idp-assets',
    configResolved(config) {
      root = config.root;
      createIdpAssetManifest(root);
    },
    configureServer(server) {
      const update = path => {
        if (!directories.some(directory => names.logo.concat(names.certificate).some(name => resolve(path) === resolve(root, 'public', directory, name)))) return;
        createIdpAssetManifest(root);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', update).on('change', update).on('unlink', update);
      server.httpServer?.once('close', () => {
        server.watcher.off('add', update).off('change', update).off('unlink', update);
      });
    },
  };
}
