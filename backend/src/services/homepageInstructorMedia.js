import { randomUUID } from 'node:crypto';
import { validDraftMetadata, isThumbnailPath } from './goodAnswersRules.js';
import { supabaseAdmin } from '../config/supabase.js';

export const GOOD_ANSWERS_BUCKET = 'good-answers-media';
const db = () => supabaseAdmin.from('good_answers_videos');
const storage = () => supabaseAdmin.storage.from(GOOD_ANSWERS_BUCKET);
const slots = new Set(['writing', 'reading']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const unwrap = ({ data, error }) => { if (error) throw fail(error.message, 503); return data; };
const checkedId = id => { if (!uuid.test(String(id))) throw fail('Invalid video ID.'); return id; };
const limit = () => Math.min(262144000, Math.max(1, Number(process.env.HOMEPAGE_VIDEO_MAX_BYTES) || 52428800));
async function get(id) {
  const row = unwrap(await db().select('*').eq('id', checkedId(id)).maybeSingle());
  if (!row) throw fail('Video not found.', 404);
  return row;
}
async function objectInfo(path, expected) {
  const info = unwrap(await storage().info(path));
  if (!info || !Number(info.size ?? info.metadata?.size) ||
      (info.contentType || info.mimetype || info.metadata?.mimetype) !== expected)
    throw fail('Uploaded object has an unexpected format.');
  return info;
}
async function signed(path) {
  if (!path) return null;
  return unwrap(await storage().createSignedUrl(path, 3600))?.signedUrl || null;
}
export async function mediaLimits() {
  const bucket = unwrap(await supabaseAdmin.storage.getBucket(GOOD_ANSWERS_BUCKET));
  if (bucket.public) throw fail('Good Answers storage must be private.', 503);
  return Math.min(limit(), Number(bucket?.file_size_limit) || Infinity);
}
export async function listGoodAnswers() {
  const rows = unwrap(await db().select('*').order('updated_at', { ascending: false }));
  const userIds = [...new Set(rows.map(row => row.uploaded_by).filter(Boolean))];
  const users = userIds.length ? unwrap(await supabaseAdmin.from('profiles').select('id,full_name,email').in('id', userIds)) : [];
  const origin = new URL(process.env.SUPABASE_URL);
  if (origin.hostname.endsWith('.supabase.co')) origin.hostname = origin.hostname.replace('.supabase.co', '.storage.supabase.co');
  return { maxBytes: await mediaLimits(), uploadEndpoint: origin.origin + '/storage/v1/upload/resumable',
    publicAnonKey: process.env.SUPABASE_ANON_KEY, videos: await Promise.all(rows.map(async row => ({
    ...row, uploaderName: users.find(user => user.id === row.uploaded_by)?.full_name || null, videoUrl: row.ready_at ? await signed(row.video_path) : null,
    thumbnailUrl: row.thumbnail_path ? await signed(row.thumbnail_path) : null
  }))) };
}
export async function createDraft(input, userId) {
  const { module, filename, size, duration, width, height } = input || {};
  if (!validDraftMetadata(input, await mediaLimits())) throw fail('Invalid MP4 metadata or file exceeds the configured limit.');
  const id = randomUUID(), path = module + '/' + id + '/video.mp4';
  return unwrap(await db().insert({ id, module, video_path: path, original_filename: filename.slice(0, 255),
    mime_type: 'video/mp4', file_size_bytes: size, duration_seconds: duration, video_width: width,
    video_height: height, uploaded_by: userId, status: 'draft' }).select('*').single());
}
export async function finishDraft(id) {
  const row = await get(id);
  if (row.status !== 'draft' || row.ready_at) throw fail('Draft is already finalized.');
  const info = await objectInfo(row.video_path, 'video/mp4');
  if (Number(info.size ?? info.metadata?.size) !== Number(row.file_size_bytes)) throw fail('Video size does not match.');
  return row;
}
export async function signThumbnail(id, extension) {
  const row = await get(id);
  if (row.status === 'archived' || !['png','jpg','webp'].includes(extension)) throw fail('Invalid thumbnail.');
  const path = row.module + '/' + row.id + '/thumbnail-' + randomUUID() + '.' + extension;
  const result = unwrap(await storage().createSignedUploadUrl(path));
  return { path, token: result.token };
}
export async function finishThumbnail(id, path) {
  const row = await get(id);
  if (row.status === 'archived' || !isThumbnailPath(path, row.module, row.id)) throw fail('Invalid thumbnail path.');
  const ext = path.split('.').pop().toLowerCase();
  const thumbnail = await objectInfo(path, { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[ext]);
  if (Number(thumbnail.size ?? thumbnail.metadata?.size) > 10 * 1024 * 1024) throw fail('Thumbnail exceeds 10 MB.');
  const video = await objectInfo(row.video_path, 'video/mp4');
  if (Number(video.size ?? video.metadata?.size) !== Number(row.file_size_bytes)) throw fail('Video size does not match.');
  return unwrap(await db().update({ thumbnail_path: path, ready_at: new Date().toISOString(),
    updated_at: new Date().toISOString() }).eq('id', id).select('*').single());
}
export async function publishVideo(id) {
  const row = await get(id);
  if (!row.ready_at || !row.thumbnail_path || row.status === 'archived') throw fail('Video and thumbnail must be ready.');
  await objectInfo(row.video_path, 'video/mp4');
  await objectInfo(row.thumbnail_path, row.thumbnail_path.endsWith('.png') ? 'image/png' : row.thumbnail_path.endsWith('.jpg') ? 'image/jpeg' : 'image/webp');
  unwrap(await supabaseAdmin.rpc('publish_good_answers_video', { p_id: id }));
}
export async function unpublishVideo(id) {
  const row = await get(id);
  if (row.status !== 'published') throw fail('Video is not published.');
  unwrap(await db().update({ status: 'draft', updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'published'));
}
export async function removeVideo(id) {
  const row = await get(id);
  if (row.status === 'published') throw fail('Unpublish this video before removing it.');
  // Archive first so an interrupted cleanup cannot make the asset public.
  const archived = unwrap(await db().update({ status: 'archived', updated_at: new Date().toISOString() })
    .eq('id', id).neq('status', 'published').select('id').maybeSingle());
  if (!archived) throw fail('Video is now published. Unpublish it first.');
  const paths = [row.video_path, row.thumbnail_path].filter(Boolean);
  const referenced = unwrap(await db().select('id,video_path,thumbnail_path').neq('id', id));
  const safe = paths.filter(p => !referenced.some(r => r.video_path === p || r.thumbnail_path === p));
  const cleanup = await storage().remove(safe);
  if (cleanup.error) throw fail('Archived, but storage cleanup failed: ' + cleanup.error.message, 503);
  unwrap(await db().delete().eq('id', id).eq('status', 'archived'));
}
export async function publicGoodAnswers() {
  const rows = unwrap(await db().select('id,module,video_path,thumbnail_path,duration_seconds,video_width,video_height')
    .eq('status', 'published'));
  const result = { writing: null, reading: null };
  for (const row of rows) result[row.module] = { videoUrl: await signed(row.video_path),
    posterUrl: await signed(row.thumbnail_path), duration: row.duration_seconds,
    width: row.video_width, height: row.video_height, version: row.id };
  return result;
}
