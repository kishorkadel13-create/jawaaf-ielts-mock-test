// Offline only. Produce a new immutable package, never overwrite a live lesson.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [source, destination] = process.argv.slice(2);
if (!source || !destination || !statSync(source).isFile()) {
  throw Error('Usage: node scripts/encode-course.mjs input.mp4 new-output-directory');
}
const root = resolve(destination);
mkdirSync(root);
const master = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-INDEPENDENT-SEGMENTS'];
const run = (...args) => spawnSync(process.env.FFMPEG || 'ffmpeg', args, { encoding: 'utf8' });
const probe = run('-hide_banner', '-i', resolve(source));
if (probe.error) throw probe.error;
const dimensions = probe.stderr.match(/Video:.*?\b(\d{2,5})x(\d{2,5})\b/);
if (!dimensions || Math.abs(Number(dimensions[1]) / Number(dimensions[2]) - 16 / 9) > 0.02) {
  throw Error('Expected a landscape 16:9 lesson');
}
for (const [height, width, rate] of [[360,640,420],[480,854,750],[720,1280,1450]]) {
  if (height > Number(dimensions[2])) continue;
  const result = run('-nostdin', '-v', 'error', '-n', '-i', resolve(source),
    '-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale=${width}:${height}:flags=lanczos,setsar=1,fps=24`,
    '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-crf', '23',
    '-maxrate', rate+'k', '-bufsize', (rate*2)+'k', '-g', '96', '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '80k', '-ar', '48000', '-ac', '2',
    '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod',
    '-hls_segment_filename', join(root, height+'-%06d.ts'), join(root, height+'.m3u8'));
  if (result.status !== 0) throw result.error || Error(result.stderr);
  const playlist = readFileSync(join(root, height+'.m3u8'), 'utf8');
  const segments = [...playlist.matchAll(/#EXTINF:([\d.]+),\r?\n([^\r\n]+)/g)];
  if (!segments.length || !playlist.includes('#EXT-X-ENDLIST')) throw Error('Incomplete HLS');
  let bytes = 0, peak = 0, duration = 0;
  for (const [, seconds, file] of segments) {
    const size = statSync(join(root, file)).size;
    bytes += size;
    duration += Number(seconds);
    peak = Math.max(peak, size*8 / Number(seconds));
  }
  const average = Math.ceil(bytes*8/duration);
  master.push(`#EXT-X-STREAM-INF:BANDWIDTH=${Math.ceil(peak)},AVERAGE-BANDWIDTH=${average},RESOLUTION=${width}x${height}`, height+'.m3u8');
  console.log({ height, bytes, duration, average, segments: segments.length });
}
if (master.length === 3) throw Error('Source below 360p');
writeFileSync(join(root,'master.m3u8'), master.join('\n')+'\n');
