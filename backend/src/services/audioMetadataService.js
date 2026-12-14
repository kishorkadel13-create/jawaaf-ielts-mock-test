const MPEG_BITRATES = {
  '1-1': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  '2-1': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const MPEG_SAMPLE_RATES = [44100, 48000, 32000];
const AAC_SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

const readBoxDuration = (bytes, start, end) => {
  let offset = start;
  while (offset + 8 <= end) {
    let size = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1 && offset + 16 <= end) {
      const largeSize = bytes.readBigUInt64BE(offset + 8);
      if (largeSize > BigInt(Number.MAX_SAFE_INTEGER)) return null;
      size = Number(largeSize);
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < headerSize || offset + size > end) return null;
    const payloadStart = offset + headerSize;
    const boxEnd = offset + size;
    if (type === 'mvhd' && payloadStart + 20 <= boxEnd) {
      const version = bytes[payloadStart];
      const timescaleOffset = payloadStart + (version === 1 ? 20 : 12);
      const durationOffset = timescaleOffset + 4;
      if (version === 1 && durationOffset + 8 <= boxEnd) {
        const timescale = bytes.readUInt32BE(timescaleOffset);
        const duration = Number(bytes.readBigUInt64BE(durationOffset));
        if (timescale > 0 && duration > 0) return duration / timescale;
      } else if (durationOffset + 4 <= boxEnd) {
        const timescale = bytes.readUInt32BE(timescaleOffset);
        const duration = bytes.readUInt32BE(durationOffset);
        if (timescale > 0 && duration > 0 && duration < 0xffffffff) return duration / timescale;
      }
    }
    if (['moov', 'trak', 'mdia'].includes(type)) {
      const nested = readBoxDuration(bytes, payloadStart, boxEnd);
      if (nested) return nested;
    }
    offset = boxEnd;
  }
  return null;
};

const getMp3Duration = (bytes) => {
  let offset = 0;
  if (bytes.toString('ascii', 0, 3) === 'ID3' && bytes.length >= 10) {
    const tagSize = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);
    offset = 10 + tagSize + ((bytes[5] & 0x10) ? 10 : 0);
  }
  let frameCount = 0;
  let sampleRate = 0;
  let samples = 0;
  while (offset + 4 <= bytes.length) {
    const header = bytes.readUInt32BE(offset);
    if (((header & 0xffe00000) >>> 0) !== 0xffe00000) { offset += 1; continue; }
    const versionBits = (header >>> 19) & 3;
    const layerBits = (header >>> 17) & 3;
    const bitrateIndex = (header >>> 12) & 15;
    const sampleRateIndex = (header >>> 10) & 3;
    if (versionBits === 1 || layerBits !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) { offset += 1; continue; }
    const version = versionBits === 3 ? 1 : 2;
    const bitrate = MPEG_BITRATES[`${version}-${layerBits}`]?.[bitrateIndex] || 0;
    const rate = MPEG_SAMPLE_RATES[sampleRateIndex] / (versionBits === 3 ? 1 : versionBits === 2 ? 2 : 4);
    const frameLength = Math.floor((versionBits === 3 ? 144 : 72) * bitrate * 1000 / rate) + ((header >>> 9) & 1);
    if (!bitrate || frameLength < 24 || offset + frameLength > bytes.length) { offset += 1; continue; }
    sampleRate = rate;
    samples += versionBits === 3 ? 1152 : 576;
    frameCount += 1;
    offset += frameLength;
  }
  return frameCount > 20 && sampleRate ? samples / sampleRate : null;
};

const getAacDuration = (bytes) => {
  let offset = 0;
  let sampleRate = 0;
  let samples = 0;
  let frameCount = 0;
  while (offset + 7 <= bytes.length) {
    if (bytes[offset] !== 0xff || (bytes[offset + 1] & 0xf6) !== 0xf0) { offset += 1; continue; }
    const rateIndex = (bytes[offset + 2] >>> 2) & 15;
    const frameLength = ((bytes[offset + 3] & 3) << 11) | (bytes[offset + 4] << 3) | (bytes[offset + 5] >>> 5);
    if (!AAC_SAMPLE_RATES[rateIndex] || frameLength < 7 || offset + frameLength > bytes.length) { offset += 1; continue; }
    sampleRate = AAC_SAMPLE_RATES[rateIndex];
    samples += 1024 * ((bytes[offset + 6] & 3) + 1);
    frameCount += 1;
    offset += frameLength;
  }
  return frameCount > 20 && sampleRate ? samples / sampleRate : null;
};

const getWavDuration = (bytes) => {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') return null;
  let byteRate = 0;
  let dataSize = 0;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const chunkId = bytes.toString('ascii', offset, offset + 4);
    const chunkSize = bytes.readUInt32LE(offset + 4);
    const payload = offset + 8;
    if (chunkId === 'fmt ' && payload + 12 <= bytes.length) byteRate = bytes.readUInt32LE(payload + 8);
    if (chunkId === 'data') dataSize = Math.min(chunkSize, Math.max(0, bytes.length - payload));
    if (byteRate && dataSize) return dataSize / byteRate;
    offset = payload + chunkSize + (chunkSize % 2);
  }
  return null;
};

export const parseListeningAudioDuration = (input) => {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  let duration = getWavDuration(bytes);
  if (!duration) duration = readBoxDuration(bytes, 0, bytes.length);
  if (!duration) duration = getMp3Duration(bytes);
  if (!duration) duration = getAacDuration(bytes);
  if (!Number.isFinite(duration) || duration < 1 || duration > 3 * 60 * 60) {
    throw new Error('The actual listening audio duration could not be verified. Re-upload the audio in MP3, M4A, AAC, or WAV format.');
  }
  return Math.ceil(duration);
};

export const getStoredListeningAudioDuration = async (audioPath) => {
  const path = String(audioPath || '').replace(/^\/+/, '');
  if (!path.startsWith('audio/') || path.includes('..')) throw new Error('Listening audio storage path is invalid.');
  const { supabaseAdmin } = await import('../config/supabase.js');
  const { data, error } = await supabaseAdmin.storage.from('ielts-assets').download(path);
  if (error || !data) throw new Error('Listening audio could not be accessed. Re-upload the audio and try again.');
  const bytes = Buffer.from(await data.arrayBuffer());
  return parseListeningAudioDuration(bytes);
};
