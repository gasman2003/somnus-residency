import React, { useMemo, useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Edit2,
  GraduationCap,
  BookOpen,
  FlaskConical,
  CalendarRange,
  Award,
  Download,
  FileText,
  AlertTriangle,
  Clock,
  ExternalLink,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { db } from '../db/database';
import type {
  AcademicActivity,
  CpdCourseRecord,
  ScholarlyProject,
  RotationBlock,
  LeaveRecord,
  MilestoneAssessment,
  BoardExamRecord,
  ScholarlyStatus,
  ClinicalActivity,
} from '../db/schema';
import { Card, SectionHeader, Badge, Modal, Field, EmptyState, Toggle, SegmentedControl } from '../components/ui';
import { uid, todayISO, formatDate, cn, calcWorkingDaysInclusive, daysUntil, downloadBlob, safeFileName } from '../lib/utils';
import { computeLeaveUsed } from '../lib/calculations';

type Tab = 'academics' | 'cpd' | 'research' | 'rotations' | 'activities' | 'milestones';

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'academics', label: 'Academics', icon: GraduationCap },
  { key: 'cpd', label: 'CPD / CME', icon: BookOpen },
  { key: 'research', label: 'QI & Research', icon: FlaskConical },
  { key: 'rotations', label: 'Rotations & Leaves', icon: CalendarRange },
  { key: 'activities', label: 'Activities', icon: Activity },
  { key: 'milestones', label: 'Milestones & Exams', icon: Award },
];

export function PortfolioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') as Tab) || 'academics';
  const tab: Tab = TABS.some((t) => t.key === tabParam) ? tabParam : 'academics';
  const setTab = (t: Tab) => setSearchParams({ tab: t });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-clinical-cyan font-medium mb-1">Professional portfolio</p>
        <h1 className="page-title">Portfolio</h1>
        <p className="text-sm text-[#7E8CA2] mt-1.5">
          Academics, CPD, research, rotations, clinical activities, leave, and milestones — all local and de-identified.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap border transition-colors',
                active
                  ? 'bg-clinical-cyan/10 text-clinical-cyan border-clinical-cyan/25'
                  : 'bg-obsidian-800 text-[#8A96A8] border-[#243047] hover:text-[#DCE4EF]'
              )}
            >
              <Icon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'academics' && <AcademicsTab />}
      {tab === 'cpd' && <CpdTab />}
      {tab === 'research' && <ResearchTab />}
      {tab === 'rotations' && <RotationsTab />}
      {tab === 'activities' && <ActivitiesTab />}
      {tab === 'milestones' && <MilestonesTab />}
    </div>
  );
}

/* --------------------------------- Academics --------------------------------- */
function AcademicsTab() {
  const items = useLiveQuery(() => db.academics.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicActivity | null>(null);
  const [filter, setFilter] = useState<'All' | 'Attended' | 'Delivered'>('All');

  const filtered = useMemo(() => {
    const list = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (filter === 'All') return list;
    return list.filter((i) => i.direction === filter);
  }, [items, filter]);

  const attended = items.filter((i) => i.direction === 'Attended').length;
  const delivered = items.filter((i) => i.direction === 'Delivered').length;
  const hours = items.reduce((s, i) => s + (i.durationHours || 0), 0);

  const save = async (record: AcademicActivity) => {
    await db.academics.put(record);
    setOpen(false);
    setEditing(null);
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this academic activity?')) return;
    await db.academics.delete(id);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Attended</div>
          <div className="font-mono text-2xl font-semibold text-clinical-blue mt-1">{attended}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Delivered</div>
          <div className="font-mono text-2xl font-semibold text-clinical-teal mt-1">{delivered}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Total Hours</div>
          <div className="font-mono text-2xl font-semibold text-[#F0F4FA] mt-1">{hours}</div>
        </div>
      </div>

      <Card>
        <SectionHeader
          title="Academic activities"
          subtitle="Track lectures, M&M, journal club, teaching, and simulation — attended vs delivered."
          action={
            <div className="flex items-center gap-2">
              <SegmentedControl
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'All', label: 'All' },
                  { value: 'Attended', label: 'Attended' },
                  { value: 'Delivered', label: 'Delivered' },
                ]}
              />
              <button onClick={() => { setEditing(null); setOpen(true); }} className="btn-primary btn-sm">
                <Plus size={14} /> Add
              </button>
            </div>
          }
        />
        {filtered.length === 0 ? (
          <EmptyState
            icon={<GraduationCap size={22} />}
            title="No academic activities yet"
            description="Log grand rounds, M&M, journal clubs, bedside teaching, or presentations you delivered."
            action={<button onClick={() => setOpen(true)} className="btn-primary btn-sm"><Plus size={14} /> Add activity</button>}
          />
        ) : (
          <div className="divide-y divide-[#1E2A3D]">
            {filtered.map((a) => (
              <div key={a.id} className="py-3 flex items-start gap-3">
                <div className={cn('mt-0.5 w-2 h-2 rounded-full flex-shrink-0', a.direction === 'Delivered' ? 'bg-clinical-teal' : 'bg-clinical-blue')} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#E8EDF4]">{a.title}</span>
                    <Badge tone={a.direction === 'Delivered' ? 'teal' : 'blue'}>{a.direction}</Badge>
                    <Badge tone="slate">{a.type}</Badge>
                  </div>
                  <div className="text-xs text-[#7E8CA2] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>{formatDate(a.date)}</span>
                    <span>{a.durationHours} hr{a.durationHours === 1 ? '' : 's'}</span>
                    {a.role && <span>{a.role}</span>}
                    {a.audience && <span>{a.audience}</span>}
                  </div>
                  {a.notes && <p className="text-xs text-[#8A96A8] mt-1.5">{a.notes}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => { setEditing(a); setOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                  <button onClick={() => remove(a.id)} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <AcademicModal
        open={open}
        initial={editing}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSave={save}
      />
    </div>
  );
}

function AcademicModal({ open, initial, onClose, onSave }: { open: boolean; initial: AcademicActivity | null; onClose: () => void; onSave: (r: AcademicActivity) => void; }) {
  const [draft, setDraft] = useState<AcademicActivity>(blankAcademic());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankAcademic()); }, [open, initial]);
  const set = (k: keyof AcademicActivity, v: any) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit academic activity' : 'Add academic activity'}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Direction">
          <select className="input" value={draft.direction} onChange={(e) => set('direction', e.target.value)}>
            <option value="Attended">Attended</option>
            <option value="Delivered">Delivered (I taught/presented)</option>
          </select>
        </Field>
        <Field label="Type">
          <select className="input" value={draft.type} onChange={(e) => set('type', e.target.value)}>
            {['Grand Rounds','M&M Conference','Journal Club','Didactic Lecture','Board Review','Simulation Session','Bedside Teaching','Other'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Title" className="sm:col-span-2">
          <input className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Management of post-op delirium" />
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={draft.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Duration (hours)">
          <input type="number" min="0" step="0.25" className="input" value={draft.durationHours} onChange={(e) => set('durationHours', Number(e.target.value))} />
        </Field>
        <Field label="Role">
          <select className="input" value={draft.role || ''} onChange={(e) => set('role', e.target.value)}>
            <option value="">—</option>
            {['Presenter','Moderator','Facilitator','Attendee'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Audience">
          <select className="input" value={draft.audience || ''} onChange={(e) => set('audience', e.target.value)}>
            <option value="">—</option>
            {['Medical Students','Junior Residents','Peers','Multidisciplinary','National/International'].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea className="input min-h-[80px]" value={draft.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="De-identified notes..." />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => { if (!draft.title.trim()) return alert('Title is required.'); onSave({ ...draft, title: draft.title.trim() }); }} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankAcademic(): AcademicActivity {
  return { id: uid(), direction: 'Attended', type: 'Grand Rounds', title: '', date: todayISO(), durationHours: 1, audience: '', role: 'Attendee', notes: '', createdAt: new Date().toISOString() };
}

/* --------------------------------- CPD / CME --------------------------------- */
function CpdTab() {
  const items = useLiveQuery(() => db.cpd.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CpdCourseRecord | null>(null);

  const sorted = useMemo(() => [...items].sort((a, b) => (b.dateCompleted || '').localeCompare(a.dateCompleted || '')), [items]);
  const totalCredits = items.reduce((s, i) => s + (i.credits || 0), 0);
  const expiring = items.filter((i) => { const d = daysUntil(i.expiryDate); return d !== null && d <= 90; }).length;

  const save = async (record: CpdCourseRecord) => {
    await db.cpd.put(record);
    setOpen(false);
    setEditing(null);
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this CPD record?')) return;
    await db.cpd.delete(id);
  };
  const downloadCert = (r: CpdCourseRecord) => {
    if (!r.certificateBlob) return;
    downloadBlob(r.certificateBlob, safeFileName(r.certificateFileName || `certificate-${r.title}.pdf`));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Records</div>
          <div className="font-mono text-2xl font-semibold text-[#F0F4FA] mt-1">{items.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Total Credits</div>
          <div className="font-mono text-2xl font-semibold text-clinical-cyan mt-1">{totalCredits}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Expiring ≤ 90d</div>
          <div className={cn('font-mono text-2xl font-semibold mt-1', expiring > 0 ? 'text-clinical-amber' : 'text-clinical-teal')}>{expiring}</div>
        </div>
      </div>

      <Card>
        <SectionHeader
          title="CPD / CME / Courses"
          subtitle="Certificates are stored locally in IndexedDB (offline). Add ACLS, PALS, workshops, conferences."
          action={<button onClick={() => { setEditing(null); setOpen(true); }} className="btn-primary btn-sm"><Plus size={14} /> Add record</button>}
        />
        {sorted.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={22} />}
            title="No CPD records yet"
            description="Track CME credits, ACLS/PALS/BLS, workshops, and conferences. Attach certificates for quick credentialing."
            action={<button onClick={() => setOpen(true)} className="btn-primary btn-sm"><Plus size={14} /> Add CPD record</button>}
          />
        ) : (
          <div className="space-y-2">
            {sorted.map((r) => {
              const days = daysUntil(r.expiryDate);
              const expiryTone = days === null ? null : days < 0 ? 'rose' : days <= 30 ? 'amber' : days <= 90 ? 'amber' : 'teal';
              return (
                <div key={r.id} className="p-3 sm:p-4 rounded-xl bg-obsidian-900/50 border border-[#22304A] flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#E8EDF4]">{r.title}</span>
                      <Badge tone="slate">{r.category}</Badge>
                      {r.certificateBlob && <Badge tone="cyan">Certificate</Badge>}
                      {expiryTone && days !== null && (
                        <Badge tone={expiryTone as any}>
                          {days < 0 ? `Expired ${Math.abs(days)}d ago` : `Expires in ${days}d`}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-[#7E8CA2] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      <span>{r.provider}</span>
                      <span>{formatDate(r.dateCompleted)}</span>
                      <span className="font-mono text-[#A8B6CA]">{r.credits} {r.creditType}</span>
                      {r.expiryDate && <span>Expiry: {formatDate(r.expiryDate)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {r.certificateBlob && (
                      <button onClick={() => downloadCert(r)} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan" title="Download certificate">
                        <Download size={15} />
                      </button>
                    )}
                    <button onClick={() => { setEditing(r); setOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                    <button onClick={() => remove(r.id)} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <CpdModal open={open} initial={editing} onClose={() => { setOpen(false); setEditing(null); }} onSave={save} />
    </div>
  );
}

function CpdModal({ open, initial, onClose, onSave }: { open: boolean; initial: CpdCourseRecord | null; onClose: () => void; onSave: (r: CpdCourseRecord) => void; }) {
  const [draft, setDraft] = useState<CpdCourseRecord>(blankCpd());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankCpd()); }, [open, initial]);
  const set = (k: keyof CpdCourseRecord, v: any) => setDraft((d) => ({ ...d, [k]: v }));

  const handleFile = async (file: File | null) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('File is larger than 10 MB. Consider storing a smaller PDF/image.');
      return;
    }
    setDraft((d) => ({ ...d, certificateBlob: file, certificateFileName: file.name, certificateMime: file.type }));
  };

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit CPD record' : 'Add CPD / CME record'} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Title" className="sm:col-span-2">
          <input className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. ACLS Renewal / ASA Annual Meeting" />
        </Field>
        <Field label="Provider">
          <input className="input" value={draft.provider} onChange={(e) => set('provider', e.target.value)} placeholder="e.g. AHA, ASA, NYSORA" />
        </Field>
        <Field label="Category">
          <select className="input" value={draft.category} onChange={(e) => set('category', e.target.value)}>
            {['CME','CPD','Workshop','Simulation','Conference','Life Support (ACLS/PALS/BLS)'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Date completed">
          <input type="date" className="input" value={draft.dateCompleted} onChange={(e) => set('dateCompleted', e.target.value)} />
        </Field>
        <Field label="Expiry date (optional)" hint="For ACLS/PALS/BLS/licenses.">
          <input type="date" className="input" value={draft.expiryDate || ''} onChange={(e) => set('expiryDate', e.target.value || undefined)} />
        </Field>
        <Field label="Credits">
          <input type="number" min="0" step="0.25" className="input" value={draft.credits} onChange={(e) => set('credits', Number(e.target.value))} />
        </Field>
        <Field label="Credit type">
          <select className="input" value={draft.creditType} onChange={(e) => set('creditType', e.target.value)}>
            {['AMA PRA Cat 1','European CME (ECMEC)','MOCA Patient Safety','Internal Hours','Other'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Certificate (PDF/image, stored locally)" className="sm:col-span-2">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <input
              type="file"
              accept=".pdf,image/*"
              className="block w-full text-sm text-[#A8B6CA] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#2A3650] file:bg-obsidian-700 file:text-[#E8EDF4] file:text-sm file:font-medium hover:file:bg-obsidian-600"
              onChange={(e) => handleFile(e.target.files?.[0] || null)}
            />
            {draft.certificateBlob && (
              <button
                type="button"
                onClick={() => setDraft((d) => ({ ...d, certificateBlob: undefined, certificateFileName: undefined, certificateMime: undefined }))}
                className="btn-ghost btn-sm text-clinical-rose"
              >
                Remove file
              </button>
            )}
          </div>
          {draft.certificateFileName && (
            <p className="text-xs text-clinical-teal mt-2 inline-flex items-center gap-1.5">
              <FileText size={13} /> {draft.certificateFileName}
            </p>
          )}
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => { if (!draft.title.trim()) return alert('Title is required.'); onSave({ ...draft, title: draft.title.trim(), provider: draft.provider.trim() }); }} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankCpd(): CpdCourseRecord {
  return { id: uid(), title: '', provider: '', category: 'CME', dateCompleted: todayISO(), credits: 1, creditType: 'AMA PRA Cat 1', createdAt: new Date().toISOString() };
}

/* --------------------------------- QI & Research --------------------------------- */
const STATUS_ORDER: ScholarlyStatus[] = [
  'Idea / Protocol',
  'IRB / QI Approval',
  'Data Collection',
  'Analysis',
  'Submitted',
  'Presented',
  'Published',
];

const STATUS_TONE: Record<ScholarlyStatus, 'slate' | 'blue' | 'amber' | 'violet' | 'cyan' | 'teal' | 'teal'> = {
  'Idea / Protocol': 'slate',
  'IRB / QI Approval': 'blue',
  'Data Collection': 'amber',
  'Analysis': 'violet',
  'Submitted': 'cyan',
  'Presented': 'teal',
  'Published': 'teal',
};

function ResearchTab() {
  const items = useLiveQuery(() => db.scholarly.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ScholarlyProject | null>(null);

  const sorted = useMemo(() => [...items].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')), [items]);

  const save = async (record: ScholarlyProject) => {
    await db.scholarly.put({ ...record, updatedAt: new Date().toISOString() });
    setOpen(false);
    setEditing(null);
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this project?')) return;
    await db.scholarly.delete(id);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['QI Initiative', 'Clinical Research', 'Case Report / MCC', 'Curriculum Development'] as const).map((track) => (
          <div key={track} className="card p-4">
            <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold leading-snug">{track}</div>
            <div className="font-mono text-2xl font-semibold text-[#F0F4FA] mt-1">{items.filter((i) => i.track === track).length}</div>
          </div>
        ))}
      </div>

      <Card>
        <SectionHeader
          title="QI & Scholarly Projects"
          subtitle="Track the full pipeline from idea to publication/presentation."
          action={<button onClick={() => { setEditing(null); setOpen(true); }} className="btn-primary btn-sm"><Plus size={14} /> Add project</button>}
        />

        {/* Pipeline summary */}
        <div className="flex flex-wrap gap-2 mb-5">
          {STATUS_ORDER.map((s) => {
            const count = items.filter((i) => i.status === s).length;
            return (
              <div key={s} className="px-2.5 py-1.5 rounded-lg bg-obsidian-900 border border-[#22304A] text-[11px] text-[#8A96A8]">
                <span className="font-mono text-[#D7DFEA] mr-1.5">{count}</span>{s}
              </div>
            );
          })}
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            icon={<FlaskConical size={22} />}
            title="No scholarly projects yet"
            description="Track QI initiatives, case reports, clinical research, and curriculum work from protocol to publication."
            action={<button onClick={() => setOpen(true)} className="btn-primary btn-sm"><Plus size={14} /> Add project</button>}
          />
        ) : (
          <div className="space-y-3">
            {sorted.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-obsidian-900/50 border border-[#22304A]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-[#EDF2F8]">{p.title}</h3>
                      <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                      <Badge tone="slate">{p.track}</Badge>
                    </div>
                    <div className="text-xs text-[#7E8CA2] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Role: {p.role}</span>
                      {p.mentor && <span>Mentor: {p.mentor}</span>}
                      <span>Started {formatDate(p.startDate)}</span>
                      {p.targetJournalOrConference && <span>Target: {p.targetJournalOrConference}</span>}
                    </div>
                    {p.impactSummary && <p className="text-xs text-[#A8B6CA] mt-2">{p.impactSummary}</p>}
                    {p.citationOrDoi && <p className="text-xs text-clinical-cyan mt-1 font-mono break-all">{p.citationOrDoi}</p>}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => { setEditing(p); setOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                    <button onClick={() => remove(p.id)} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                  </div>
                </div>
                {/* Mini pipeline */}
                <div className="mt-3 flex gap-1">
                  {STATUS_ORDER.map((s, idx) => {
                    const currentIdx = STATUS_ORDER.indexOf(p.status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={s} className={cn('h-1.5 flex-1 rounded-full', done ? 'bg-clinical-cyan/80' : 'bg-[#1C2740]')} title={s} />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ResearchModal open={open} initial={editing} onClose={() => { setOpen(false); setEditing(null); }} onSave={save} />
    </div>
  );
}

function ResearchModal({ open, initial, onClose, onSave }: { open: boolean; initial: ScholarlyProject | null; onClose: () => void; onSave: (r: ScholarlyProject) => void; }) {
  const [draft, setDraft] = useState<ScholarlyProject>(blankProject());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankProject()); }, [open, initial]);
  const set = (k: keyof ScholarlyProject, v: any) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit project' : 'Add scholarly project'} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Title" className="sm:col-span-2">
          <input className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="Project title" />
        </Field>
        <Field label="Track">
          <select className="input" value={draft.track} onChange={(e) => set('track', e.target.value)}>
            {['QI Initiative','Clinical Research','Case Report / MCC','Curriculum Development'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Role">
          <select className="input" value={draft.role} onChange={(e) => set('role', e.target.value)}>
            {['Principal Investigator','Co-Investigator','QI Lead','Team Member'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value)}>
            {STATUS_ORDER.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Mentor / Supervisor">
          <input className="input" value={draft.mentor} onChange={(e) => set('mentor', e.target.value)} placeholder="Name" />
        </Field>
        <Field label="Start date">
          <input type="date" className="input" value={draft.startDate} onChange={(e) => set('startDate', e.target.value)} />
        </Field>
        <Field label="Completion date (optional)">
          <input type="date" className="input" value={draft.completionDate || ''} onChange={(e) => set('completionDate', e.target.value || undefined)} />
        </Field>
        <Field label="Target journal / conference">
          <input className="input" value={draft.targetJournalOrConference || ''} onChange={(e) => set('targetJournalOrConference', e.target.value)} />
        </Field>
        <Field label="Citation / DOI">
          <input className="input" value={draft.citationOrDoi || ''} onChange={(e) => set('citationOrDoi', e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Impact summary" className="sm:col-span-2">
          <textarea className="input min-h-[80px]" value={draft.impactSummary || ''} onChange={(e) => set('impactSummary', e.target.value)} placeholder="e.g. Reduced OR hypothermia rate by 18%" />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => { if (!draft.title.trim()) return alert('Title is required.'); onSave({ ...draft, title: draft.title.trim() }); }} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankProject(): ScholarlyProject {
  return { id: uid(), track: 'QI Initiative', title: '', role: 'Team Member', status: 'Idea / Protocol', mentor: '', startDate: todayISO(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}

/* --------------------------------- Rotations & Leaves --------------------------------- */
function RotationsTab() {
  const rotations = useLiveQuery(() => db.rotations.toArray(), [], []);
  const leaves = useLiveQuery(() => db.leaves.toArray(), [], []);
  const cases = useLiveQuery(() => db.cases.toArray(), [], []);
  const [rotOpen, setRotOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [editingRot, setEditingRot] = useState<RotationBlock | null>(null);
  const [editingLeave, setEditingLeave] = useState<LeaveRecord | null>(null);

  const sortedRots = useMemo(() => [...rotations].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')), [rotations]);
  const sortedLeaves = useMemo(() => [...leaves].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')), [leaves]);
  const leaveUsed = computeLeaveUsed(leaves);

  const rotationStats = useMemo(() => {
    const byId = new Map<string, { count: number; minutes: number }>();
    for (const r of rotations) byId.set(r.id, { count: 0, minutes: 0 });
    let unlinked = 0;
    for (const c of cases) {
      if (c.rotationId && byId.has(c.rotationId)) {
        const s = byId.get(c.rotationId)!;
        s.count += 1;
        s.minutes += c.timestamps.totalMinutes || 0;
      } else {
        // Also count by date match as "suggested" but keep unlinked count honest
        const match = rotations.find((r) => r.startDate <= c.date && c.date <= r.endDate);
        if (match && byId.has(match.id) && !c.rotationId) {
          // don't auto-assign, just track unlinked
        }
        if (!c.rotationId) unlinked++;
      }
    }
    return { byId, unlinked };
  }, [cases, rotations]);

  const saveRot = async (r: RotationBlock) => { await db.rotations.put(r); setRotOpen(false); setEditingRot(null); };
  const saveLeave = async (l: LeaveRecord) => { await db.leaves.put(l); setLeaveOpen(false); setEditingLeave(null); };

  return (
    <div className="space-y-4">
      <Card>
        <SectionHeader
          title="ABA leave tracker"
          subtitle="Working-day count toward the 60-day CA-1 to CA-3 absence cap."
          action={<button onClick={() => { setEditingLeave(null); setLeaveOpen(true); }} className="btn-primary btn-sm"><Plus size={14} /> Add leave</button>}
        />
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 mb-4">
          <div>
            <div className="font-mono text-3xl font-semibold text-[#F3F6FA]">
              {leaveUsed}<span className="text-[#5E6C82] text-xl"> / 60</span>
            </div>
            <div className="text-xs text-[#7E8CA2] mt-1">working days used</div>
          </div>
          <div className="flex-1 max-w-md">
            <div className="h-3 w-full rounded-full bg-[#1C2740] overflow-hidden border border-[#25324A]">
              <div
                className={cn('h-full rounded-full transition-all', leaveUsed >= 55 ? 'bg-clinical-rose' : leaveUsed >= 45 ? 'bg-clinical-amber' : 'bg-clinical-teal')}
                style={{ width: `${Math.min(100, (leaveUsed / 60) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[#6F7F96] mt-1.5">
              <span>0</span>
              <span className={cn(leaveUsed >= 45 ? 'text-clinical-amber' : 'text-[#6F7F96]')}>45 warning</span>
              <span className="text-clinical-rose">60 cap</span>
            </div>
          </div>
          <Badge tone={leaveUsed >= 60 ? 'rose' : leaveUsed >= 45 ? 'amber' : 'teal'}>
            {Math.max(0, 60 - leaveUsed)} days remaining
          </Badge>
        </div>

        {sortedLeaves.length === 0 ? (
          <p className="text-sm text-[#6F7F96] py-4">No leave records yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#7E8CA2] border-b border-[#243047]">
                  <th className="py-2.5 px-2 font-semibold">Type</th>
                  <th className="py-2.5 px-2 font-semibold">Start</th>
                  <th className="py-2.5 px-2 font-semibold">End</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Working days</th>
                  <th className="py-2.5 px-2 font-semibold">Notes</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2740]">
                {sortedLeaves.map((l) => (
                  <tr key={l.id} className="hover:bg-obsidian-700/20">
                    <td className="py-3 px-2 text-[#E4E9F1]">{l.type}</td>
                    <td className="py-3 px-2 text-[#A8B6CA]">{formatDate(l.startDate)}</td>
                    <td className="py-3 px-2 text-[#A8B6CA]">{formatDate(l.endDate)}</td>
                    <td className="py-3 px-2 text-right font-mono text-[#E8EDF4]">{l.workingDaysCount}</td>
                    <td className="py-3 px-2 text-[#7E8CA2] max-w-[200px] truncate">{l.notes || '—'}</td>
                    <td className="py-3 px-2 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => { setEditingLeave(l); setLeaveOpen(true); }} className="btn-ghost !p-1.5 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={14} /></button>
                        <button onClick={async () => { if (confirm('Delete leave record?')) await db.leaves.delete(l.id); }} className="btn-ghost !p-1.5 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Rotation blocks"
          subtitle="Your 48-month schedule by PGY/CA level and service. Link cases to rotations for per-rotation analytics."
          action={<button onClick={() => { setEditingRot(null); setRotOpen(true); }} className="btn-secondary btn-sm"><Plus size={14} /> Add rotation</button>}
        />
        {sortedRots.length > 0 && (
          <div className="mb-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
              <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Rotations</div>
              <div className="font-mono text-xl text-[#F0F4FA] mt-1">{sortedRots.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
              <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Cases linked</div>
              <div className="font-mono text-xl text-clinical-cyan mt-1">{cases.length - rotationStats.unlinked}</div>
            </div>
            <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
              <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Unlinked cases</div>
              <div className={cn('font-mono text-xl mt-1', rotationStats.unlinked > 0 ? 'text-clinical-amber' : 'text-clinical-teal')}>{rotationStats.unlinked}</div>
            </div>
            <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
              <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Avg cases/rotation</div>
              <div className="font-mono text-xl text-[#F0F4FA] mt-1">
                {sortedRots.length ? Math.round((cases.length - rotationStats.unlinked) / sortedRots.length) : 0}
              </div>
            </div>
          </div>
        )}
        {sortedRots.length === 0 ? (
          <EmptyState icon={<CalendarRange size={22} />} title="No rotations logged" description="Add rotation blocks to visualize your training timeline and track per-rotation case volume." action={<button onClick={() => setRotOpen(true)} className="btn-primary btn-sm"><Plus size={14} /> Add rotation</button>} />
        ) : (
          <div className="space-y-2">
            {sortedRots.map((r) => {
              const now = todayISO();
              const active = r.startDate <= now && now <= r.endDate;
              const stats = rotationStats.byId.get(r.id) || { count: 0, minutes: 0 };
              const target = r.targetCases || 0;
              const pct = target > 0 ? Math.min(100, Math.round((stats.count / target) * 100)) : 0;
              return (
                <div key={r.id} className={cn('p-3 sm:p-4 rounded-xl border flex items-start gap-3', active ? 'bg-clinical-cyan/5 border-clinical-cyan/25' : 'bg-obsidian-900/50 border-[#22304A]')}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#E8EDF4]">{r.serviceName}</span>
                      <Badge tone="blue">{r.pgyLevel}</Badge>
                      {active && <Badge tone="teal">Current</Badge>}
                      <span className="text-[11px] font-mono text-[#A8B6CA]">{stats.count} case{stats.count === 1 ? '' : 's'}</span>
                    </div>
                    <div className="text-xs text-[#7E8CA2] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      <span>{r.hospitalSite || 'Site not set'}</span>
                      <span>{formatDate(r.startDate)} – {formatDate(r.endDate)}</span>
                      {target > 0 ? <span>Target: {stats.count}/{target}</span> : <span className="text-[#607086]">No case target set</span>}
                      {stats.minutes > 0 ? <span>{Math.round(stats.minutes / 60)}h logged</span> : null}
                    </div>
                    {target > 0 && (
                      <div className="mt-2.5 max-w-sm">
                        <div className="h-1.5 w-full rounded-full bg-[#1C2740] overflow-hidden border border-[#25324A]">
                          <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-clinical-teal' : pct >= 70 ? 'bg-clinical-amber' : 'bg-clinical-cyan')} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )}
                    {r.notes && <p className="text-xs text-[#8A96A8] mt-1.5">{r.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => { setEditingRot(r); setRotOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                    <button onClick={async () => { if (confirm('Delete rotation?')) await db.rotations.delete(r.id); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <RotationModal open={rotOpen} initial={editingRot} onClose={() => { setRotOpen(false); setEditingRot(null); }} onSave={saveRot} />
      <LeaveModal open={leaveOpen} initial={editingLeave} onClose={() => { setLeaveOpen(false); setEditingLeave(null); }} onSave={saveLeave} />
    </div>
  );
}

function RotationModal({ open, initial, onClose, onSave }: { open: boolean; initial: RotationBlock | null; onClose: () => void; onSave: (r: RotationBlock) => void; }) {
  const [draft, setDraft] = useState<RotationBlock>(blankRotation());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankRotation()); }, [open, initial]);
  const set = (k: keyof RotationBlock, v: any) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit rotation' : 'Add rotation block'}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="PGY / CA level">
          <select className="input" value={draft.pgyLevel} onChange={(e) => set('pgyLevel', e.target.value)}>
            {['PGY-1','CA-1','CA-2','CA-3','Fellow'].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Service">
          <select className="input" value={draft.serviceName} onChange={(e) => set('serviceName', e.target.value)}>
            {['General OR','Cardiac','Pediatric','Obstetric','Neuroanesthesia','Regional / Acute Pain','Chronic Pain','ICU / CCM','Preop Clinic','PACU','Off-Service','Other'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Hospital / Site">
          <input className="input" value={draft.hospitalSite} onChange={(e) => set('hospitalSite', e.target.value)} />
        </Field>
        <Field label="Target cases (optional)">
          <input type="number" min="0" className="input" value={draft.targetCases ?? ''} onChange={(e) => set('targetCases', e.target.value === '' ? undefined : Number(e.target.value))} />
        </Field>
        <Field label="Start date">
          <input type="date" className="input" value={draft.startDate} onChange={(e) => set('startDate', e.target.value)} />
        </Field>
        <Field label="End date">
          <input type="date" className="input" value={draft.endDate} onChange={(e) => set('endDate', e.target.value)} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea className="input min-h-[70px]" value={draft.notes || ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => { if (!draft.startDate || !draft.endDate) return alert('Start and end dates are required.'); onSave(draft); }} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankRotation(): RotationBlock {
  return { id: uid(), pgyLevel: 'CA-1', serviceName: 'General OR', hospitalSite: '', startDate: todayISO(), endDate: todayISO(), notes: '' };
}

function LeaveModal({ open, initial, onClose, onSave }: { open: boolean; initial: LeaveRecord | null; onClose: () => void; onSave: (r: LeaveRecord) => void; }) {
  const [draft, setDraft] = useState<LeaveRecord>(blankLeave());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankLeave()); }, [open, initial]);
  const set = (k: keyof LeaveRecord, v: any) => setDraft((d) => ({ ...d, [k]: v }));

  useEffect(() => {
    if (draft.startDate && draft.endDate) {
      const days = calcWorkingDaysInclusive(draft.startDate, draft.endDate);
      setDraft((d) => (d.workingDaysCount === days ? d : { ...d, workingDaysCount: days }));
    }
  }, [draft.startDate, draft.endDate]);

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit leave' : 'Add leave record'}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Type" className="sm:col-span-2">
          <select className="input" value={draft.type} onChange={(e) => set('type', e.target.value)}>
            {['Annual / Vacation','Sick Leave','Conference / Educational','Parental','Emergency / Compassionate','Exam Leave'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Start date">
          <input type="date" className="input" value={draft.startDate} onChange={(e) => set('startDate', e.target.value)} />
        </Field>
        <Field label="End date">
          <input type="date" className="input" value={draft.endDate} onChange={(e) => set('endDate', e.target.value)} />
        </Field>
        <Field label="Working days (auto-calculated)" hint="Mon–Fri inclusive. Adjust if needed.">
          <input type="number" min="0" className="input font-mono" value={draft.workingDaysCount} onChange={(e) => set('workingDaysCount', Number(e.target.value))} />
        </Field>
        <Field label="Approved by (optional)">
          <input className="input" value={draft.approvedBy || ''} onChange={(e) => set('approvedBy', e.target.value)} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea className="input min-h-[70px]" value={draft.notes || ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => { if (!draft.startDate || !draft.endDate) return alert('Dates are required.'); onSave(draft); }} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankLeave(): LeaveRecord {
  return { id: uid(), type: 'Annual / Vacation', startDate: todayISO(), endDate: todayISO(), workingDaysCount: 1, notes: '' };
}

/* --------------------------------- Milestones & Exams --------------------------------- */
function MilestonesTab() {
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);
  const exams = useLiveQuery(() => db.boardExams.toArray(), [], []);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [examOpen, setExamOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<MilestoneAssessment | null>(null);
  const [editingExam, setEditingExam] = useState<BoardExamRecord | null>(null);

  const sortedMilestones = useMemo(() => [...milestones].sort((a, b) => (a.date || '').localeCompare(b.date || '')), [milestones]);
  const sortedExams = useMemo(() => [...exams].sort((a, b) => (a.date || '').localeCompare(b.date || '')), [exams]);
  const latestMilestone = sortedMilestones[sortedMilestones.length - 1];

  const radarData = latestMilestone ? [
    { domain: 'Patient Care', value: latestMilestone.domainScores.patientCare, full: 5 },
    { domain: 'Medical Knowledge', value: latestMilestone.domainScores.medicalKnowledge, full: 5 },
    { domain: 'Systems-Based', value: latestMilestone.domainScores.systemsBasedPractice, full: 5 },
    { domain: 'Practice-Based', value: latestMilestone.domainScores.practiceBasedLearning, full: 5 },
    { domain: 'Professionalism', value: latestMilestone.domainScores.professionalism, full: 5 },
    { domain: 'Communication', value: latestMilestone.domainScores.interpersonalCommunication, full: 5 },
  ] : [];

  const iteSeries = sortedExams
    .filter((e) => e.exam === 'ITE' && typeof e.percentile === 'number')
    .map((e) => ({ label: e.pgyLevel || e.date.slice(0, 4), percentile: e.percentile, score: e.score }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <SectionHeader
            title="Milestone radar"
            subtitle={latestMilestone ? `Latest: ${latestMilestone.pgyLevel} ${latestMilestone.period} (${formatDate(latestMilestone.date)})` : 'Add a milestone assessment to see your radar.'}
            action={<button onClick={() => { setEditingMilestone(null); setMilestoneOpen(true); }} className="btn-primary btn-sm"><Plus size={14} /> Add milestone</button>}
          />
          {latestMilestone ? (
            <div className="h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#2A3650" />
                  <PolarAngleAxis dataKey="domain" tick={{ fill: '#A8B6CA', fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fill: '#6F7F96', fontSize: 10 }} />
                  <Radar name="Level" dataKey="value" stroke="#2DD4D4" fill="#2DD4D4" fillOpacity={0.2} strokeWidth={2} />
                  <Tooltip contentStyle={{ backgroundColor: '#151C2B', border: '1px solid #2A3650', borderRadius: 10, color: '#E8EDF4' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-[#6F7F96]">No milestone assessments recorded yet.</div>
          )}
        </Card>

        <Card>
          <SectionHeader
            title="ITE / Board exam trend"
            subtitle="Track ITE percentiles and board exam milestones."
            action={<button onClick={() => { setEditingExam(null); setExamOpen(true); }} className="btn-secondary btn-sm"><Plus size={14} /> Add exam</button>}
          />
          {iteSeries.length > 0 ? (
            <div className="h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={iteSeries} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2A3D" />
                  <XAxis dataKey="label" tick={{ fill: '#7E8CA2', fontSize: 11 }} axisLine={{ stroke: '#243047' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#7E8CA2', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#151C2B', border: '1px solid #2A3650', borderRadius: 10, color: '#E8EDF4' }} />
                  <Legend />
                  <Line type="monotone" dataKey="percentile" name="Percentile" stroke="#2DD4D4" strokeWidth={2.5} dot={{ fill: '#2DD4D4', r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-[#A8B6CA]">No ITE percentile data yet.</p>
              <p className="text-xs text-[#6F7F96] mt-1">Add exam records with percentiles to see your trend line.</p>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader title="Milestone assessments" subtitle="Biannual CCC milestone snapshots (1.0–5.0)." />
        {sortedMilestones.length === 0 ? (
          <p className="text-sm text-[#6F7F96] py-6 text-center">No milestone assessments yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#7E8CA2] border-b border-[#243047]">
                  <th className="py-2.5 px-2 font-semibold">Date</th>
                  <th className="py-2.5 px-2 font-semibold">Level</th>
                  <th className="py-2.5 px-2 font-semibold">Period</th>
                  <th className="py-2.5 px-2 font-semibold text-right">PC</th>
                  <th className="py-2.5 px-2 font-semibold text-right">MK</th>
                  <th className="py-2.5 px-2 font-semibold text-right">SBP</th>
                  <th className="py-2.5 px-2 font-semibold text-right">PBLI</th>
                  <th className="py-2.5 px-2 font-semibold text-right">PROF</th>
                  <th className="py-2.5 px-2 font-semibold text-right">ICS</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2740]">
                {sortedMilestones.map((m) => (
                  <tr key={m.id} className="hover:bg-obsidian-700/20">
                    <td className="py-3 px-2 text-[#A8B6CA]">{formatDate(m.date)}</td>
                    <td className="py-3 px-2"><Badge tone="blue">{m.pgyLevel}</Badge></td>
                    <td className="py-3 px-2 text-[#D7DFEA]">{m.period}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.patientCare.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.medicalKnowledge.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.systemsBasedPractice.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.practiceBasedLearning.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.professionalism.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right font-mono">{m.domainScores.interpersonalCommunication.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => { setEditingMilestone(m); setMilestoneOpen(true); }} className="btn-ghost !p-1.5 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={14} /></button>
                        <button onClick={async () => { if (confirm('Delete milestone?')) await db.milestones.delete(m.id); }} className="btn-ghost !p-1.5 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader title="Board exams & ITE" subtitle="ITE, BASIC, ADVANCED, APPLIED, and other exam records." />
        {sortedExams.length === 0 ? (
          <p className="text-sm text-[#6F7F96] py-6 text-center">No exam records yet.</p>
        ) : (
          <div className="space-y-2">
            {sortedExams.map((e) => (
              <div key={e.id} className="p-3 rounded-xl bg-obsidian-900/50 border border-[#22304A] flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#E8EDF4]">{e.exam}</span>
                    {e.pgyLevel && <Badge tone="blue">{e.pgyLevel}</Badge>}
                    {e.passed === true && <Badge tone="teal">Passed</Badge>}
                    {e.passed === false && <Badge tone="rose">Not passed</Badge>}
                  </div>
                  <div className="text-xs text-[#7E8CA2] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                    <span>{formatDate(e.date)}</span>
                    {typeof e.score === 'number' && <span>Score: <span className="font-mono text-[#D7DFEA]">{e.score}</span></span>}
                    {typeof e.percentile === 'number' && <span>Percentile: <span className="font-mono text-[#D7DFEA]">{e.percentile}%</span></span>}
                  </div>
                  {e.notes && <p className="text-xs text-[#8A96A8] mt-1.5">{e.notes}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => { setEditingExam(e); setExamOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                  <button onClick={async () => { if (confirm('Delete exam record?')) await db.boardExams.delete(e.id); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <MilestoneModal open={milestoneOpen} initial={editingMilestone} onClose={() => { setMilestoneOpen(false); setEditingMilestone(null); }} onSave={async (r) => { await db.milestones.put(r); setMilestoneOpen(false); setEditingMilestone(null); }} />
      <ExamModal open={examOpen} initial={editingExam} onClose={() => { setExamOpen(false); setEditingExam(null); }} onSave={async (r) => { await db.boardExams.put(r); setExamOpen(false); setEditingExam(null); }} />
    </div>
  );
}

function MilestoneModal({ open, initial, onClose, onSave }: { open: boolean; initial: MilestoneAssessment | null; onClose: () => void; onSave: (r: MilestoneAssessment) => void; }) {
  const [draft, setDraft] = useState<MilestoneAssessment>(blankMilestone());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankMilestone()); }, [open, initial]);
  const setScore = (k: keyof MilestoneAssessment['domainScores'], v: number) => setDraft((d) => ({ ...d, domainScores: { ...d.domainScores, [k]: v } }));
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit milestone assessment' : 'Add milestone assessment'} wide>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Date">
          <input type="date" className="input" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
        </Field>
        <Field label="PGY / CA level">
          <select className="input" value={draft.pgyLevel} onChange={(e) => setDraft((d) => ({ ...d, pgyLevel: e.target.value as any }))}>
            {['PGY-1','CA-1','CA-2','CA-3','Fellow'].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Period">
          <select className="input" value={draft.period} onChange={(e) => setDraft((d) => ({ ...d, period: e.target.value as any }))}>
            <option value="Mid-Year (Dec)">Mid-Year (Dec)</option>
            <option value="Year-End (Jun)">Year-End (Jun)</option>
            <option value="Other">Other</option>
          </select>
        </Field>
      </div>
      <div className="mt-5">
        <div className="label mb-2">Domain scores (1.0 – 5.0)</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {([
            ['patientCare', 'Patient Care'],
            ['medicalKnowledge', 'Medical Knowledge'],
            ['systemsBasedPractice', 'Systems-Based Practice'],
            ['practiceBasedLearning', 'Practice-Based Learning'],
            ['professionalism', 'Professionalism'],
            ['interpersonalCommunication', 'Interpersonal & Communication'],
          ] as [keyof MilestoneAssessment['domainScores'], string][]).map(([k, label]) => (
            <Field key={k} label={label}>
              <input type="number" min="1" max="5" step="0.5" className="input font-mono" value={draft.domainScores[k]} onChange={(e) => setScore(k, Number(e.target.value))} />
            </Field>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 mt-4">
        <Field label="CCC feedback">
          <textarea className="input min-h-[80px]" value={draft.cccFeedback} onChange={(e) => setDraft((d) => ({ ...d, cccFeedback: e.target.value }))} />
        </Field>
        <Field label="Action plan">
          <textarea className="input min-h-[80px]" value={draft.actionPlan} onChange={(e) => setDraft((d) => ({ ...d, actionPlan: e.target.value }))} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => onSave(draft)} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankMilestone(): MilestoneAssessment {
  return {
    id: uid(),
    date: todayISO(),
    pgyLevel: 'CA-1',
    period: 'Mid-Year (Dec)',
    domainScores: {
      patientCare: 2.5,
      medicalKnowledge: 2.5,
      systemsBasedPractice: 2.5,
      practiceBasedLearning: 2.5,
      professionalism: 3,
      interpersonalCommunication: 3,
    },
    cccFeedback: '',
    actionPlan: '',
  };
}

function ExamModal({ open, initial, onClose, onSave }: { open: boolean; initial: BoardExamRecord | null; onClose: () => void; onSave: (r: BoardExamRecord) => void; }) {
  const [draft, setDraft] = useState<BoardExamRecord>(blankExam());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankExam()); }, [open, initial]);
  const set = (k: keyof BoardExamRecord, v: any) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit exam record' : 'Add exam record'}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Exam">
          <select className="input" value={draft.exam} onChange={(e) => set('exam', e.target.value)}>
            {['ITE','BASIC','ADVANCED','APPLIED','Other'].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={draft.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="PGY / CA level">
          <select className="input" value={draft.pgyLevel || ''} onChange={(e) => set('pgyLevel', e.target.value || undefined)}>
            <option value="">—</option>
            {['PGY-1','CA-1','CA-2','CA-3','Fellow'].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Score (optional)">
          <input type="number" className="input" value={draft.score ?? ''} onChange={(e) => set('score', e.target.value === '' ? undefined : Number(e.target.value))} />
        </Field>
        <Field label="Percentile (optional)">
          <input type="number" min="0" max="100" className="input" value={draft.percentile ?? ''} onChange={(e) => set('percentile', e.target.value === '' ? undefined : Number(e.target.value))} />
        </Field>
        <Field label="Result">
          <select className="input" value={draft.passed === undefined ? '' : draft.passed ? 'pass' : 'fail'} onChange={(e) => set('passed', e.target.value === '' ? undefined : e.target.value === 'pass')}>
            <option value="">Not recorded</option>
            <option value="pass">Passed</option>
            <option value="fail">Not passed</option>
          </select>
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea className="input min-h-[70px]" value={draft.notes || ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => onSave(draft)} className="btn-primary">Save</button>
      </div>
    </Modal>
  );
}
function blankExam(): BoardExamRecord {
  return { id: uid(), exam: 'ITE', date: todayISO(), notes: '' };
}

/* --------------------------------- Clinical Activities --------------------------------- */
const ACTIVITY_TYPES: ClinicalActivity['type'][] = [
  'SICU',
  'Acute Pain Rounds',
  'Chronic Pain Clinic',
  'Preoperative Assessment',
  'Obstetric Epidural Follow-up',
  'PACU',
  'Airway Management',
  'Code / Trauma Response',
  'Consult',
  'Regional Block Rounds',
  'Other',
];

function blankActivity(): ClinicalActivity {
  return {
    id: uid(),
    date: todayISO(),
    type: 'SICU',
    title: '',
    hospitalSite: '',
    supervisor: '',
    durationHours: 8,
    patientCount: undefined,
    notes: '',
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function ActivitiesTab() {
  const items = useLiveQuery(() => db.activities.toArray(), [], []);
  const rotations = useLiveQuery(() => db.rotations.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClinicalActivity | null>(null);
  const [filter, setFilter] = useState<string>('All');

  const rotationById = useMemo(() => new Map(rotations.map((r) => [r.id, r])), [rotations]);
  const sorted = useMemo(() => {
    const list = [...items].sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
    if (filter === 'All') return list;
    return list.filter((i) => i.type === filter);
  }, [items, filter]);

  const totalHours = items.reduce((s, i) => s + (i.durationHours || 0), 0);
  const totalEncounters = items.reduce((s, i) => s + (i.patientCount || 0), 0);
  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.type, (m.get(i.type) || 0) + 1);
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const save = async (record: ClinicalActivity) => {
    await db.activities.put({ ...record, updatedAt: new Date().toISOString() });
    setOpen(false);
    setEditing(null);
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this activity?')) return;
    await db.activities.delete(id);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Activities</div>
          <div className="font-mono text-2xl font-semibold text-[#F0F4FA] mt-1">{items.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Total Hours</div>
          <div className="font-mono text-2xl font-semibold text-clinical-cyan mt-1">{totalHours}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Encounters</div>
          <div className="font-mono text-2xl font-semibold text-clinical-teal mt-1">{totalEncounters}</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Types Logged</div>
          <div className="font-mono text-2xl font-semibold text-[#F0F4FA] mt-1">{typeCounts.length}</div>
        </div>
      </div>

      <Card>
        <SectionHeader
          title="Rotation / Clinical Activities"
          subtitle="Log SICU, pain rounds, preop clinic, OB epidural follow-up, and other non-OR activities."
          action={
            <button onClick={() => { setEditing(null); setOpen(true); }} className="btn-primary btn-sm">
              <Plus size={14} /> Add activity
            </button>
          }
        />

        <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
          {['All', ...ACTIVITY_TYPES].map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={cn(
                'px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors',
                filter === t
                  ? 'bg-clinical-cyan/10 text-clinical-cyan border-clinical-cyan/25'
                  : 'bg-obsidian-900 text-[#8A96A8] border-[#2A3650] hover:text-[#D6DEE9]'
              )}
            >
              {t}
            </button>
          ))}
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            icon={<Activity size={22} />}
            title={items.length === 0 ? 'No activities logged yet' : 'No matching activities'}
            description="Track SICU shifts, acute/chronic pain rounds, preop clinic, OB epidural follow-up, and other non-OR rotation activities."
            action={items.length === 0 ? <button onClick={() => setOpen(true)} className="btn-primary btn-sm"><Plus size={14} /> Add activity</button> : undefined}
          />
        ) : (
          <div className="space-y-2">
            {sorted.map((a) => {
              const rot = a.rotationId ? rotationById.get(a.rotationId) : undefined;
              return (
                <div key={a.id} className="p-3 sm:p-4 rounded-xl bg-obsidian-900/50 border border-[#22304A] flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#E8EDF4]">{a.title || a.type}</span>
                      <Badge tone="cyan">{a.type}</Badge>
                      {rot && <Badge tone="blue">{rot.serviceName}</Badge>}
                    </div>
                    <div className="text-xs text-[#7E8CA2] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      <span>{formatDate(a.date)}</span>
                      {a.hospitalSite && <span>{a.hospitalSite}</span>}
                      {a.supervisor && <span>Supervisor: {a.supervisor}</span>}
                      <span className="font-mono text-[#A8B6CA]">{a.durationHours}h</span>
                      {typeof a.patientCount === 'number' && a.patientCount > 0 && <span>{a.patientCount} patients/encounters</span>}
                    </div>
                    {a.notes && <p className="text-xs text-[#8A96A8] mt-1.5 line-clamp-2">{a.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => { setEditing(a); setOpen(true); }} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"><Edit2 size={15} /></button>
                    <button onClick={() => remove(a.id)} className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ActivityModal
        open={open}
        initial={editing}
        rotations={rotations}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSave={save}
      />
    </div>
  );
}

function ActivityModal({
  open,
  initial,
  rotations,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: ClinicalActivity | null;
  rotations: RotationBlock[];
  onClose: () => void;
  onSave: (r: ClinicalActivity) => void;
}) {
  const [draft, setDraft] = useState<ClinicalActivity>(blankActivity());
  useEffect(() => { if (open) setDraft(initial ? structuredClone(initial) : blankActivity()); }, [open, initial]);
  const set = (k: keyof ClinicalActivity, v: any) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit activity' : 'Log rotation activity'} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Activity type">
          <select className="input" value={draft.type} onChange={(e) => set('type', e.target.value)}>
            {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={draft.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Title / summary" className="sm:col-span-2">
          <input className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. SICU day shift, Morning acute pain rounds" />
        </Field>
        <Field label="Rotation block (optional)">
          <select className="input" value={draft.rotationId || ''} onChange={(e) => set('rotationId', e.target.value || undefined)}>
            <option value="">— No rotation linked —</option>
            {[...rotations].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')).map((r) => (
              <option key={r.id} value={r.id}>{r.pgyLevel} · {r.serviceName} ({r.startDate} → {r.endDate})</option>
            ))}
          </select>
        </Field>
        <Field label="Hospital / site">
          <input className="input" value={draft.hospitalSite} onChange={(e) => set('hospitalSite', e.target.value)} placeholder="e.g. SICU, Pain Clinic, Preop Clinic" />
        </Field>
        <Field label="Supervisor">
          <input className="input" value={draft.supervisor} onChange={(e) => set('supervisor', e.target.value)} placeholder="Name or initials" />
        </Field>
        <Field label="Duration (hours)">
          <input type="number" min="0" step="0.25" className="input font-mono" value={draft.durationHours} onChange={(e) => set('durationHours', Number(e.target.value))} />
        </Field>
        <Field label="Patients / encounters (optional)">
          <input type="number" min="0" className="input font-mono" value={draft.patientCount ?? ''} onChange={(e) => set('patientCount', e.target.value === '' ? undefined : Number(e.target.value))} />
        </Field>
        <Field label="Tags (comma-separated)">
          <input className="input" value={draft.tags.join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} placeholder="e.g. ICU, pain, preop" />
        </Field>
        <Field label="Notes (de-identified)" className="sm:col-span-2" hint="No patient names, MRNs, DOBs, or identifiers.">
          <textarea className="input min-h-[90px]" value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder="De-identified reflection or activity notes..." />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button
          onClick={() => {
            if (!draft.title.trim() && !draft.type) return alert('Title or activity type is required.');
            onSave({ ...draft, title: draft.title.trim() || draft.type });
          }}
          className="btn-primary"
        >
          Save
        </button>
      </div>
    </Modal>
  );
}
