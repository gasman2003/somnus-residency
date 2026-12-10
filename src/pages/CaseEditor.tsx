import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Timer,
  AlertTriangle,
  Sparkles,
  Clock,
} from 'lucide-react';
import { db } from '../db/database';
import {
  newCase,
  emptyAcgmeFlags,
  type AnesthesiaCase,
  type ProcedurePerformed,
  type AcgmeFlags,
} from '../db/schema';
import { Card, Field, Toggle, Badge, SectionHeader } from '../components/ui';
import { uid, nowISO, todayISO, cn, findIdentifierWarnings, calcWorkingDaysInclusive } from '../lib/utils';
import { startTimer, useActiveTimer } from '../lib/timer';

const SPECIALTIES = [
  'General',
  'Orthopedics',
  'Obstetric',
  'Gynecology',
  'Urology',
  'ENT',
  'Ophthalmology',
  'Plastics',
  'Neurosurgery',
  'Cardiac',
  'Thoracic',
  'Vascular',
  'Pediatric',
  'Trauma',
  'GI / Endoscopy',
  'Dental / OMFS',
  'IR / NORA',
  'Pain',
  'Other',
];

const PROCEDURE_TYPES: ProcedurePerformed['type'][] = [
  'Arterial Line',
  'CVC - IJ',
  'CVC - Subclavian',
  'CVC - Femoral',
  'Swan-Ganz',
  'Spinal',
  'Epidural - Labor',
  'Epidural - Thoracic',
  'CSE',
  'PNB - Single',
  'PNB - Catheter',
  'TEE - Basic',
  'TEE - Comprehensive',
  'POCUS - Gastric/Cardiac/Lung',
  'Other',
];

const COMPLICATION_OPTIONS = [
  'None',
  'Difficult intubation',
  'Laryngospasm',
  'Bronchospasm',
  'Aspiration',
  'Hypotension (significant)',
  'Arrhythmia',
  'Anaphylaxis',
  'Dental injury',
  'PONV',
  'Post-dural puncture headache',
  'Failed regional / conversion to GA',
  'High spinal',
  'Local anesthetic systemic toxicity',
  'Unplanned ICU admission',
  'Intraop awareness concern',
  'Other',
];

interface CaseTemplate {
  name: string;
  description: string;
  patch: Partial<AnesthesiaCase>;
}

const TEMPLATES: CaseTemplate[] = [
  {
    name: 'Lap Chole (GA/ETT)',
    description: 'General, GA, DL ETT',
    patch: {
      surgicalSpecialty: 'General',
      procedureName: 'Laparoscopic cholecystectomy',
      primaryTechnique: 'GA',
      airway: { device: 'DL ETT', grade: 'Cormack-Lehane 1', difficultAirwayFlag: false },
      asaStatus: 2,
      urgency: 'Elective',
    },
  },
  {
    name: 'Labor Epidural',
    description: 'OB, epidural, pain eval',
    patch: {
      surgicalSpecialty: 'Obstetric',
      procedureName: 'Labor analgesia',
      primaryTechnique: 'Epidural',
      airway: { device: 'None', grade: '', difficultAirwayFlag: false },
      asaStatus: 2,
      urgency: 'Urgent',
      acgmeFlags: { ...emptyAcgmeFlags(), newPainEvaluation: true },
      procedures: [
        { id: uid(), type: 'Epidural - Labor', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true },
      ],
    },
  },
  {
    name: 'C-Section (Spinal)',
    description: 'OB, spinal, C-section flags',
    patch: {
      surgicalSpecialty: 'Obstetric',
      procedureName: 'Cesarean section',
      primaryTechnique: 'Spinal',
      airway: { device: 'None', grade: '', difficultAirwayFlag: false },
      asaStatus: 2,
      urgency: 'Urgent',
      acgmeFlags: { ...emptyAcgmeFlags(), cesareanSection: true },
      procedures: [
        { id: uid(), type: 'Spinal', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true },
      ],
    },
  },
  {
    name: 'CABG on Pump',
    description: 'Cardiac, CPB, A-line/CVC/TEE',
    patch: {
      surgicalSpecialty: 'Cardiac',
      procedureName: 'CABG on cardiopulmonary bypass',
      primaryTechnique: 'GA',
      airway: { device: 'DL ETT', grade: 'Cormack-Lehane 1', difficultAirwayFlag: false },
      asaStatus: 4,
      urgency: 'Elective',
      acgmeFlags: { ...emptyAcgmeFlags(), cardiacTotal: true, cardiacWithCPB: true, majorVessel: false },
      procedures: [
        { id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true },
        { id: uid(), type: 'CVC - IJ', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true },
        { id: uid(), type: 'TEE - Basic', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true },
      ],
    },
  },
  {
    name: 'Ortho Block + GA',
    description: 'PNB + GA, regional procedure',
    patch: {
      surgicalSpecialty: 'Orthopedics',
      procedureName: 'Orthopedic procedure with peripheral nerve block',
      primaryTechnique: 'Combined',
      secondaryTechniques: ['PNB', 'GA'],
      airway: { device: 'LMA / SGA', grade: '', difficultAirwayFlag: false },
      asaStatus: 2,
      urgency: 'Elective',
      procedures: [
        { id: uid(), type: 'PNB - Single', blockName: '', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true },
      ],
    },
  },
];

export function CaseEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isNew = !id;
  const existing = useLiveQuery(() => (id ? db.cases.get(id) : undefined), [id]);
  const settings = useLiveQuery(() => db.settings.get('settings'));
  const rotations = useLiveQuery(() => db.rotations.toArray(), [], []);
  const activeTimer = useActiveTimer();

  const [draft, setDraft] = useState<AnesthesiaCase>(() => newCase());
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(isNew);

  // Initialize draft (new or existing)
  useEffect(() => {
    if (initialized) return;
    if (isNew) {
      const base = newCase();
      // Apply defaults from settings
      if (settings?.defaultHospitalSite) base.hospitalSite = settings.defaultHospitalSite;
      if (settings?.defaultSupervisingAttending) base.supervisingAttending = settings.defaultSupervisingAttending;
      if (settings?.privacyMonthOnly) base.date = todayISO().slice(0, 7);

      // Apply timer handoff if present
      const state = location.state as any;
      if (state?.fromTimer) {
        const elapsedMinutes = Math.round((state.elapsedMs || 0) / 60000);
        base.timestamps.totalMinutes = elapsedMinutes;
        if (state.milestones?.inductionTime) base.timestamps.inductionTime = state.milestones.inductionTime;
        if (state.milestones?.surgeryStart) base.timestamps.surgeryStart = state.milestones.surgeryStart;
        if (state.milestones?.surgeryEnd) base.timestamps.surgeryEnd = state.milestones.surgeryEnd;
        // Set anesthesia end to now
        const now = new Date();
        base.timestamps.anesthesiaEnd = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
        // Estimate start from elapsed
        const start = new Date(now.getTime() - (state.elapsedMs || 0));
        base.timestamps.anesthesiaStart = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      }
      setDraft(base);
      setInitialized(true);
    } else if (existing) {
      setDraft(structuredClone(existing));
      setInitialized(true);
      setShowTemplates(false);
    }
  }, [isNew, existing, initialized, settings, location.state]);

  // When settings load after initial render (new case), apply defaults once
  useEffect(() => {
    if (!isNew || !settings || !initialized) return;
    setDraft((d) => {
      if (d.hospitalSite || d.supervisingAttending) return d;
      return {
        ...d,
        hospitalSite: settings.defaultHospitalSite || d.hospitalSite,
        supervisingAttending: settings.defaultSupervisingAttending || d.supervisingAttending,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.defaultHospitalSite, settings?.defaultSupervisingAttending]);

  // Auto-suggest rotation based on case date (new cases only, when not already linked)
  useEffect(() => {
    if (!isNew || !initialized || draft.rotationId) return;
    const suggested = rotations.find((r) => r.startDate <= draft.date && draft.date <= r.endDate);
    if (suggested) setDraft((d) => (d.rotationId ? d : { ...d, rotationId: suggested.id }));
  }, [isNew, initialized, draft.date, draft.rotationId, rotations]);

  const update = <K extends keyof AnesthesiaCase>(key: K, value: AnesthesiaCase[K]) => {
    setDraft((d) => ({ ...d, [key]: value, updatedAt: nowISO() }));
  };

  const updateNested = (path: 'airway' | 'timestamps' | 'acgmeFlags', patch: any) => {
    setDraft((d) => ({ ...d, [path]: { ...(d as any)[path], ...patch }, updatedAt: nowISO() }));
  };

  const warnings = useMemo(() => findIdentifierWarnings(draft.clinicalPearls), [draft.clinicalPearls]);

  const applyTemplate = (t: CaseTemplate) => {
    setDraft((d) => {
      const next = structuredClone(d);
      // Merge patch
      for (const [k, v] of Object.entries(t.patch)) {
        if (k === 'acgmeFlags') {
          next.acgmeFlags = { ...emptyAcgmeFlags(), ...(v as Partial<AcgmeFlags>) };
        } else if (k === 'airway') {
          next.airway = { ...next.airway, ...(v as any) };
        } else if (k === 'procedures') {
          // Give fresh IDs
          next.procedures = (v as ProcedurePerformed[]).map((p) => ({ ...p, id: uid() }));
        } else if (k === 'secondaryTechniques') {
          next.secondaryTechniques = [...(v as string[])];
        } else {
          (next as any)[k] = v;
        }
      }
      // Smart rollups
      if (next.acgmeFlags.cesareanSection) {
        // ensure OB context is reasonable
        if (next.surgicalSpecialty === 'General') next.surgicalSpecialty = 'Obstetric';
      }
      if (next.acgmeFlags.cardiacWithCPB) {
        next.acgmeFlags.cardiacTotal = true;
      }
      if (next.acgmeFlags.pediatricUnder3m) {
        next.acgmeFlags.pediatricUnder3y = true;
        next.acgmeFlags.pediatricTotal = true;
      } else if (next.acgmeFlags.pediatricUnder3y) {
        next.acgmeFlags.pediatricTotal = true;
      }
      if (next.acgmeFlags.intracerebralOpenCranium) {
        next.acgmeFlags.intracerebralTotal = true;
      }
      next.updatedAt = nowISO();
      return next;
    });
    setShowTemplates(false);
  };

  const addProcedure = () => {
    const p: ProcedurePerformed = {
      id: uid(),
      type: 'Arterial Line',
      ultrasoundGuided: false,
      supervisionRole: 'Performed',
      successful: true,
    };
    update('procedures', [...draft.procedures, p]);
  };

  const updateProcedure = (procId: string, patch: Partial<ProcedurePerformed>) => {
    update(
      'procedures',
      draft.procedures.map((p) => (p.id === procId ? { ...p, ...patch } : p))
    );
  };

  const removeProcedure = (procId: string) => {
    update('procedures', draft.procedures.filter((p) => p.id !== procId));
  };

  const toggleComplication = (comp: string) => {
    if (comp === 'None') {
      update('complications', []);
      return;
    }
    const has = draft.complications.includes(comp);
    const next = has ? draft.complications.filter((c) => c !== comp) : [...draft.complications.filter((c) => c !== 'None'), comp];
    update('complications', next);
  };

  const autoCalcDuration = () => {
    const { anesthesiaStart, anesthesiaEnd } = draft.timestamps;
    if (!anesthesiaStart || !anesthesiaEnd) return;
    const [sh, sm] = anesthesiaStart.split(':').map(Number);
    const [eh, em] = anesthesiaEnd.split(':').map(Number);
    if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return;
    let startMin = sh * 60 + sm;
    let endMin = eh * 60 + em;
    // Handle midnight crossover
    if (endMin < startMin) endMin += 24 * 60;
    const total = endMin - startMin;
    updateNested('timestamps', { totalMinutes: total });
  };

  const handleSave = async () => {
    setError(null);
    if (!draft.procedureName.trim()) {
      setError('Procedure name is required (use a de-identified description, e.g. "Laparoscopic cholecystectomy").');
      return;
    }
    // De-id safety check: block save if obvious identifier label in notes
    const hardWarnings = findIdentifierWarnings(draft.clinicalPearls);
    const hasHard = hardWarnings.some((w) => w.includes('MRN') || w.includes('SSN') || w.includes('identifier label'));
    if (hasHard) {
      const ok = window.confirm(
        'Possible patient identifier detected in Clinical Pearls / Notes.\n\n' +
          hardWarnings.join('\n') +
          '\n\nRemove identifiers before saving. Save anyway?'
      );
      if (!ok) return;
    }

    // Smart auto-rollup on save: keep flags consistent
    const flags = { ...draft.acgmeFlags };
    if (flags.cardiacWithCPB) flags.cardiacTotal = true;
    if (flags.pediatricUnder3m) { flags.pediatricUnder3y = true; flags.pediatricTotal = true; }
    if (flags.pediatricUnder3y) { flags.pediatricTotal = true; }
    if (flags.intracerebralOpenCranium) flags.intracerebralTotal = true;

    // Auto-tag after-hours from start time if provided
    let isAfterHours = draft.timestamps.isAfterHours;
    if (draft.timestamps.anesthesiaStart) {
      const hour = parseInt(draft.timestamps.anesthesiaStart.split(':')[0], 10);
      if (!Number.isNaN(hour) && (hour < 7 || hour >= 17)) {
        // don't override explicit true, but suggestive
        // leave as-is; user controls the toggle
      }
    }

    setSaving(true);
    try {
      const record: AnesthesiaCase = {
        ...draft,
        acgmeFlags: flags,
        timestamps: { ...draft.timestamps, isAfterHours },
        hospitalSite: draft.hospitalSite.trim(),
        procedureName: draft.procedureName.trim(),
        supervisingAttending: draft.supervisingAttending.trim(),
        clinicalPearls: draft.clinicalPearls.trim(),
        updatedAt: nowISO(),
        createdAt: draft.createdAt || nowISO(),
      };
      await db.cases.put(record);
      navigate('/cases');
    } catch (e: any) {
      setError(e?.message || 'Failed to save case.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartTimerForThis = async () => {
    // Save draft first if it has content, then start timer
    await startTimer(draft.id);
  };

  if (!isNew && !existing && !initialized) {
    // loading existing
    return (
      <div className="py-16 text-center text-[#7E8CA2]">Loading case...</div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={() => navigate(-1)} className="btn-ghost !p-2 mt-1">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-clinical-cyan font-medium mb-1">{isNew ? 'New entry' : 'Edit case'}</p>
          <h1 className="page-title">{isNew ? 'Log a Case' : 'Case Details'}</h1>
          <p className="text-sm text-[#7E8CA2] mt-1.5">
            De-identified only. No patient name, MRN, DOB, or admission date.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {isNew && !activeTimer && (
            <button onClick={handleStartTimerForThis} className="btn-secondary hidden sm:inline-flex">
              <Timer size={16} className="text-clinical-cyan" />
              Start Timer
            </button>
          )}
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Case'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-clinical-rose/10 border border-clinical-rose/25 text-sm text-clinical-rose flex gap-2">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Templates */}
      {isNew && (
        <Card>
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="w-full flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-clinical-amber" />
              <span className="text-sm font-semibold text-[#EAF0F7]">Quick templates</span>
              <span className="text-xs text-[#6F7F96]">— tap to pre-fill a common case</span>
            </div>
            <span className="text-xs text-clinical-cyan">{showTemplates ? 'Hide' : 'Show'}</span>
          </button>
          {showTemplates && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="text-left p-3 rounded-xl bg-obsidian-900 border border-[#26324A] hover:border-clinical-cyan/35 hover:bg-obsidian-700/60 transition-all"
                >
                  <div className="text-sm font-medium text-[#E8EDF4]">{t.name}</div>
                  <div className="text-[11px] text-[#7E8CA2] mt-0.5">{t.description}</div>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Core case info */}
      <Card>
        <SectionHeader title="Case details" subtitle="Core identifiers for the log — no patient identifiers." />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Field label="Case date" htmlFor="date" hint={settings?.privacyMonthOnly ? 'Month-only privacy mode is on.' : 'Case date only (not DOB).'}>
            <input
              id="date"
              type={settings?.privacyMonthOnly ? 'month' : 'date'}
              className="input"
              value={draft.date}
              onChange={(e) => update('date', e.target.value)}
            />
          </Field>
          <Field label="Hospital / Site">
            <input
              className="input"
              placeholder="e.g. Main OR, ASC, L&D"
              value={draft.hospitalSite}
              onChange={(e) => update('hospitalSite', e.target.value)}
            />
          </Field>
          <Field label="Urgency">
            <select className="input" value={draft.urgency} onChange={(e) => update('urgency', e.target.value as any)}>
              <option value="Elective">Elective</option>
              <option value="Urgent">Urgent</option>
              <option value="Emergent">Emergent</option>
            </select>
          </Field>
          <Field label="ASA status">
            <div className="flex gap-2">
              <select className="input" value={draft.asaStatus} onChange={(e) => update('asaStatus', Number(e.target.value) as any)}>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>ASA {n}</option>)}
              </select>
              <label className={cn(
                'flex items-center gap-2 px-3 rounded-xl border cursor-pointer text-sm font-semibold shrink-0',
                draft.isEmergencyE ? 'bg-clinical-rose/10 border-clinical-rose/30 text-clinical-rose' : 'bg-obsidian-900 border-[#2A3650] text-[#7E8CA2]'
              )}>
                <input type="checkbox" className="sr-only" checked={draft.isEmergencyE} onChange={(e) => update('isEmergencyE', e.target.checked)} />
                E
              </label>
            </div>
          </Field>

          <Field label="Surgical specialty">
            <select className="input" value={draft.surgicalSpecialty} onChange={(e) => update('surgicalSpecialty', e.target.value)}>
              {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Procedure (de-identified)" className="sm:col-span-2 xl:col-span-2">
            <input
              className="input"
              placeholder="e.g. Laparoscopic appendectomy"
              value={draft.procedureName}
              onChange={(e) => update('procedureName', e.target.value)}
            />
          </Field>
          <Field label="Supervising attending">
            <input
              className="input"
              placeholder="Name or initials"
              value={draft.supervisingAttending}
              onChange={(e) => update('supervisingAttending', e.target.value)}
            />
          </Field>
          <Field label="Rotation block (optional)" hint="Link case to a rotation for per-rotation analytics.">
            <select
              className="input"
              value={draft.rotationId || ''}
              onChange={(e) => update('rotationId', e.target.value || undefined)}
            >
              <option value="">— No rotation linked —</option>
              {[...rotations]
                .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.pgyLevel} · {r.serviceName} ({r.startDate} → {r.endDate})
                  </option>
                ))}
            </select>
          </Field>
        </div>
        {(() => {
          const suggested = rotations.find((r) => r.startDate <= draft.date && draft.date <= r.endDate);
          if (!suggested || draft.rotationId === suggested.id) return null;
          return (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#8A96A8]">Suggested rotation for this date:</span>
              <button
                type="button"
                onClick={() => update('rotationId', suggested.id)}
                className="px-2.5 py-1 rounded-lg bg-clinical-cyan/10 text-clinical-cyan border border-clinical-cyan/25 hover:bg-clinical-cyan/15"
              >
                {suggested.pgyLevel} · {suggested.serviceName}
              </button>
            </div>
          );
        })()}
      </Card>

      {/* Patient (de-identified) */}
      <Card>
        <SectionHeader title="Patient (de-identified)" subtitle="Age bracket and category only. No name, MRN, or DOB." />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Field label="Age category">
            <select className="input" value={draft.ageCategory} onChange={(e) => update('ageCategory', e.target.value as any)}>
              <option value="<3m">&lt; 3 months</option>
              <option value="3m-<3y">3 months – &lt; 3 years</option>
              <option value="3-<12y">3 – &lt; 12 years</option>
              <option value="12-64y">12 – 64 years</option>
              <option value=">=65y">≥ 65 years</option>
            </select>
          </Field>
          <Field label="Age (years, optional)" hint="Use decimals for infants (e.g. 0.16 = ~2 months).">
            <input
              type="number"
              min="0"
              step="0.1"
              className="input"
              placeholder="e.g. 45"
              value={draft.ageNumeric ?? ''}
              onChange={(e) => update('ageNumeric', e.target.value === '' ? undefined : Number(e.target.value))}
            />
          </Field>
          <Field label="Sex (optional)">
            <select className="input" value={draft.sex || ''} onChange={(e) => update('sex', e.target.value as any)}>
              <option value="">Not specified</option>
              <option value="F">Female</option>
              <option value="M">Male</option>
              <option value="Other">Other</option>
            </select>
          </Field>
          <Field label="BMI category (optional)">
            <select className="input" value={draft.bmiCategory || ''} onChange={(e) => update('bmiCategory', e.target.value as any)}>
              <option value="">Not specified</option>
              <option value="Underweight">Underweight</option>
              <option value="Normal">Normal</option>
              <option value="Overweight">Overweight</option>
              <option value="Obese I-II">Obese I-II</option>
              <option value="Obese III (>=40)">Obese III (≥40)</option>
            </select>
          </Field>
        </div>
      </Card>

      {/* Technique & Airway */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <SectionHeader title="Anesthetic technique" />
          <div className="space-y-4">
            <Field label="Primary technique">
              <select className="input" value={draft.primaryTechnique} onChange={(e) => update('primaryTechnique', e.target.value as any)}>
                <option value="GA">GA — General Anesthesia</option>
                <option value="MAC">MAC — Monitored Anesthesia Care</option>
                <option value="Spinal">Spinal</option>
                <option value="Epidural">Epidural</option>
                <option value="CSE">CSE — Combined Spinal-Epidural</option>
                <option value="PNB">PNB — Peripheral Nerve Block</option>
                <option value="Combined">Combined</option>
              </select>
            </Field>
            <Field label="Secondary techniques (comma-separated)" hint="e.g. PNB, Arterial line, TEE">
              <input
                className="input"
                placeholder="PNB, MAC sedation"
                value={draft.secondaryTechniques.join(', ')}
                onChange={(e) => update('secondaryTechniques', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Airway" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Airway device">
              <select className="input" value={draft.airway.device} onChange={(e) => updateNested('airway', { device: e.target.value })}>
                <option value="DL ETT">DL ETT</option>
                <option value="VL ETT">VL ETT</option>
                <option value="LMA / SGA">LMA / SGA</option>
                <option value="Mask">Mask</option>
                <option value="Fiberoptic Awake">Fiberoptic Awake</option>
                <option value="Fiberoptic Asleep">Fiberoptic Asleep</option>
                <option value="DLT / Bronchial Blocker">DLT / Bronchial Blocker</option>
                <option value="Tracheostomy">Tracheostomy</option>
                <option value="Surgical Airway">Surgical Airway</option>
                <option value="None">None</option>
              </select>
            </Field>
            <Field label="Cormack-Lehane grade">
              <select className="input" value={draft.airway.grade || ''} onChange={(e) => updateNested('airway', { grade: e.target.value })}>
                <option value="">Not recorded</option>
                <option value="Cormack-Lehane 1">Grade 1</option>
                <option value="2a">Grade 2a</option>
                <option value="2b">Grade 2b</option>
                <option value="3">Grade 3</option>
                <option value="4">Grade 4</option>
              </select>
            </Field>
            <div className="sm:col-span-2 pt-1">
              <Toggle
                checked={draft.airway.difficultAirwayFlag}
                onChange={(v) => updateNested('airway', { difficultAirwayFlag: v })}
                label="Difficult airway"
                description="Flag for difficult mask, intubation, or advanced airway management."
              />
            </div>
          </div>
        </Card>
      </div>

      {/* ACGME flags */}
      <Card>
        <SectionHeader
          title="ACGME / Case category flags"
          subtitle="Select all that apply. Flags roll up into dashboard minimums automatically."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {([
            ['pediatricTotal', 'Pediatric (total, <18y)'],
            ['pediatricUnder3y', 'Pediatric < 3 years'],
            ['pediatricUnder3m', 'Pediatric < 3 months'],
            ['vaginalDelivery', 'Vaginal delivery'],
            ['cesareanSection', 'Cesarean section'],
            ['cardiacTotal', 'Cardiac (total)'],
            ['cardiacWithCPB', 'Cardiac with CPB'],
            ['majorVessel', 'Major vascular (no AV fistula/dialysis access)'],
            ['nonCardiacIntrathoracic', 'Non-cardiac intrathoracic'],
            ['intracerebralTotal', 'Intracerebral (total)'],
            ['intracerebralOpenCranium', 'Intracerebral — open cranium'],
            ['complexLifeThreatening', 'Complex / life-threatening / major organ transplant'],
            ['newPainEvaluation', 'New pain evaluation (acute/chronic)'],
            ['trauma', 'Trauma'],
            ['ambulatory', 'Ambulatory / outpatient'],
          ] as [keyof AcgmeFlags, string][]).map(([key, label]) => (
            <label
              key={key}
              className={cn(
                'flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                draft.acgmeFlags[key]
                  ? 'bg-clinical-cyan/6 border-clinical-cyan/25'
                  : 'bg-obsidian-900/40 border-[#22304A] hover:border-[#344766]'
              )}
            >
              <input
                type="checkbox"
                className="mt-0.5 accent-[#2DD4D4]"
                checked={!!draft.acgmeFlags[key]}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const next = { ...draft.acgmeFlags, [key]: checked };
                  // Smart rollups
                  if (key === 'cardiacWithCPB' && checked) next.cardiacTotal = true;
                  if (key === 'pediatricUnder3m' && checked) { next.pediatricUnder3y = true; next.pediatricTotal = true; }
                  if (key === 'pediatricUnder3y' && checked) next.pediatricTotal = true;
                  if (key === 'intracerebralOpenCranium' && checked) next.intracerebralTotal = true;
                  update('acgmeFlags', next);
                }}
              />
              <span className="text-sm text-[#D7DFEA] leading-snug">{label}</span>
            </label>
          ))}
        </div>
      </Card>

      {/* Procedures */}
      <Card>
        <SectionHeader
          title="Procedures performed"
          subtitle="Line placements, neuraxial, blocks, TEE, POCUS. These roll into procedure totals."
          action={
            <button type="button" onClick={addProcedure} className="btn-secondary btn-sm">
              <Plus size={14} /> Add procedure
            </button>
          }
        />
        {draft.procedures.length === 0 ? (
          <div className="text-sm text-[#6F7F96] py-6 text-center border border-dashed border-[#2A3650] rounded-xl">
            No procedures added. Add arterial lines, CVCs, neuraxial, blocks, TEE, or POCUS.
          </div>
        ) : (
          <div className="space-y-3">
            {draft.procedures.map((p, idx) => (
              <div key={p.id} className="p-3 sm:p-4 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold text-[#8A96A8] uppercase tracking-wider">Procedure {idx + 1}</span>
                  <button type="button" onClick={() => removeProcedure(p.id)} className="btn-ghost !p-1.5 text-[#7E8CA2] hover:text-clinical-rose">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
                  <Field label="Type" className="xl:col-span-1">
                    <select className="input" value={p.type} onChange={(e) => updateProcedure(p.id, { type: e.target.value as any })}>
                      {PROCEDURE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </Field>
                  <Field label="Block / detail" hint="For PNB, e.g. Interscalene, ESP, Adductor canal">
                    <input
                      className="input"
                      placeholder="e.g. Interscalene"
                      value={p.blockName || ''}
                      onChange={(e) => updateProcedure(p.id, { blockName: e.target.value })}
                    />
                  </Field>
                  <Field label="Role">
                    <select className="input" value={p.supervisionRole} onChange={(e) => updateProcedure(p.id, { supervisionRole: e.target.value as any })}>
                      <option value="Performed">Performed</option>
                      <option value="Supervised Junior">Supervised Junior</option>
                      <option value="Assisted">Assisted</option>
                    </select>
                  </Field>
                  <label className="flex items-center gap-2 text-sm text-[#D7DFEA] self-end pb-2.5">
                    <input type="checkbox" className="accent-[#2DD4D4]" checked={p.ultrasoundGuided} onChange={(e) => updateProcedure(p.id, { ultrasoundGuided: e.target.checked })} />
                    Ultrasound-guided
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[#D7DFEA] self-end pb-2.5">
                    <input type="checkbox" className="accent-[#34D9A3]" checked={p.successful} onChange={(e) => updateProcedure(p.id, { successful: e.target.checked })} />
                    Successful
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Timing */}
      <Card>
        <SectionHeader
          title="Timing & duration"
          subtitle="Enter start/end to auto-calculate duration, or enter total minutes directly."
          action={
            <button type="button" onClick={autoCalcDuration} className="btn-secondary btn-sm">
              <Clock size={14} /> Auto-calc
            </button>
          }
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
          <Field label="Anesthesia start">
            <input type="time" className="input" value={draft.timestamps.anesthesiaStart || ''} onChange={(e) => updateNested('timestamps', { anesthesiaStart: e.target.value })} />
          </Field>
          <Field label="Induction">
            <input type="time" className="input" value={draft.timestamps.inductionTime || ''} onChange={(e) => updateNested('timestamps', { inductionTime: e.target.value })} />
          </Field>
          <Field label="Surgery start">
            <input type="time" className="input" value={draft.timestamps.surgeryStart || ''} onChange={(e) => updateNested('timestamps', { surgeryStart: e.target.value })} />
          </Field>
          <Field label="Surgery end">
            <input type="time" className="input" value={draft.timestamps.surgeryEnd || ''} onChange={(e) => updateNested('timestamps', { surgeryEnd: e.target.value })} />
          </Field>
          <Field label="Anesthesia end">
            <input type="time" className="input" value={draft.timestamps.anesthesiaEnd || ''} onChange={(e) => updateNested('timestamps', { anesthesiaEnd: e.target.value })} />
          </Field>
          <Field label="Total minutes" hint="Auto-calculated or manual.">
            <input
              type="number"
              min="0"
              className="input font-mono"
              value={draft.timestamps.totalMinutes || ''}
              onChange={(e) => updateNested('timestamps', { totalMinutes: e.target.value === '' ? 0 : Number(e.target.value) })}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Toggle
            checked={draft.timestamps.isAfterHours}
            onChange={(v) => updateNested('timestamps', { isAfterHours: v })}
            label="After-hours / night / weekend"
            description="Counts toward after-hours utilization analytics."
          />
        </div>
      </Card>

      {/* Outcomes & notes */}
      <Card>
        <SectionHeader title="Outcomes & learning" subtitle="Complications and de-identified reflections." />
        <div className="space-y-4">
          <Field label="Complications / events">
            <div className="flex flex-wrap gap-2">
              {COMPLICATION_OPTIONS.map((c) => {
                const active = c === 'None' ? draft.complications.length === 0 : draft.complications.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleComplication(c)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      active
                        ? c === 'None'
                          ? 'bg-clinical-teal/10 text-clinical-teal border-clinical-teal/25'
                          : 'bg-clinical-amber/10 text-clinical-amber border-clinical-amber/25'
                        : 'bg-obsidian-900 text-[#8A96A8] border-[#2A3650] hover:text-[#D6DEE9]'
                    )}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Clinical pearls / reflection (de-identified)" hint="Do not include names, MRN, DOB, or any patient identifier.">
            <textarea
              className="input min-h-[120px] resize-y"
              placeholder="e.g. Consider videolaryngoscope first-pass for predicted difficult airway; RSI with ketamine/roc worked well; remember to check cuff leak..."
              value={draft.clinicalPearls}
              onChange={(e) => update('clinicalPearls', e.target.value)}
            />
          </Field>
          {warnings.length > 0 && (
            <div className="p-3 rounded-xl bg-clinical-amber/10 border border-clinical-amber/25 text-xs text-[#E7D49A] space-y-1">
              <div className="flex items-center gap-2 font-semibold text-clinical-amber">
                <AlertTriangle size={14} />
                De-identification warning
              </div>
              {warnings.map((w, i) => <p key={i}>{w}</p>)}
            </div>
          )}

          <Field label="Tags (comma-separated)">
            <input
              className="input"
              placeholder="e.g. difficult airway, TIVA, POCUS"
              value={draft.tags.join(', ')}
              onChange={(e) => update('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
            />
          </Field>
        </div>
      </Card>

      {/* Footer actions */}
      <div className="flex items-center justify-between gap-3 pt-1 pb-4">
        <button type="button" onClick={() => navigate(-1)} className="btn-ghost">Cancel</button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleSave} disabled={saving} className="btn-primary">
            <Save size={16} />
            {saving ? 'Saving...' : isNew ? 'Save Case' : 'Update Case'}
          </button>
        </div>
      </div>
    </div>
  );
}
