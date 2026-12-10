import Dexie, { type Table } from 'dexie';
import type {
  AnesthesiaCase,
  CpdCourseRecord,
  AcademicActivity,
  ScholarlyProject,
  RotationBlock,
  LeaveRecord,
  MilestoneAssessment,
  BoardExamRecord,
  ActiveTimerState,
  AppSettings,
  ClinicalActivity,
} from './schema';

export interface KvRecord {
  key: string;
  value: unknown;
}

export class AetherLogDB extends Dexie {
  cases!: Table<AnesthesiaCase, string>;
  cpd!: Table<CpdCourseRecord, string>;
  academics!: Table<AcademicActivity, string>;
  scholarly!: Table<ScholarlyProject, string>;
  rotations!: Table<RotationBlock, string>;
  leaves!: Table<LeaveRecord, string>;
  milestones!: Table<MilestoneAssessment, string>;
  boardExams!: Table<BoardExamRecord, string>;
  activities!: Table<ClinicalActivity, string>;
  timer!: Table<ActiveTimerState, string>;
  settings!: Table<AppSettings, string>;
  kv!: Table<KvRecord, string>;

  constructor() {
    super('AetherLogDB');
    this.version(1).stores({
      // Indexes chosen for common queries (filters/sorts). Full objects are stored.
      cases: 'id, date, surgicalSpecialty, primaryTechnique, urgency, [date+id]',
      cpd: 'id, dateCompleted, expiryDate, category',
      academics: 'id, date, direction, type',
      scholarly: 'id, status, track, startDate',
      rotations: 'id, startDate, endDate, pgyLevel',
      leaves: 'id, startDate, endDate, type',
      milestones: 'id, date, pgyLevel',
      boardExams: 'id, date, exam, pgyLevel',
      timer: 'id',
      settings: 'id',
    });
    // v2: add kv store for file-system handles and misc local meta (no index changes to existing tables)
    this.version(2).stores({
      cases: 'id, date, surgicalSpecialty, primaryTechnique, urgency, [date+id]',
      cpd: 'id, dateCompleted, expiryDate, category',
      academics: 'id, date, direction, type',
      scholarly: 'id, status, track, startDate',
      rotations: 'id, startDate, endDate, pgyLevel',
      leaves: 'id, startDate, endDate, type',
      milestones: 'id, date, pgyLevel',
      boardExams: 'id, date, exam, pgyLevel',
      timer: 'id',
      settings: 'id',
      kv: 'key',
    });
    // v3: add clinical activities log (SICU, pain rounds, preop clinic, etc.)
    this.version(3).stores({
      cases: 'id, date, surgicalSpecialty, primaryTechnique, urgency, [date+id]',
      cpd: 'id, dateCompleted, expiryDate, category',
      academics: 'id, date, direction, type',
      scholarly: 'id, status, track, startDate',
      rotations: 'id, startDate, endDate, pgyLevel',
      leaves: 'id, startDate, endDate, type',
      milestones: 'id, date, pgyLevel',
      boardExams: 'id, date, exam, pgyLevel',
      activities: 'id, date, type, rotationId',
      timer: 'id',
      settings: 'id',
      kv: 'key',
    });
  }
}

export const db = new AetherLogDB();

export async function ensureSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('settings');
  if (existing) return existing;
  const defaults: AppSettings = {
    id: 'settings',
    privacyMonthOnly: false,
    theme: 'dark',
  };
  await db.settings.put(defaults);
  return defaults;
}

export async function getKv<T>(key: string): Promise<T | undefined> {
  const rec = await db.kv.get(key);
  return rec?.value as T | undefined;
}

export async function setKv<T>(key: string, value: T): Promise<void> {
  await db.kv.put({ key, value });
}

export async function deleteKv(key: string): Promise<void> {
  await db.kv.delete(key);
}
