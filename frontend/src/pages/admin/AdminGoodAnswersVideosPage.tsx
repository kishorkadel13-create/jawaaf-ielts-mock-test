import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload as TusUpload } from 'tus-js-client';
import { Menu, Upload, Play, ImagePlus, X } from 'lucide-react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import NotificationBell from '../../components/NotificationBell';
import { api } from '../../services/api';
import { supabase } from '../../services/supabase';
import { inspectVideo, releaseFrames, type Frame, type VideoInspection } from './goodAnswersMedia';
import '../../components/homepage/experience/answerComparison.css';

type Module = 'writing' | 'reading';
type Asset = {
  id: string; module: Module; status: 'draft' | 'published' | 'archived'; original_filename: string;
  file_size_bytes: number; duration_seconds: number; video_width: number; video_height: number;
  updated_at: string; uploaderName?: string | null; uploaded_by: string | null; ready_at: string | null; videoUrl: string | null; thumbnailUrl: string | null;
};
type Catalog = { maxBytes: number; uploadEndpoint: string; publicAnonKey: string; videos: Asset[] };
const modules: { id: Module; title: string }[] = [
  { id: 'writing', title: 'IELTS Writing Task 1' }, { id: 'reading', title: 'IELTS Reading' }
];
const mb = (n: number) => (n / 1048576).toFixed(1) + ' MB';
const duration = (n: number) => Math.floor(n / 60).toString().padStart(2, '0') + ':' + Math.floor(n % 60).toString().padStart(2, '0');
const errorText = (e: any) => e?.response?.data?.error || e?.message || 'Operation failed. Please retry.';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-[#294b77] disabled:opacity-50';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#294b77] px-4 text-sm font-bold text-white disabled:opacity-50';

async function uploadThumbnail(id: string, blob: Blob, ext: 'png' | 'jpg' | 'webp') {
  const { data } = await api.post('/admin/good-answers-videos/' + id + '/thumbnail-sign', { extension: ext });
  const result = await supabase.storage.from('good-answers-media').uploadToSignedUrl(data.path, data.token, blob,
    { contentType: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext });
  if (result.error) throw result.error;
  await api.post('/admin/good-answers-videos/' + id + '/thumbnail-finish', { path: data.path });
}

export default function AdminGoodAnswersVideosPage() {
  const [menu, setMenu] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<Asset | null>(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get<Catalog>('/admin/good-answers-videos'); setCatalog(data); }
    catch (e) { setError(errorText(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function action(id: string, kind: 'publish' | 'unpublish' | 'remove') {
    const prompt = kind === 'publish' ? 'Publish this video to the homepage?' :
      kind === 'unpublish' ? 'Unpublish this video? It will remain available in the admin library.' :
      'Permanently remove this video and its stored files?';
    if (!window.confirm(prompt)) return;
    setError(''); setNotice('');
    try {
      await api.post('/admin/good-answers-videos/' + id + '/' + kind);
      setNotice(kind === 'publish' ? 'Video published successfully.' : kind === 'unpublish' ? 'Video unpublished.' : 'Video removed.');
      await load();
    } catch (e) { setError(errorText(e)); }
  }
  return <div className="flex min-h-screen bg-[#F5F8FC]">
    <AdminSidebar activeTab="good-answers-videos" isOpen={menu} onClose={() => setMenu(false)}/>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-[76px] items-center gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
        <button className="lg:hidden" onClick={() => setMenu(true)} aria-label="Open admin navigation"><Menu/></button>
        <h1 className="flex-1 text-xl font-black text-[#102344]">Good Answers Videos</h1><NotificationBell/>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
        <p className="text-sm text-slate-600">Manage the instructor videos displayed in the Good Answers section of your homepage.</p>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error} <button onClick={() => setError('')} className="underline">Dismiss</button></p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
        {!catalog && <button className={button} onClick={() => void load()}>Refresh videos</button>}
        {catalog && <div className="grid items-start gap-5 lg:grid-cols-2">
          {modules.map(m => <VideoCard key={m.id} module={m.id} title={m.title} catalog={catalog}
            onRefresh={load} onPreview={setPreview} onAction={action} onError={setError} onNotice={setNotice}/>)}
        </div>}
      </main>
    </div>
    {preview && <div role="dialog" aria-modal="true" aria-label="Homepage video preview" className="fixed inset-0 z-50 grid place-items-center bg-[#102344]/75 p-4" onClick={() => setPreview(null)}>
      <div className="relative max-h-[90vh] rounded-2xl bg-white p-4" onClick={e => e.stopPropagation()}>
        <button className={button} onClick={() => setPreview(null)} aria-label="Close preview"><X size={18}/></button>
        <HomepagePreview asset={preview}/>
      </div>
    </div>}
  </div>;
}

function HomepagePreview({ asset }: { asset: Asset }) {
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = video.current;
    return () => { if (node) { node.pause(); node.removeAttribute('src'); node.load(); } };
  }, []);
  return <div className="jca-comparison mt-3 flex justify-center" style={{ padding: 0, background: 'transparent' }}>
    <div className="jca-portrait-frame" style={{ width: 'min(280px, 65vw, 40vh)' }}>
      {asset.videoUrl && <video ref={video} src={asset.videoUrl} poster={asset.thumbnailUrl || undefined}
        playsInline preload="none" controls={playing} hidden={!playing}/>}
      {!playing && <div className="jca-portrait-mask"><div className="jca-portrait-poster">
        {asset.thumbnailUrl && <img src={asset.thumbnailUrl} alt=""/>}
        <button className="jca-portrait-play" aria-label="Play preview" onClick={() => {
          setPlaying(true); void video.current?.play().catch(() => setPlaying(false));
        }}><Play size={30} fill="currentColor"/></button>
        <div className="jca-portrait-caption"><strong>Learn From Our Instructor</strong><span>{duration(asset.duration_seconds)}</span></div>
      </div></div>}
    </div>
  </div>;
}

function VideoCard({ module, title, catalog, onRefresh, onPreview, onAction, onError, onNotice }: {
  module: Module; title: string; catalog: Catalog; onRefresh: () => Promise<void>;
  onPreview: (a: Asset) => void; onAction: (id: string, k: 'publish' | 'unpublish' | 'remove') => Promise<void>;
  onError: (s: string) => void; onNotice: (s: string) => void;
}) {
  const assets = catalog.videos.filter(v => v.module === module);
  const live = assets.find(v => v.status === 'published');
  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<VideoInspection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [selected, setSelected] = useState(0);
  const [custom, setCustom] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [thumbFor, setThumbFor] = useState<string | null>(null);
  const uploadRef = useRef<TusUpload | null>(null);
  const rejectUpload = useRef<((error: Error) => void) | null>(null);
  const [videoUploaded, setVideoUploaded] = useState(false);
  const [sentBytes, setSentBytes] = useState(0);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!custom) { setCustomUrl(null); return; }
    const url = URL.createObjectURL(custom); setCustomUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [custom]);
  const request = useRef(0);
  const frameRef = useRef<Frame[]>([]);
  useEffect(() => () => { request.current++; releaseFrames(frameRef.current); void uploadRef.current?.abort(); }, []);
  async function selectFile(next: File | null, resume?: Asset) {
    if (!next || busy) return;
    if (resume && (next.name !== resume.original_filename || next.size !== resume.file_size_bytes)) {
      onError('Select the same filename and file size to resume this draft.'); return;
    }
    const seq = ++request.current;
    releaseFrames(frameRef.current); frameRef.current = []; setFrames([]); setInspection(null);
    setCustom(null); setFile(next); setDraftId(resume?.id || null); setVideoUploaded(false); setFailed(false); setProgress(0); setSentBytes(0); setSelected(0);
    if (!next.name.toLowerCase().endsWith('.mp4') || (next.type && next.type !== 'video/mp4')) {
      onError('Choose an MP4 video.'); setFile(null); return;
    }
    if (next.size > catalog.maxBytes || next.size === 0) {
      onError('Video exceeds the current application or bucket limit of ' + mb(catalog.maxBytes) + '. Compress it or review Supabase limits.');
      setFile(null); return;
    }
    setInspecting(true);
    try {
      const result = await inspectVideo(next);
      if (seq !== request.current) { releaseFrames(result.frames); return; }
      frameRef.current = result.frames; setFrames(result.frames); setInspection(result);
    } catch (e) { if (seq === request.current) onError(errorText(e)); }
    finally { if (seq === request.current) setInspecting(false); }
  }
  async function upload() {
    if (!file || !inspection || busy || (!custom && !frames[selected])) return;
    setBusy(true); setFailed(false); onError(''); setProgress(0);
    let id = draftId;
    const existingDraft = !!id;
    try {
      if (!id) {
        const { data } = await api.post('/admin/good-answers-videos', { module, filename: file.name, size: file.size,
          duration: inspection.duration, width: inspection.width, height: inspection.height });
        id = data.id; setDraftId(id);
      }
      let alreadyUploaded = videoUploaded;
      if (existingDraft && id && !alreadyUploaded) {
        try { await api.post('/admin/good-answers-videos/' + id + '/finish'); alreadyUploaded = true; setVideoUploaded(true); }
        catch { /* An incomplete upload can resume through TUS. */ }
      }
      if (!alreadyUploaded) {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Your session expired. Sign in again.');
      const upload = new TusUpload(file, {
        endpoint: catalog.uploadEndpoint,
        headers: { Authorization: 'Bearer ' + token, apikey: catalog.publicAnonKey },
        metadata: { bucketName: 'good-answers-media', objectName: module + '/' + id + '/video.mp4',
          contentType: 'video/mp4', cacheControl: '3600' },
        chunkSize: 6 * 1024 * 1024, retryDelays: [0, 1000, 3000, 5000, 10000],
        uploadDataDuringCreation: true, removeFingerprintOnSuccess: true,
        fingerprint: async () => 'good-answers:' + id + ':' + file.name + ':' + file.size,
        onProgress: (sent, total) => { setSentBytes(sent); setProgress(Math.round(sent / total * 100)); }
      });
      uploadRef.current = upload;
      const previous = await upload.findPreviousUploads();
      if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
      await new Promise<void>((resolve, reject) => {
        rejectUpload.current = reject;
        upload.options.onSuccess = () => resolve();
        upload.options.onError = e => reject(new Error(e.message.includes('413')
          ? 'Supabase rejected the file size. Compress the video or review the project storage limit.' : e.message || 'Network upload failed. Retry to resume.'));
        upload.start();
      });
      uploadRef.current = null; rejectUpload.current = null;
      await api.post('/admin/good-answers-videos/' + id + '/finish');
      setVideoUploaded(true);
      }
      const blob = custom || frames[selected].blob;
      const ext = custom ? custom.type === 'image/png' ? 'png' : custom.type === 'image/webp' ? 'webp' : 'jpg' : 'webp';
      await uploadThumbnail(id!, blob, ext);
      setFile(null); setInspection(null); setDraftId(null); releaseFrames(frameRef.current); frameRef.current = []; setFrames([]);
      setCustom(null); onNotice('Draft uploaded. Preview it before publishing.'); await onRefresh();
    } catch (e) { setFailed(true); onError(errorText(e)); await onRefresh(); }
    finally { setBusy(false); uploadRef.current = null; }
  }
  async function cancel() {
    await uploadRef.current?.abort(); rejectUpload.current?.(new Error('Upload paused. Retry to resume.')); setBusy(false); setFailed(true);
    onError('Upload paused. Select Retry to resume where supported.');
  }
  async function changeThumbnail(id: string, image?: File) {
    if (!image) return;
    if (image.size > 10 * 1024 * 1024) { onError('Thumbnail must be 10 MB or smaller.'); return; }
    if (!['image/png','image/jpeg','image/webp'].includes(image.type)) { onError('Choose a PNG, JPEG or WebP image.'); return; }
    setBusy(true); onError('');
    try {
      await uploadThumbnail(id, image, image.type === 'image/png' ? 'png' : image.type === 'image/jpeg' ? 'jpg' : 'webp');
      setThumbFor(null); onNotice('Thumbnail updated.'); await onRefresh();
    } catch (e) { onError(errorText(e)); } finally { setBusy(false); }
  }
  return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
    <h2 className="text-lg font-black text-[#102344]">{module === 'writing' ? '01' : '02'}. {title}</h2>
    <p className="mt-1 text-xs text-slate-500">Portrait homepage video</p>
    <div className="mt-4 space-y-3">
      {!assets.length && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">No Video</span>}
      {assets.map(a => <article key={a.id} className="rounded-xl border border-slate-200 p-3">
        <div className="flex gap-3">
          <div className="aspect-[9/16] w-16 shrink-0 overflow-hidden rounded-lg bg-[#eaf1fb]">
            {a.thumbnailUrl && <img src={a.thumbnailUrl} alt="" className="h-full w-full object-contain"/>}
          </div>
          <div className="min-w-0">
            <span className={`rounded-full px-2 py-1 text-xs font-bold ${a.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{a.status === 'published' ? 'Published' : a.status === 'archived' ? 'Archived' : a.ready_at ? 'Draft' : 'Upload incomplete'}</span>
            <p className="mt-2 break-all text-sm font-bold text-slate-800">{a.original_filename}</p>
            <p className="text-xs text-slate-500">{duration(a.duration_seconds)} · {mb(a.file_size_bytes)} · {a.video_width} × {a.video_height}</p>
            <p className="mt-1 break-all text-xs text-slate-500">Updated {new Date(a.updated_at).toLocaleString()} · By {a.uploaderName || a.uploaded_by || 'System import'}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {!a.ready_at && a.status === 'draft' && <label className={button + ' cursor-pointer'}>Resume upload
            <input type="file" accept="video/mp4,.mp4" className="sr-only" disabled={busy}
              onChange={e => { void selectFile(e.target.files?.[0] || null, a); e.target.value = ''; }}/>
          </label>}
          {a.videoUrl && <button className={button} onClick={() => onPreview(a)}><Play size={15}/> Preview</button>}
          {a.ready_at && a.status === 'draft' && <button className={primary} disabled={busy} onClick={() => void onAction(a.id, 'publish')}>Publish to Homepage</button>}
          {a.ready_at && <button className={button} disabled={busy} onClick={() => setThumbFor(thumbFor === a.id ? null : a.id)}><ImagePlus size={15}/> Change thumbnail</button>}
          <button className={button} disabled={busy} onClick={() => void onAction(a.id, a.status === 'published' ? 'unpublish' : 'remove')}>{a.status === 'published' ? 'Unpublish' : 'Remove'}</button>
        </div>
        {thumbFor === a.id && <input className="mt-3 block w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => void changeThumbnail(a.id, e.target.files?.[0])}/>}
      </article>)}
    </div>
    <div className="mt-5 border-t border-slate-200 pt-4">
      <label className="block cursor-pointer rounded-xl border border-dashed border-[#94a9c3] bg-[#f5f8fc] p-4 text-center text-sm font-bold text-[#294b77]"
        onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!busy) void selectFile(e.dataTransfer.files[0] || null); }}>
        <Upload size={19} className="mx-auto mb-1"/>{live ? 'Replace video' : 'Upload video'} · Drop or browse
        <span className="mt-1 block text-xs font-normal text-slate-500">MP4 · Up to {mb(catalog.maxBytes)} application/bucket cap</span>
        <input type="file" accept="video/mp4,.mp4" className="sr-only" disabled={busy || inspecting}
          onChange={e => { void selectFile(e.target.files?.[0] || null); e.target.value = ''; }}/>
      </label>
      {inspecting && <p role="status" className="mt-2 text-sm">Generating thumbnails…</p>}
      {failed && <p role="status" className="mt-2 text-xs font-bold text-rose-700">Upload Failed or paused</p>}
      {busy && <p role="status" className="mt-2 text-xs font-bold text-[#294b77]">Uploading</p>}
      {inspection && <>
        {Math.abs(inspection.width / inspection.height - 9 / 16) > .05 && <p className="mt-2 text-sm text-amber-700">This video is not 9:16 portrait. It will be displayed without stretching.</p>}
        <p className="mt-3 text-sm font-bold text-slate-700">Choose a thumbnail</p>
        {inspection.frameError && <p className="mt-2 text-sm text-amber-700">{inspection.frameError} Please upload a custom thumbnail.</p>}
        <div className="mt-2 grid grid-cols-5 gap-2">{frames.map((f, i) => <button key={f.url} type="button" aria-label={'Select frame ' + (i + 1)}
          disabled={busy} aria-pressed={!custom && selected === i} onClick={() => { setSelected(i); setCustom(null); }}
          className={`overflow-hidden rounded-lg border-2 ${!custom && selected === i ? 'border-[#294b77]' : 'border-transparent'}`}>
          <img src={f.url} alt="" className="aspect-[9/16] w-full object-contain bg-slate-100"/>
        </button>)}</div>
        {customUrl && <img src={customUrl} alt="Selected custom thumbnail" className="mt-3 h-32 rounded-lg object-contain"/>}
        {!custom && frames[selected] && <img src={frames[selected].url} alt="Selected thumbnail" className="mt-3 h-32 rounded-lg object-contain"/>}
        <label className="mt-3 block text-xs font-bold text-slate-600">Custom thumbnail
          <input className="mt-1 block w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
            onChange={e => { const f = e.target.files?.[0]; if (f && f.size > 10 * 1024 * 1024) onError('Thumbnail must be 10 MB or smaller.'); else if (f && ['image/png','image/jpeg','image/webp'].includes(f.type)) setCustom(f); else if (f) onError('Choose a PNG, JPEG or WebP image.'); }}/>
        </label>
        <button className={button + ' mt-2'} disabled={busy || !!draftId} onClick={() => void selectFile(file)}>Regenerate thumbnails</button>
      </>}
      {busy && <div role="status" className="mt-3"><progress className="w-full" value={progress} max={100}/>
        <p className="text-xs text-slate-600">Uploading · {progress}% · {mb(sentBytes)} / {mb(file?.size || 0)}</p></div>}
      {file && <div className="mt-3 flex flex-wrap gap-2">
        <button className={primary} disabled={busy || !inspection || (!custom && !frames[selected])} onClick={() => void upload()}>{failed ? 'Retry upload' : 'Upload as draft'}</button>
        {busy && uploadRef.current && <button className={button} onClick={() => void cancel()}>Cancel upload</button>}
      </div>}
    </div>
  </section>;
}
