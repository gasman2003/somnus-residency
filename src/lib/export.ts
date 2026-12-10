import { db } from '../db/database';
import type {
  AnesthesiaCase,
  CpdCourseRecord,
  AcademicActivity,
  ScholarlyProject,
  RotationBlock,
  LeaveRecord,
  MilestoneAssessment,
  BoardExamRecord,
  AppSettings,
  ClinicalActivity,
} from '../db/schema';
import { downloadBlob, readFileAsArrayBuffer, readFileAsText, todayISO } from './utils';

const EXPORT_VERSION = 2;
const APP_NAME = 'AetherLog';

type SerializableCpd = Omit<CpdCourseRecord, 'certificateBlob'> & {
  certificateBlobDataUrl?: string;
};

export interface ExportPayload {
  app: typeof APP_NAME;
  version: number;
  exportedAt: string;
  deidentified: true;
  data: {
    cases: AnesthesiaCase[];
    cpd: SerializableCpd[];
    academics: AcademicActivity[];
    scholarly: ScholarlyProject[];
    rotations: RotationBlock[];
    leaves: LeaveRecord[];
    milestones: MilestoneAssessment[];
    boardExams: BoardExamRecord[];
    activities?: ClinicalActivity[];
    settings: AppSettings | null;
  };
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, data] = dataUrl.split(',');
  const mimeMatch = meta.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function buildExportPayload(): Promise<ExportPayload> {
  const [cases, cpd, academics, scholarly, rotations, leaves, milestones, boardExams, activities, settings] =
    await Promise.all([
      db.cases.toArray(),
      db.cpd.toArray(),
      db.academics.toArray(),
      db.scholarly.toArray(),
      db.rotations.toArray(),
      db.leaves.toArray(),
      db.milestones.toArray(),
      db.boardExams.toArray(),
      db.activities.toArray(),
      db.settings.get('settings'),
    ]);

  const cpdSerialized: SerializableCpd[] = await Promise.all(
    cpd.map(async (rec) => {
      const { certificateBlob, ...rest } = rec;
      let certificateBlobDataUrl: string | undefined;
      if (certificateBlob instanceof Blob) {
        // Only embed reasonably sized certs (<= 5MB) to keep export manageable.
        if (certificateBlob.size <= 5 * 1024 * 1024) {
          certificateBlobDataUrl = await blobToDataUrl(certificateBlob);
        }
      }
      return { ...rest, certificateBlobDataUrl };
    })
  );

  return {
    app: APP_NAME,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    deidentified: true,
    data: {
      cases,
      cpd: cpdSerialized,
      academics,
      scholarly,
      rotations,
      leaves,
      milestones,
      boardExams,
      activities,
      settings: settings ?? null,
    },
  };
}

export async function exportPlainJSON(): Promise<void> {
  const payload = await buildExportPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `aetherlog-backup-${todayISO()}.json`);
}

// ---------- Encrypted export (AES-GCM + PBKDF2) ----------
const PBKDF2_ITERATIONS = 210000;
const SALT_LEN = 16;
const IV_LEN = 12;

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function exportEncrypted(password: string): Promise<void> {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }
  const payload = await buildExportPayload();
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const key = await deriveKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  // File format: "AETHERLOG1" (10 bytes) + salt (16) + iv (12) + ciphertext
  const magic = new TextEncoder().encode('AETHERLOG1');
  const packed = new Uint8Array(magic.length + salt.length + iv.length + ciphertext.byteLength);
  packed.set(magic, 0);
  packed.set(salt, magic.length);
  packed.set(iv, magic.length + salt.length);
  packed.set(new Uint8Array(ciphertext), magic.length + salt.length + iv.length);

  const blob = new Blob([packed], { type: 'application/octet-stream' });
  downloadBlob(blob, `aetherlog-backup-${todayISO()}.aetherlog`);
}

function isEncryptedPayload(buffer: ArrayBuffer): boolean {
  const magic = new TextDecoder().decode(new Uint8Array(buffer.slice(0, 10)));
  return magic === 'AETHERLOG1';
}

async function decryptPayload(buffer: ArrayBuffer, password: string): Promise<ExportPayload> {
  const bytes = new Uint8Array(buffer);
  const magic = new TextDecoder().decode(bytes.slice(0, 10));
  if (magic !== 'AETHERLOG1') throw new Error('Not an encrypted AetherLog file.');
  const salt = bytes.slice(10, 10 + SALT_LEN);
  const iv = bytes.slice(10 + SALT_LEN, 10 + SALT_LEN + IV_LEN);
  const ciphertext = bytes.slice(10 + SALT_LEN + IV_LEN);
  const key = await deriveKey(password, salt);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  } catch {
    throw new Error('Decryption failed. Wrong password or corrupted file.');
  }
  const json = new TextDecoder().decode(plaintext);
  return JSON.parse(json) as ExportPayload;
}

function validatePayload(payload: any): payload is ExportPayload {
  return (
    payload &&
    typeof payload === 'object' &&
    payload.app === APP_NAME &&
    payload.data &&
    Array.isArray(payload.data.cases)
  );
}

export async function importFromFile(
  file: File,
  password?: string,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ cases: number; cpd: number; academics: number; activities: number }> {
  let payload: ExportPayload;

  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    const text = await readFileAsText(file);
    payload = JSON.parse(text);
  } else {
    // Assume encrypted binary (.aetherlog / .somnus-res / anything else)
    const buffer = await readFileAsArrayBuffer(file);
    if (isEncryptedPayload(buffer)) {
      if (!password) throw new Error('This backup is encrypted. Enter the password to import it.');
      payload = await decryptPayload(buffer, password);
    } else {
      // Maybe it's JSON with an odd extension
      const text = new TextDecoder().decode(buffer);
      payload = JSON.parse(text);
    }
  }

  if (!validatePayload(payload)) {
    throw new Error('This file does not look like an AetherLog backup.');
  }

  const { data } = payload;
  const cpdRecords: CpdCourseRecord[] = (data.cpd || []).map((rec) => {
    const { certificateBlobDataUrl, ...rest } = rec as SerializableCpd;
    const out: CpdCourseRecord = { ...rest, createdAt: rest.createdAt || new Date().toISOString() } as CpdCourseRecord;
    if (certificateBlobDataUrl) {
      out.certificateBlob = dataUrlToBlob(certificateBlobDataUrl);
    }
    return out;
  });

  await db.transaction(
    'rw',
    [db.cases, db.cpd, db.academics, db.scholarly, db.rotations, db.leaves, db.milestones, db.boardExams, db.activities, db.settings],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.cases.clear(),
          db.cpd.clear(),
          db.academics.clear(),
          db.scholarly.clear(),
          db.rotations.clear(),
          db.leaves.clear(),
          db.milestones.clear(),
          db.boardExams.clear(),
          db.activities.clear(),
        ]);
      }
      if (data.cases?.length) await db.cases.bulkPut(data.cases);
      if (cpdRecords.length) await db.cpd.bulkPut(cpdRecords);
      if (data.academics?.length) await db.academics.bulkPut(data.academics);
      if (data.scholarly?.length) await db.scholarly.bulkPut(data.scholarly);
      if (data.rotations?.length) await db.rotations.bulkPut(data.rotations);
      if (data.leaves?.length) await db.leaves.bulkPut(data.leaves);
      if (data.milestones?.length) await db.milestones.bulkPut(data.milestones);
      if (data.boardExams?.length) await db.boardExams.bulkPut(data.boardExams);
      if (data.activities?.length) await db.activities.bulkPut(data.activities);
      if (data.settings) await db.settings.put({ ...data.settings, id: 'settings' });
    }
  );

  return {
    cases: data.cases?.length || 0,
    cpd: cpdRecords.length,
    academics: data.academics?.length || 0,
    activities: data.activities?.length || 0,
  };
}

// ---------- CSV export for cases ----------
function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export async function exportCasesCSV(): Promise<void> {
  const cases = await db.cases.orderBy('date').reverse().toArray();
  const headers = [
    'id',
    'date',
    'hospitalSite',
    'urgency',
    'asaStatus',
    'emergencyE',
    'ageCategory',
    'ageNumeric',
    'sex',
    'bmiCategory',
    'surgicalSpecialty',
    'procedureName',
    'primaryTechnique',
    'secondaryTechniques',
    'airwayDevice',
    'airwayGrade',
    'difficultAirway',
    'totalMinutes',
    'isAfterHours',
    'supervisingAttending',
    'procedures',
    'acgmeFlags',
    'complications',
    'clinicalPearls',
    'tags',
  ];
  const rows = cases.map((c) => [
    c.id,
    c.date,
    c.hospitalSite,
    c.urgency,
    c.asaStatus,
    c.isEmergencyE ? 'Y' : 'N',
    c.ageCategory,
    c.ageNumeric ?? '',
    c.sex ?? '',
    c.bmiCategory ?? '',
    c.surgicalSpecialty,
    c.procedureName,
    c.primaryTechnique,
    c.secondaryTechniques.join('; '),
    c.airway.device,
    c.airway.grade ?? '',
    c.airway.difficultAirwayFlag ? 'Y' : 'N',
    c.timestamps.totalMinutes,
    c.timestamps.isAfterHours ? 'Y' : 'N',
    c.supervisingAttending,
    c.procedures.map((p) => `${p.type}${p.blockName ? ` (${p.blockName})` : ''}${p.successful ? '' : ' [unsuccessful]'}`).join('; '),
    Object.entries(c.acgmeFlags)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join('; '),
    c.complications.join('; '),
    c.clinicalPearls,
    c.tags.join('; '),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, `aetherlog-cases-${todayISO()}.csv`);
}
