import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Eye, EyeOff, Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import JawaafLogo from '../../components/JawaafLogo';
import { api } from '../../services/api';

type StudentResult = {
  id: string;
  public_name: string;
  exam_type: 'Academic' | 'General Training';
  test_date: string | null;
  overall_band: number;
  listening_band: number | null;
  reading_band: number | null;
  writing_band: number | null;
  speaking_band: number | null;
  student_quote: string | null;
  source_verified: boolean;
  consent_to_publish: boolean;
  is_published: boolean;
  display_order: number;
  admin_note: string | null;
  original_trf_url: string | null;
  public_trf_image_url: string | null;
  created_at: string;
};

const emptyForm = {
  public_name: '',
  exam_type: 'Academic',
  test_date: '',
  overall_band: '',
  listening_band: '',
  reading_band: '',
  writing_band: '',
  speaking_band: '',
  student_quote: '',
  source_verified: false,
  consent_to_publish: false,
  is_published: false,
  display_order: '0',
  admin_note: '',
};

const bandOptions = ['', ...Array.from({ length: 19 }, (_, index) => (index / 2).toFixed(1))];
const messageFrom = (error: any) => error?.response?.data?.message || error?.message || 'Something went wrong.';

export default function AdminStudentResultsPage() {
  const [results, setResults] = useState<StudentResult[]>([]);
  const [form, setForm] = useState<any>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [originalTrfFile, setOriginalTrfFile] = useState<File | null>(null);
  const [publicTrfImageFile, setPublicTrfImageFile] = useState<File | null>(null);
  const [publicImageRedacted, setPublicImageRedacted] = useState(false);

  const loadResults = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/admin/student-results');
      setResults(Array.isArray(data) ? data : []);
      setErrorMessage('');
    } catch (error) {
      setErrorMessage(messageFrom(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadResults(); }, []);

  const startNew = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setOriginalTrfFile(null);
    setPublicTrfImageFile(null);
    setPublicImageRedacted(false);
    setShowForm(true);
  };

  const startEdit = (result: StudentResult) => {
    setEditingId(result.id);
    setForm({
      public_name: result.public_name,
      exam_type: result.exam_type,
      test_date: result.test_date || '',
      overall_band: String(result.overall_band),
      listening_band: result.listening_band == null ? '' : String(result.listening_band),
      reading_band: result.reading_band == null ? '' : String(result.reading_band),
      writing_band: result.writing_band == null ? '' : String(result.writing_band),
      speaking_band: result.speaking_band == null ? '' : String(result.speaking_band),
      student_quote: result.student_quote || '',
      source_verified: result.source_verified,
      consent_to_publish: result.consent_to_publish,
      is_published: result.is_published,
      display_order: String(result.display_order || 0),
      admin_note: result.admin_note || '',
    });
    setOriginalTrfFile(null);
    setPublicTrfImageFile(null);
    setPublicImageRedacted(false);
    setShowForm(true);
  };

  const save = async () => {
    if (!form.public_name.trim() || form.overall_band === '') {
      setErrorMessage('Public name and overall band are required.');
      return;
    }
    if (form.is_published && (!form.source_verified || !form.consent_to_publish)) {
      setErrorMessage('Verify the IELTS result and record consent before publishing it.');
      return;
    }
    if (publicTrfImageFile && !publicImageRedacted) {
      setErrorMessage('Confirm the public image is cropped/redacted and contains no private identifiers.');
      return;
    }
    if (publicTrfImageFile && (!form.source_verified || !form.consent_to_publish || !form.is_published)) {
      setErrorMessage('Verify the result, confirm student consent, and publish the result before uploading its public image.');
      return;
    }

    const payload = {
      ...form,
      public_name: form.public_name.trim(),
      student_quote: form.student_quote.trim(),
      admin_note: form.admin_note.trim(),
      overall_band: Number(form.overall_band),
      listening_band: form.listening_band === '' ? null : Number(form.listening_band),
      reading_band: form.reading_band === '' ? null : Number(form.reading_band),
      writing_band: form.writing_band === '' ? null : Number(form.writing_band),
      speaking_band: form.speaking_band === '' ? null : Number(form.speaking_band),
      display_order: Number(form.display_order) || 0,
    };

    try {
      setSaving(true);
      const { data: savedResult } = editingId
        ? await api.put(`/admin/student-results/${editingId}`, payload)
        : await api.post('/admin/student-results', payload);
      if (originalTrfFile || publicTrfImageFile) {
        const documents = new FormData();
        if (originalTrfFile) documents.append('original_trf', originalTrfFile);
        if (publicTrfImageFile) documents.append('public_trf_image', publicTrfImageFile);
        documents.append('public_copy_redacted', String(publicImageRedacted));
        await api.post(`/admin/student-results/${savedResult.id}/documents`, documents, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      setShowForm(false);
      setOriginalTrfFile(null);
      setPublicTrfImageFile(null);
      await loadResults();
    } catch (error) {
      setErrorMessage(messageFrom(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (result: StudentResult) => {
    if (!window.confirm(`Delete the result for ${result.public_name}?`)) return;
    try {
      await api.delete(`/admin/student-results/${result.id}`);
      await loadResults();
    } catch (error) {
      setErrorMessage(messageFrom(error));
    }
  };

  const togglePublish = async (result: StudentResult) => {
    if (!result.is_published && (!result.source_verified || !result.consent_to_publish)) {
      setErrorMessage('This record needs a verified result and student consent before it can be published.');
      return;
    }
    try {
      await api.put(`/admin/student-results/${result.id}`, {
        ...result,
        is_published: !result.is_published,
      });
      await loadResults();
    } catch (error) {
      setErrorMessage(messageFrom(error));
    }
  };

  const setValue = (name: string, value: unknown) => setForm((current: any) => ({ ...current, [name]: value }));
  const inputClass = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[#294b77]';

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-[#05162E]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <header className="flex min-h-[78px] flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-4">
          <Link to="/admin" aria-label="Back to admin" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-50 hover:text-[#294b77]"><ArrowLeft className="h-5 w-5" /></Link>
          <JawaafLogo className="hidden h-9 w-auto sm:block" />
          <div><h1 className="text-xl font-black sm:text-2xl">Student IELTS Results</h1><p className="text-xs font-bold text-slate-400">Manage verified score stories for the public About page</p></div>
        </div>
        <button onClick={startNew} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#294b77] px-4 py-3 text-sm font-black text-white"><Plus className="h-4 w-4" /> Add Result</button>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:p-8">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div><h2 className="text-lg font-black">Result Library</h2><p className="mt-1 text-xs font-semibold text-slate-400">Only verified, consented, published records appear publicly.</p></div>
            {loading && <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
          </div>
          {errorMessage && <div role="alert" className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">{errorMessage}</div>}
          <div className="grid gap-3 p-4 sm:p-5">
            {!loading && results.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm font-semibold text-slate-500">No student results yet. Add one after checking the score report and confirming publication consent.</div>}
            {results.map((result) => (
              <article key={result.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><div className="flex flex-wrap gap-2"><span className={`rounded-lg px-2 py-1 text-[10px] font-black uppercase ${result.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{result.is_published ? 'Published' : 'Draft'}</span>{result.source_verified && <span className="rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-black uppercase text-blue-700">TRF checked</span>}</div><h3 className="mt-2 text-lg font-black">{result.public_name}</h3><p className="text-xs font-semibold text-slate-500">{result.exam_type} · Overall band {result.overall_band}{result.test_date ? ` · ${result.test_date}` : ''}</p></div>
                  <div className="flex gap-1"><button onClick={() => void togglePublish(result)} className="rounded-lg p-2 text-[#294b77] hover:bg-[#EFF4FB]" aria-label={result.is_published ? 'Unpublish result' : 'Publish result'}>{result.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button><button onClick={() => startEdit(result)} className="rounded-lg p-2 text-[#294b77] hover:bg-[#EFF4FB]" aria-label="Edit result"><Pencil className="h-4 w-4" /></button><button onClick={() => void remove(result)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" aria-label="Delete result"><Trash2 className="h-4 w-4" /></button></div>
                </div>
                <p className="mt-3 text-xs text-slate-500">Consent: {result.consent_to_publish ? 'confirmed' : 'not confirmed'} · Modules: {[result.listening_band, result.reading_band, result.writing_band, result.speaking_band].map((score) => score ?? '—').join(' / ')}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold">
                  {result.original_trf_url && <a href={result.original_trf_url} target="_blank" rel="noreferrer" className="text-[#294b77] underline">Open private original TRF (5-minute link)</a>}
                  {result.public_trf_image_url && <a href={result.public_trf_image_url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">View public redacted image</a>}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {showForm ? <div className="grid gap-4">
            <div><h2 className="text-lg font-black">{editingId ? 'Edit result' : 'Add student result'}</h2><p className="mt-1 text-xs leading-relaxed text-slate-500">Enter scores exactly as shown on the verified IELTS result/TRF. Use an alias such as “Student A” if the student prefers anonymity. Never enter TRF number, passport number, or date of birth.</p></div>
            <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <p className="text-xs font-black uppercase tracking-wide text-[#294b77]">Score report files</p>
              <label className="grid gap-1.5 text-xs font-bold text-slate-600">Original TRF — private admin-only copy<input className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-[#294b77] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white`} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setOriginalTrfFile(event.target.files?.[0] || null)} /><span className="font-medium text-slate-500">PDF or image, up to 12 MB. Stored privately; admins open it through a short-lived link.</span></label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-600">Public copy — upload only a cropped/redacted image<input className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-[#294b77] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white`} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPublicTrfImageFile(event.target.files?.[0] || null)} /><span className="font-medium text-slate-500">Available only after verified + consented result is published. Remove TRF number, passport number, date of birth, QR/barcode, and all other private details. Image up to 5 MB.</span></label>
              <label className="flex gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold"><input className="mt-0.5" type="checkbox" checked={publicImageRedacted} onChange={(event) => setPublicImageRedacted(event.target.checked)} /><span>I checked that the public image is redacted and shows no sensitive identifiers.</span></label>
              {editingId && (results.find((result) => result.id === editingId)?.original_trf_url || results.find((result) => result.id === editingId)?.public_trf_image_url) && <p className="text-xs font-bold text-slate-500">Existing files are kept unless replaced. Use the Result Library links to open them.</p>}
            </div>
            <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Public display name<input className={inputClass} maxLength={60} value={form.public_name} onChange={(event) => setValue('public_name', event.target.value)} placeholder="Student A" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Test type<select className={inputClass} value={form.exam_type} onChange={(event) => setValue('exam_type', event.target.value)}><option>Academic</option><option>General Training</option></select></label>
              <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Test date<input className={inputClass} type="date" value={form.test_date} onChange={(event) => setValue('test_date', event.target.value)} /></label>
            </div>
            <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Overall band<select className={inputClass} value={form.overall_band} onChange={(event) => setValue('overall_band', event.target.value)}>{bandOptions.map((band) => <option key={band} value={band}>{band || 'Select band'}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">{(['listening_band', 'reading_band', 'writing_band', 'speaking_band'] as const).map((field) => <label key={field} className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">{field.replace('_band', '')}<select className={inputClass} value={form[field]} onChange={(event) => setValue(field, event.target.value)}>{bandOptions.map((band) => <option key={band} value={band}>{band || 'Not provided'}</option>)}</select></label>)}</div>
            <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Student note (optional)<textarea className={`${inputClass} min-h-24`} maxLength={500} value={form.student_quote} onChange={(event) => setValue('student_quote', event.target.value)} placeholder="Optional comment shared with permission" /></label>
            <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Display order<input className={inputClass} type="number" value={form.display_order} onChange={(event) => setValue('display_order', event.target.value)} /></label>
            <label className="flex gap-2 rounded-xl border border-slate-200 p-3 text-sm font-semibold"><input className="mt-1" type="checkbox" checked={form.source_verified} onChange={(event) => setValue('source_verified', event.target.checked)} /><span><span className="block">I checked this result against the student&apos;s TRF/result report</span><span className="mt-1 block text-xs font-medium text-slate-500">The original file stays in private admin-only storage.</span></span></label>
            <label className="flex gap-2 rounded-xl border border-slate-200 p-3 text-sm font-semibold"><input className="mt-1" type="checkbox" checked={form.consent_to_publish} onChange={(event) => setValue('consent_to_publish', event.target.checked)} /><span>Student has agreed to publish this display name, score, test type/date, and optional note.</span></label>
            <label className="grid gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">Private admin note<textarea className={`${inputClass} min-h-20`} maxLength={1000} value={form.admin_note} onChange={(event) => setValue('admin_note', event.target.value)} placeholder="No document identifiers or sensitive personal data" /></label>
            <label className="flex gap-2 rounded-xl border border-slate-200 p-3 text-sm font-semibold"><input type="checkbox" checked={form.is_published} onChange={(event) => setValue('is_published', event.target.checked)} /><span>Publish on the About Us student results carousel</span></label>
            <div className="flex gap-2"><button onClick={() => void save()} disabled={saving} className="min-h-11 flex-1 rounded-xl bg-[#294b77] px-4 py-3 text-sm font-black text-white disabled:opacity-60">{saving ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <Save className="mr-2 inline h-4 w-4" />}{editingId ? 'Save changes' : 'Save result'}</button><button onClick={() => setShowForm(false)} className="min-h-11 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold">Cancel</button></div>
          </div> : <div className="grid min-h-64 place-items-center text-center text-slate-500"><div><BadgeCheck className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 font-black">Choose a result to edit</p><button onClick={startNew} className="mt-4 rounded-xl bg-[#294b77] px-4 py-3 text-sm font-black text-white">Add student result</button></div></div>}
        </section>
      </main>
    </div>
  );
}
