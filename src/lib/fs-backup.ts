import { getKv, setKv, deleteKv } from '../db/database';
import { buildExportPayload } from './export';
import { todayISO } from './utils';

const HANDLE_KEY = 'backupDirectoryHandle';

type DirHandle = any; // FileSystemDirectoryHandle (not in all TS lib targets)

export function isFileSystemBackupSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as any).showDirectoryPicker === 'function';
}

export async function getLinkedDirectoryHandle(): Promise<DirHandle | null> {
  const handle = await getKv<DirHandle>(HANDLE_KEY);
  return handle ?? null;
}

export async function pickBackupDirectory(): Promise<{ name: string }> {
  if (!isFileSystemBackupSupported()) {
    throw new Error('File System Access API is not supported in this browser. Use Chrome/Edge on desktop, or use the regular Export buttons.');
  }
  const handle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
  await setKv(HANDLE_KEY, handle);
  return { name: handle.name || 'Selected folder' };
}

export async function unlinkBackupDirectory(): Promise<void> {
  await deleteKv(HANDLE_KEY);
}

export async function verifyDirectoryPermission(handle: DirHandle, request = false): Promise<boolean> {
  if (!handle) return false;
  const opts = { mode: 'readwrite' };
  try {
    if ((await handle.queryPermission(opts)) === 'granted') return true;
    if (request) {
      const res = await handle.requestPermission(opts);
      return res === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

async function writeFileToDirectory(dirHandle: DirHandle, filename: string, blob: Blob): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
}

async function buildEncryptedBlob(password: string): Promise<Blob> {
  // Reuse the same format as export.ts by reproducing the encryption here.
  // (Kept local to avoid circular/refactor risk.)
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters for encrypted backup.');
  }
  const payload = await buildExportPayload();
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const PBKDF2_ITERATIONS = 210000;
  const SALT_LEN = 16;
  const IV_LEN = 12;
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const magic = new TextEncoder().encode('AETHERLOG1');
  const packed = new Uint8Array(magic.length + salt.length + iv.length + ciphertext.byteLength);
  packed.set(magic, 0);
  packed.set(salt, magic.length);
  packed.set(iv, magic.length + salt.length);
  packed.set(new Uint8Array(ciphertext), magic.length + salt.length + iv.length);
  return new Blob([packed], { type: 'application/octet-stream' });
}

export async function backupToLinkedFolder(opts: {
  format: 'json' | 'encrypted';
  password?: string;
}): Promise<{ filename: string; folderName: string }> {
  const handle = await getLinkedDirectoryHandle();
  if (!handle) {
    throw new Error('No backup folder linked. Link a folder first.');
  }
  const granted = await verifyDirectoryPermission(handle, true);
  if (!granted) {
    throw new Error('Permission to write to the linked folder was not granted.');
  }

  let blob: Blob;
  let filename: string;
  if (opts.format === 'encrypted') {
    blob = await buildEncryptedBlob(opts.password || '');
    filename = `aetherlog-backup-${todayISO()}.aetherlog`;
  } else {
    const payload = await buildExportPayload();
    blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    filename = `aetherlog-backup-${todayISO()}.json`;
  }

  await writeFileToDirectory(handle, filename, blob);
  return { filename, folderName: handle.name || 'Linked folder' };
}
