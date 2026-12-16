export type Frame = { blob: Blob; url: string; at: number };
export type VideoInspection = { duration: number; width: number; height: number; frames: Frame[]; frameError?: string };
const waitFor = (video: HTMLVideoElement, event: string) => new Promise<void>((resolve, reject) => {
  const timer = window.setTimeout(() => finish(new Error('Video decoding timed out. Try a browser-compatible H.264 MP4.')), 15000);
  const ok = () => finish();
  const bad = () => finish(new Error('Cannot decode this video. Use an H.264/AAC MP4.'));
  function finish(error?: Error) {
    clearTimeout(timer); video.removeEventListener(event, ok); video.removeEventListener('error', bad);
    error ? reject(error) : resolve();
  }
  video.addEventListener(event, ok, { once: true }); video.addEventListener('error', bad, { once: true });
});
export async function inspectVideo(file: File): Promise<VideoInspection> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto'; video.muted = true; video.playsInline = true;
  const frames: Frame[] = [];
  try {
    const loaded = waitFor(video, 'loadedmetadata'); video.src = url; await loaded;
    const { duration, videoWidth: width, videoHeight: height } = video;
    if (!Number.isFinite(duration) || duration <= 0 || !width || !height) throw new Error('Invalid video dimensions or duration.');
    try {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(540, width); canvas.height = Math.round(height * canvas.width / width);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable. Upload a custom thumbnail.');
    for (const ratio of [.1, .25, .4, .6, .8]) {
      const seeked = waitFor(video, 'seeked'); video.currentTime = duration * ratio; await seeked;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        b => b ? resolve(b) : reject(new Error('Thumbnail extraction failed. Upload a custom thumbnail.')), 'image/webp', .88));
      frames.push({ blob, url: URL.createObjectURL(blob), at: duration * ratio });
    }
    } catch (error) {
      frames.forEach(f => URL.revokeObjectURL(f.url)); frames.length = 0;
      return { duration, width, height, frames, frameError: error instanceof Error ? error.message : 'Thumbnail extraction failed.' };
    }
    return { duration, width, height, frames };
  } catch (error) { frames.forEach(f => URL.revokeObjectURL(f.url)); throw error; }
  finally { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
}
export function releaseFrames(frames: Frame[]) { frames.forEach(f => URL.revokeObjectURL(f.url)); }
