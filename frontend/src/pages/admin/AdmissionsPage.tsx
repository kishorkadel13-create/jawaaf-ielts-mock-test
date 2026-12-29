import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Plus, Search, UsersRound, X } from 'lucide-react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import JawaafLogo from '../../components/JawaafLogo';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type Admission = {
  id: string;
  full_name: string;
  normalized_phone: string;
  course_type: string | null;
  admission_date: string;
  updated_at: string;
  status: 'verified' | 'awaiting_registration' | 'archived';
  created_by: string;
  created_by_name: string;
  created_at: string;
};
type StaffMember = { id: string; full_name: string; email: string; front_desk_active: boolean };
type FormState = { fullName: string; phone: string; courseType: string; admissionDate: string };
const todayNepal = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const emptyForm = (): FormState => ({ fullName: '', phone: '', courseType: '', admissionDate: todayNepal() });

export default function AdmissionsPage() {
  const profile = useAuthStore((state) => state.profile);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'super_admin';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [records, setRecords] = useState<Admission[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<any>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Admission | null>(null);
  const [selected, setSelected] = useState<Admission | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef(0);
  useEffect(() => {
    if (formOpen || selected) dialog.current?.showModal();
  }, [formOpen, selected]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', password: '' });

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    setError('');
    try {
      const [listResponse, statsResponse] = await Promise.all([
        api.get('/admissions/records', {
          params: { page, search: search || undefined, status: status || undefined, date: date || undefined },
        }),
        api.get('/admissions/stats'),
      ]);
      if (request !== latest.current) return;
      if (!listResponse.data.records.length && page > 1) {
        setPage(Math.max(1, Math.ceil(listResponse.data.total / 20)));
        return;
      }
      setRecords(listResponse.data.records);
      setTotal(listResponse.data.total);
      setStats(statsResponse.data);
    } catch (err: any) {
      if (request === latest.current) setError(err?.message || 'Could not load admissions.');
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [page, search, status, date]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (isAdmin)
      api
        .get('/admissions/staff')
        .then(({ data }) => setStaff(data))
        .catch(() => null);
  }, [isAdmin]);
  useEffect(() => {
    if (!staffOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFormOpen(false);
        setStaffOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [formOpen, staffOpen]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
    setError('');
  };
  const openEdit = (record: Admission) => {
    setEditing(record);
    setForm({
      fullName: record.full_name,
      phone: record.normalized_phone,
      courseType: record.course_type || '',
      admissionDate: record.admission_date,
    });
    setFormOpen(true);
    setError('');
  };
  const saveAdmission = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing)
        await api.patch(`/admissions/records/${editing.id}`, {
          ...form,
          action: 'edit',
          version: editing.updated_at,
        });
      else await api.post('/admissions/records', form);
      setNotice(editing ? 'Admission updated.' : 'Student added to admissions.');
      setFormOpen(false);
      setEditing(null);
      setForm(emptyForm());
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not save admission.');
    } finally {
      setSaving(false);
    }
  };
  const changeArchive = async () => {
    if (!selected || saving) return;
    const restore = selected.status === 'archived';
    setSaving(true);
    setError('');
    try {
      await api.patch('/admissions/records/' + selected.id, {
        action: restore ? 'restore' : 'archive',
        version: selected.updated_at,
      });
      setSelected(null);
      setNotice(restore ? 'Admission restored to active records.' : 'Admission moved to Archived.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Could not change admission.');
    } finally {
      setSaving(false);
    }
  };
  const createStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/admissions/staff', staffForm);
      setStaffForm({ fullName: '', email: '', password: '' });
      setStaffOpen(false);
      setNotice('Front Desk account created.');
      const { data } = await api.get('/admissions/staff');
      setStaff(data);
    } catch (err: any) {
      setError(err?.message || 'Could not create staff account.');
    } finally {
      setSaving(false);
    }
  };
  const setStaffActive = async (member: StaffMember) => {
    try {
      await api.patch(`/admissions/staff/${member.id}`, { active: !member.front_desk_active });
      const { data } = await api.get('/admissions/staff');
      setStaff(data);
    } catch (err: any) {
      setError(err?.message || 'Could not update staff account.');
    }
  };

  const cards = [
    ['Total Admissions', stats?.totalAdmissions ?? '—'],
    ['Verified Students', stats?.verifiedStudents ?? '—'],
    ['Awaiting Registration', stats?.awaitingRegistration ?? '—'],
    ...(isAdmin
      ? [
          ['External Registered Students', stats?.externalStudents ?? '—'],
          ['Total Registered Platform Users', stats?.totalRegisteredStudents ?? '—'],
        ]
      : []),
  ];
  return (
    <div className="min-h-screen bg-[#F6F8FC] lg:flex">
      {isAdmin ? (
        <AdminSidebar activeTab="admissions" isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      ) : (
        <aside className="bg-[#172338] p-5 text-white lg:min-h-screen lg:w-72">
          <JawaafLogo isWhite className="h-12 w-auto" />
          <p className="mt-8 text-xs font-bold uppercase tracking-widest text-slate-400">Front Desk</p>
          <Link
            to="/front-desk"
            className="mt-3 flex min-h-12 items-center gap-3 rounded-xl bg-[#294b77] px-4 font-semibold"
          >
            <UsersRound className="h-5 w-5" /> Jawaaf Admissions
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="mt-8 text-sm text-slate-200 underline"
          >
            Sign out
          </button>
        </aside>
      )}
      <main className="min-w-0 flex-1 p-4 sm:p-7 xl:p-10">
        <div className="mx-auto max-w-7xl">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="mb-4 rounded-lg border border-slate-300 p-3 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#F59E24]">Student records</p>
              <h1 className="mt-1 text-3xl font-black text-[#1E3A6E]">Jawaaf Admissions</h1>
              <p className="mt-2 text-sm text-slate-600">
                Manage enrolled students and track their platform registration.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-[#1E3A6E] px-5 font-bold text-white transition-colors hover:bg-[#294b77]"
            >
              <Plus className="h-5 w-5" /> Add Student
            </button>
          </div>
          {notice && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800"
            >
              {notice}
              <button
                type="button"
                onClick={() => setNotice('')}
                aria-label="Dismiss message"
                className="float-right"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {error && !formOpen && !selected && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-3 text-3xl font-black text-[#1E3A6E]">{value}</p>
              </div>
            ))}
          </div>
          <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[180px] flex-1">
                <Search className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  aria-label="Search admissions"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name or mobile"
                  className="min-h-12 w-full rounded-xl border border-slate-200 pl-10 pr-3 focus:border-[#1E3A6E] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="min-h-12 rounded-xl border border-slate-200 px-3"
              >
                <option value="">All active</option>
                <option value="awaiting_registration">Awaiting Registration</option>
                <option value="verified">Verified</option>
                <option value="archived">Archived</option>
              </select>
              <input
                type="date"
                aria-label="Filter admission date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                }}
                className="min-h-12 rounded-xl border border-slate-200 px-3"
              />
            </div>
            {loading ? (
              <div className="mt-6 space-y-3" role="status" aria-label="Loading admissions">
                {[0, 1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-16 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none"
                  />
                ))}
              </div>
            ) : records.length === 0 ? (
              <div className="py-16 text-center">
                <UsersRound className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-semibold text-slate-600">No admissions found.</p>
              </div>
            ) : (
              <table className="mt-6 block w-full text-left text-sm xl:table">
                <thead className="hidden border-b text-xs uppercase tracking-wide text-slate-500 xl:table-header-group">
                  <tr>
                    {[
                      'Student Name',
                      'Mobile Number',
                      'Course',
                      'Admission Date',
                      'Added By',
                      'Status',
                      'Actions',
                    ].map((h) => (
                      <th key={h} className="p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="block xl:table-row-group">
                  {records.map((record) => {
                    const archived = record.status === 'archived';
                    const verified = record.status === 'verified';
                    return (
                      <tr
                        key={record.id}
                        className="mb-3 block rounded-xl border border-slate-200 p-3 xl:table-row xl:border-x-0 xl:border-t-0"
                      >
                        {[
                          ['Student Name', record.full_name],
                          ['Mobile Number', record.normalized_phone],
                          ['Course', record.course_type || '—'],
                          ['Admission Date', record.admission_date],
                          ['Added By', record.created_by === profile?.id ? 'You' : record.created_by_name],
                        ].map(([label, value]) => (
                          <td
                            key={label}
                            className="flex justify-between gap-2 p-2 text-right [overflow-wrap:anywhere] first:font-bold xl:table-cell xl:text-left"
                          >
                            <span className="shrink-0 text-slate-500 xl:hidden">{label}</span>
                            {value}
                          </td>
                        ))}
                        <td className="block p-2 xl:table-cell">
                          <span
                            className={
                              'inline-block rounded-xl px-3 py-1 text-xs font-bold ' +
                              (verified
                                ? 'bg-green-100 text-green-800'
                                : archived
                                  ? 'bg-slate-100 text-slate-700'
                                  : 'bg-amber-100 text-amber-900')
                            }
                          >
                            {verified ? 'Verified' : archived ? 'Archived' : 'Awaiting Registration'}
                          </span>
                        </td>
                        <td className="block p-2 xl:table-cell">
                          {verified ? (
                            <span className="text-xs text-slate-500">Read only</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {!archived && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(record)}
                                  className="min-h-11 rounded-lg border px-3 font-semibold text-[#294b77] hover:bg-blue-50"
                                >
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setError('');
                                  setSelected(record);
                                }}
                                className="min-h-11 rounded-lg border px-3 font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                {archived ? 'Restore' : 'Archive'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div className="mt-5 flex items-center justify-between text-sm text-slate-600">
              <span>
                {total} {total === 1 ? 'record' : 'records'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="min-h-11 rounded-lg border px-3 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="self-center">{page}</span>
                <button
                  type="button"
                  disabled={page * 20 >= total}
                  onClick={() => setPage(page + 1)}
                  className="min-h-11 rounded-lg border px-3 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
          {isAdmin && (
            <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-[#1E3A6E]">Front Desk staff</h2>
                  <p className="text-sm text-slate-500">Manage admission entry access.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStaffOpen(true)}
                  className="min-h-11 rounded-xl bg-[#F59E24] px-4 font-bold text-[#1E3A6E]"
                >
                  Add staff
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {staff.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                  >
                    <div>
                      <p className="font-semibold">{member.full_name}</p>
                      <p className="text-sm text-slate-500">{member.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStaffActive(member)}
                      className="min-h-11 rounded-lg border px-4 text-sm font-semibold"
                    >
                      {member.front_desk_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      {selected && (
        <dialog
          ref={dialog}
          aria-labelledby="archive-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!saving) {
              setSelected(null);
              setError('');
            }
          }}
          className="m-auto w-[92%] max-w-md rounded-2xl p-6 shadow-xl backdrop:bg-slate-900/50"
        >
          <h2 id="archive-title" className="text-xl font-bold text-[#294b77]">
            {selected.status === 'archived' ? 'Restore admission?' : 'Archive admission?'}
          </h2>
          <p className="mt-4 break-words font-semibold">
            {selected.full_name} · {selected.normalized_phone}
          </p>
          <p className="my-4 text-slate-600">
            {selected.status === 'archived'
              ? 'This number will match again during signup.'
              : 'This number will stop matching during signup. You can restore it from Archived.'}
          </p>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              disabled={saving}
              onClick={() => {
                setSelected(null);
                setError('');
              }}
              className="min-h-11 rounded-xl border px-4"
            >
              Cancel
            </button>
            <button
              disabled={saving}
              onClick={changeArchive}
              className="min-h-11 rounded-xl bg-[#294b77] px-4 font-bold text-white"
            >
              {saving ? 'Saving…' : selected.status === 'archived' ? 'Restore' : 'Archive'}
            </button>
          </div>
        </dialog>
      )}
      {formOpen && (
        <dialog
          ref={dialog}
          aria-labelledby="admission-form-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!saving) {
              setFormOpen(false);
              setError('');
            }
          }}
          className="m-auto w-[92%] max-w-lg rounded-2xl bg-white p-6 shadow-2xl backdrop:bg-slate-900/50"
        >
          <div className="flex items-center justify-between">
            <h2 id="admission-form-title" className="text-xl font-black text-[#1E3A6E]">
              {editing ? 'Edit admission' : 'Add Student'}
            </h2>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setFormOpen(false);
                setError('');
              }}
              aria-label="Close"
              className="p-2"
            >
              <X />
            </button>
          </div>
          <form onSubmit={saveAdmission} className="mt-5 space-y-4">
            <fieldset disabled={saving} className="space-y-4">
              {(
                [
                  ['fullName', 'Full Name', 'text'],
                  ['phone', 'Mobile Number', 'tel'],
                  ['courseType', 'Course Type', 'text'],
                  ['admissionDate', 'Admission Date', 'date'],
                ] as const
              ).map(([key, label, type]) => (
                <label key={key} className="block text-sm font-semibold text-slate-700">
                  {label}
                  <input
                    type={type}
                    required={key === 'fullName' || key === 'phone' || key === 'admissionDate'}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 focus:border-[#1E3A6E] focus:outline-none"
                  />
                </label>
              ))}
              {error && (
                <p role="alert" className="text-red-700">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setFormOpen(false);
                    setError('');
                  }}
                  className="min-h-12 rounded-xl border px-5 font-bold"
                >
                  Cancel
                </button>
                <button
                  disabled={saving}
                  className="min-h-12 rounded-xl bg-[#1E3A6E] px-5 font-bold text-white disabled:opacity-50"
                >
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Student'}
                </button>
              </div>
            </fieldset>
          </form>
        </dialog>
      )}
      {staffOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05162E]/60 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex justify-between">
              <h2 id="staff-form-title" className="text-xl font-black text-[#1E3A6E]">
                Add Front Desk staff
              </h2>
              <button type="button" aria-label="Close" onClick={() => setStaffOpen(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={createStaff} className="mt-5 space-y-4">
              <label className="block text-sm font-semibold">
                Full Name
                <input
                  required
                  minLength={2}
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  className="mt-2 min-h-12 w-full rounded-xl border p-3"
                />
              </label>
              <label className="block text-sm font-semibold">
                Email
                <input
                  required
                  type="email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  className="mt-2 min-h-12 w-full rounded-xl border p-3"
                />
              </label>
              <label className="block text-sm font-semibold">
                Temporary password
                <input
                  required
                  type="password"
                  minLength={12}
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  className="mt-2 min-h-12 w-full rounded-xl border p-3"
                />
              </label>
              <button
                disabled={saving}
                className="min-h-12 w-full rounded-xl bg-[#1E3A6E] font-bold text-white"
              >
                Create account
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
