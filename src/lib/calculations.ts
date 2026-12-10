import type { AnesthesiaCase, LeaveRecord, ProcedurePerformed, AcgmeTargetConfig } from '../db/schema';
import { monthKey } from './utils';

export interface AcgmeTarget {
  key: string;
  label: string;
  shortLabel: string;
  target: number;
  count: number;
  description?: string;
}

// Representative default minimums. Users should verify against their program's
// current ACGME/ABA requirements and can edit these in Settings.
export const DEFAULT_ACGME_TARGETS: AcgmeTargetConfig[] = [
  { key: 'total', label: 'Total Anesthetic Cases', shortLabel: 'Total', target: 600, description: 'All anesthetic cases logged' },
  { key: 'pedsTotal', label: 'Pediatric (<18y) Total', shortLabel: 'Peds Total', target: 100 },
  { key: 'pedsUnder3', label: 'Pediatric < 3 years', shortLabel: 'Peds <3y', target: 20 },
  { key: 'pedsUnder3m', label: 'Pediatric < 3 months', shortLabel: 'Peds <3m', target: 5 },
  { key: 'vaginal', label: 'Vaginal Delivery', shortLabel: 'Vaginal', target: 40 },
  { key: 'csection', label: 'Cesarean Section', shortLabel: 'C-Section', target: 20 },
  { key: 'cardiacTotal', label: 'Cardiac Total', shortLabel: 'Cardiac', target: 20 },
  { key: 'cardiacCpb', label: 'Cardiac with CPB', shortLabel: 'Cardiac CPB', target: 10 },
  { key: 'majorVessel', label: 'Major Vascular', shortLabel: 'Major Vessel', target: 20, description: 'Excludes AV fistula/dialysis access' },
  { key: 'intrathoracic', label: 'Non-Cardiac Intrathoracic', shortLabel: 'Intrathoracic', target: 20 },
  { key: 'intracerebral', label: 'Intracerebral (Total)', shortLabel: 'Intracerebral', target: 20 },
  { key: 'openCranium', label: 'Intracerebral Open Cranium', shortLabel: 'Open Cranium', target: 10 },
  { key: 'painEval', label: 'New Pain Evaluation', shortLabel: 'Pain Eval', target: 20 },
  { key: 'arterialLine', label: 'Arterial Line Placement', shortLabel: 'A-Line', target: 25 },
  { key: 'cvc', label: 'Central Venous Access', shortLabel: 'CVC', target: 20 },
  { key: 'epidural', label: 'Epidural / CSE', shortLabel: 'Epidural', target: 40 },
];

export function mergeAcgmeTargetConfig(config?: AcgmeTargetConfig[]): AcgmeTargetConfig[] {
  if (!config || config.length === 0) return DEFAULT_ACGME_TARGETS;
  const byKey = new Map(config.map((c) => [c.key, c]));
  // Preserve default order/keys; allow target/label overrides; include any custom extras at end.
  const merged = DEFAULT_ACGME_TARGETS.map((d) => {
    const o = byKey.get(d.key);
    return o ? { ...d, ...o, key: d.key } : d;
  });
  for (const c of config) {
    if (!DEFAULT_ACGME_TARGETS.find((d) => d.key === c.key)) merged.push(c);
  }
  return merged;
}

export function computeAcgmeTargets(cases: AnesthesiaCase[], config?: AcgmeTargetConfig[]): AcgmeTarget[] {
  const targets = mergeAcgmeTargetConfig(config);
  const count = (pred: (c: AnesthesiaCase) => boolean) => cases.filter(pred).length;
  // For procedures, count actual procedure entries (not just cases)
  const procCount = (pred: (p: ProcedurePerformed, c: AnesthesiaCase) => boolean) =>
    cases.reduce((acc, c) => acc + c.procedures.filter((p) => pred(p, c)).length, 0);

  const countForKey = (key: string): number => {
    switch (key) {
      case 'total': return cases.length;
      case 'pedsTotal': return count((c) => c.acgmeFlags.pediatricTotal);
      case 'pedsUnder3': return count((c) => c.acgmeFlags.pediatricUnder3y);
      case 'pedsUnder3m': return count((c) => c.acgmeFlags.pediatricUnder3m);
      case 'vaginal': return count((c) => c.acgmeFlags.vaginalDelivery);
      case 'csection': return count((c) => c.acgmeFlags.cesareanSection);
      case 'cardiacTotal': return count((c) => c.acgmeFlags.cardiacTotal);
      case 'cardiacCpb': return count((c) => c.acgmeFlags.cardiacWithCPB);
      case 'majorVessel': return count((c) => c.acgmeFlags.majorVessel);
      case 'intrathoracic': return count((c) => c.acgmeFlags.nonCardiacIntrathoracic);
      case 'intracerebral': return count((c) => c.acgmeFlags.intracerebralTotal);
      case 'openCranium': return count((c) => c.acgmeFlags.intracerebralOpenCranium);
      case 'painEval': return count((c) => c.acgmeFlags.newPainEvaluation);
      case 'arterialLine': return procCount((p) => p.type === 'Arterial Line' && p.successful);
      case 'cvc': return procCount((p) => (p.type === 'CVC - IJ' || p.type === 'CVC - Subclavian' || p.type === 'CVC - Femoral') && p.successful);
      case 'epidural': return procCount((p) => (p.type === 'Epidural - Labor' || p.type === 'Epidural - Thoracic' || p.type === 'CSE') && p.successful);
      default: return 0;
    }
  };

  return targets.map((t) => ({
    key: t.key,
    label: t.label,
    shortLabel: t.shortLabel,
    target: t.target,
    count: countForKey(t.key),
    description: t.description,
  }));
}

export function computeProcedureCounts(cases: AnesthesiaCase[]) {
  const counts = new Map<string, { total: number; success: number; usGuided: number }>();
  for (const c of cases) {
    for (const p of c.procedures) {
      const key = p.type;
      const entry = counts.get(key) || { total: 0, success: 0, usGuided: 0 };
      entry.total += 1;
      if (p.successful) entry.success += 1;
      if (p.ultrasoundGuided) entry.usGuided += 1;
      counts.set(key, entry);
    }
  }
  return counts;
}

export function computeAirwayCounts(cases: AnesthesiaCase[]) {
  const counts = new Map<string, number>();
  let difficult = 0;
  for (const c of cases) {
    const d = c.airway.device;
    if (d && d !== 'None') counts.set(d, (counts.get(d) || 0) + 1);
    if (c.airway.difficultAirwayFlag) difficult++;
  }
  return { counts, difficult };
}

export function computeMonthlyVolume(cases: AnesthesiaCase[], monthsBack = 12) {
  const now = new Date();
  const buckets: { key: string; label: string; count: number; minutes: number }[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString(undefined, { month: 'short' });
    buckets.push({ key, label, count: 0, minutes: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const c of cases) {
    const k = monthKey(c.date);
    const b = byKey.get(k);
    if (b) {
      b.count += 1;
      b.minutes += c.timestamps.totalMinutes || 0;
    }
  }
  return buckets;
}

export function computeSpecialtyMix(cases: AnesthesiaCase[]) {
  const map = new Map<string, number>();
  for (const c of cases) {
    const k = c.surgicalSpecialty || 'Other';
    map.set(k, (map.get(k) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function computeLeaveUsed(leaves: LeaveRecord[]): number {
  return leaves.reduce((sum, l) => sum + (l.workingDaysCount || 0), 0);
}

export function computeAfterHoursRatio(cases: AnesthesiaCase[]) {
  const total = cases.length;
  if (total === 0) return { afterHours: 0, daytime: 0, ratio: 0 };
  const afterHours = cases.filter((c) => c.timestamps.isAfterHours).length;
  return { afterHours, daytime: total - afterHours, ratio: afterHours / total };
}

export function computeTotalAnesthesiaMinutes(cases: AnesthesiaCase[]): number {
  return cases.reduce((sum, c) => sum + (c.timestamps.totalMinutes || 0), 0);
}
