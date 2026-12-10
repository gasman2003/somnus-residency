import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ShieldCheck,
  Download,
  Upload,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  Trash2,
  Info,
  HardDrive,
  UserCircle,
  AlertTriangle,
  KeyRound,
  FolderSync,
  FlaskConical,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { db, ensureSettings, getKv } from '../db/database';
import type { AppSettings, AcgmeTargetConfig } from '../db/schema';
import { Card, SectionHeader, Field, Toggle, Badge } from '../components/ui';
import { exportPlainJSON, exportEncrypted, exportCasesCSV, importFromFile } from '../lib/export';
import { generateCredentialingReport } from '../lib/pdf';
import { cn } from '../lib/utils';
import { DEFAULT_ACGME_TARGETS, mergeAcgmeTargetConfig } from '../lib/calculations';
import { seedDemoData, removeDemoData, hasDemoData } from '../lib/demo';
import {
  isFileSystemBackupSupported,
  pickBackupDirectory,
  unlinkBackupDirectory,
  backupToLinkedFolder,
  getLinkedDirectoryHandle,
  verifyDirectoryPermission,
} from '../lib/fs-backup';

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get('settings'));
  const caseCount = useLiveQuery(() => db.cases.count(), [], 0);
  const cpdCount = useLiveQuery(() => db.cpd.count(), [], 0);

  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Export/import state
  const [password, setPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: 'ok' | 'err'; msg: string } | null>(null);

  // Demo data
  const [demoPresent, setDemoPresent] = useState(false);

  // ACGME targets editor
  const [targetsDraft, setTargetsDraft] = useState<AcgmeTargetConfig[]>(DEFAULT_ACGME_TARGETS);
  const [targetsDirty, setTargetsDirty] = useState(false);

  // Linked folder backup
  const [linkedFolderName, setLinkedFolderName] = useState<string | null>(null);
  const [folderPermission, setFolderPermission] = useState<'unknown' | 'granted' | 'prompt' | 'unsupported'>('unknown');
  const [folderBackupFormat, setFolderBackupFormat] = useState<'json' | 'encrypted'>('encrypted');
  const [folderPassword, setFolderPassword] = useState('');

  useEffect(() => {
    if (settings && !draft) setDraft(structuredClone(settings));
  }, [settings, draft]);

  useEffect(() => {
    if (!settings) void ensureSettings();
  }, [settings]);

  useEffect(() => {
    void (async () => {
      setDemoPresent(await hasDemoData());
    })();
  }, [caseCount, cpdCount]);

  useEffect(() => {
    if (settings) {
      setTargetsDraft(mergeAcgmeTargetConfig(settings.acgmeTargets));
      if (settings.backupFormat) setFolderBackupFormat(settings.backupFormat);
      if (settings.linkedBackupFolderName) setLinkedFolderName(settings.linkedBackupFolderName);
    }
  }, [settings?.acgmeTargets, settings?.backupFormat, settings?.linkedBackupFolderName]);

  useEffect(() => {
    void (async () => {
      if (!isFileSystemBackupSupported()) {
        setFolderPermission('unsupported');
        return;
      }
      const handle = await getLinkedDirectoryHandle();
      if (!handle) {
        setFolderPermission('unknown');
        return;
      }
      setLinkedFolderName(handle.name || linkedFolderName);
      const granted = await verifyDirectoryPermission(handle, false);
      setFolderPermission(granted ? 'granted' : 'prompt');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveSettings = async () => {
    if (!draft) return;
    await db.settings.put({ ...draft, id: 'settings' });
    setSaveMsg('Settings saved locally.');
    window.setTimeout(() => setSaveMsg(null), 2000);
  };

  const handleExportJSON = async () => {
    setBusy('export-json'); setStatus(null);
    try { await exportPlainJSON(); setStatus({ tone: 'ok', msg: 'JSON backup downloaded.' }); }
    catch (e: any) { setStatus({ tone: 'err', msg: e?.message || 'Export failed.' }); }
    finally { setBusy(null); }
  };

  const handleExportEncrypted = async () => {
    setBusy('export-enc'); setStatus(null);
    try { await exportEncrypted(password); setStatus({ tone: 'ok', msg: 'Encrypted backup downloaded (.aetherlog).' }); }
    catch (e: any) { setStatus({ tone: 'err', msg: e?.message || 'Encrypted export failed.' }); }
    finally { setBusy(null); }
  };

  const handleExportCSV = async () => {
    setBusy('export-csv'); setStatus(null);
    try { await exportCasesCSV(); setStatus({ tone: 'ok', msg: 'Cases CSV downloaded.' }); }
    catch (e: any) { setStatus({ tone: 'err', msg: e?.message || 'CSV export failed.' }); }
    finally { setBusy(null); }
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    setBusy('import'); setStatus(null);
    try {
      const result = await importFromFile(file, importPassword || undefined, importMode);
      setStatus({ tone: 'ok', msg: `Import complete (${importMode}). Cases: ${result.cases}, CPD: ${result.cpd}, Academics: ${result.academics}, Activities: ${result.activities}.` });
      // Refresh local draft from DB
      const fresh = await db.settings.get('settings');
      if (fresh) setDraft(structuredClone(fresh));
    } catch (e: any) {
      setStatus({ tone: 'err', msg: e?.message || 'Import failed.' });
    } finally {
      setBusy(null);
    }
  };

  const handlePdf = async () => {
    setBusy('pdf'); setStatus(null);
    try { await generateCredentialingReport(); setStatus({ tone: 'ok', msg: 'Credentialing PDF generated.' }); }
    catch (e: any) { setStatus({ tone: 'err', msg: e?.message || 'PDF generation failed.' }); }
    finally { setBusy(null); }
  };

  const handleClearAll = async () => {
    const ok = window.confirm(
      'This will permanently delete ALL AetherLog data from this device (cases, CPD, academics, research, rotations, leaves, activities, milestones, settings).\n\nThis cannot be undone. Export a backup first if you need it.\n\nContinue?'
    );
    if (!ok) return;
    const ok2 = window.confirm('Really delete everything? This is the last confirmation.');
    if (!ok2) return;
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
      db.timer.clear(),
      db.settings.clear(),
      db.kv.clear(),
    ]);
    await ensureSettings();
    const fresh = await db.settings.get('settings');
    setDraft(fresh ? structuredClone(fresh) : null);
    setTargetsDraft(DEFAULT_ACGME_TARGETS);
    setTargetsDirty(false);
    setLinkedFolderName(null);
    setFolderPermission(isFileSystemBackupSupported() ? 'unknown' : 'unsupported');
    setDemoPresent(false);
    setStatus({ tone: 'ok', msg: 'All local data was deleted from this device.' });
  };

  const handleLoadDemo = async () => {
    setBusy('demo-load'); setStatus(null);
    try {
      await seedDemoData();
      setDemoPresent(true);
      setStatus({ tone: 'ok', msg: 'Demo data loaded. Explore the dashboard, cases, portfolio, and rotations. You can remove demo data anytime.' });
    } catch (e: any) {
      setStatus({ tone: 'err', msg: e?.message || 'Failed to load demo data.' });
    } finally {
      setBusy(null);
    }
  };

  const handleRemoveDemo = async () => {
    const ok = window.confirm('Remove all demo records? Your real records will not be affected.');
    if (!ok) return;
    setBusy('demo-remove'); setStatus(null);
    try {
      const n = await removeDemoData();
      setDemoPresent(false);
      setStatus({ tone: 'ok', msg: `Removed ${n} demo record(s).` });
    } catch (e: any) {
      setStatus({ tone: 'err', msg: e?.message || 'Failed to remove demo data.' });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveTargets = async () => {
    const cleaned = targetsDraft.map((t) => ({
      ...t,
      target: Math.max(0, Math.floor(Number(t.target) || 0)),
      label: t.label.trim() || t.key,
      shortLabel: t.shortLabel.trim() || t.key,
    }));
    const current = (await db.settings.get('settings')) || (await ensureSettings());
    await db.settings.put({ ...current, acgmeTargets: cleaned });
    setTargetsDraft(cleaned);
    setTargetsDirty(false);
    setStatus({ tone: 'ok', msg: 'ACGME targets saved locally.' });
  };

  const handleResetTargets = async () => {
    const ok = window.confirm('Reset ACGME targets to the built-in defaults?');
    if (!ok) return;
    const current = (await db.settings.get('settings')) || (await ensureSettings());
    await db.settings.put({ ...current, acgmeTargets: DEFAULT_ACGME_TARGETS });
    setTargetsDraft(DEFAULT_ACGME_TARGETS);
    setTargetsDirty(false);
    setStatus({ tone: 'ok', msg: 'ACGME targets reset to defaults.' });
  };

  const handleLinkFolder = async () => {
    setBusy('link-folder'); setStatus(null);
    try {
      const picked = await pickBackupDirectory();
      setLinkedFolderName(picked.name);
      setFolderPermission('granted');
      const current = (await db.settings.get('settings')) || (await ensureSettings());
      await db.settings.put({ ...current, linkedBackupFolderName: picked.name, backupFormat: folderBackupFormat });
      setStatus({ tone: 'ok', msg: `Linked backup folder: ${picked.name}. Use "Backup now" to write a backup file there.` });
    } catch (e: any) {
      setStatus({ tone: 'err', msg: e?.message || 'Could not link folder.' });
    } finally {
      setBusy(null);
    }
  };

  const handleUnlinkFolder = async () => {
    await unlinkBackupDirectory();
    setLinkedFolderName(null);
    setFolderPermission(isFileSystemBackupSupported() ? 'unknown' : 'unsupported');
    const current = (await db.settings.get('settings')) || (await ensureSettings());
    await db.settings.put({ ...current, linkedBackupFolderName: undefined });
    setStatus({ tone: 'ok', msg: 'Backup folder unlinked.' });
  };

  const handleBackupToFolder = async () => {
    setBusy('folder-backup'); setStatus(null);
    try {
      if (folderBackupFormat === 'encrypted' && folderPassword.length < 8) {
        throw new Error('Enter an encryption password (min 8 characters) or switch to JSON format.');
      }
      const result = await backupToLinkedFolder({ format: folderBackupFormat, password: folderPassword });
      const current = (await db.settings.get('settings')) || (await ensureSettings());
      await db.settings.put({ ...current, backupFormat: folderBackupFormat, linkedBackupFolderName: result.folderName });
      setStatus({ tone: 'ok', msg: `Backup written to "${result.folderName}" as ${result.filename}.` });
    } catch (e: any) {
      setStatus({ tone: 'err', msg: e?.message || 'Folder backup failed.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-sm text-clinical-cyan font-medium mb-1">Local-first controls</p>
        <h1 className="page-title">Settings & Backup</h1>
        <p className="text-sm text-[#7E8CA2] mt-1.5">
          Your data lives in this browser's IndexedDB. Export regularly for backup and credentialing.
        </p>
      </div>

      {status && (
        <div className={cn(
          'p-3 rounded-xl border text-sm flex gap-2',
          status.tone === 'ok' ? 'bg-clinical-teal/10 border-clinical-teal/25 text-[#A8E8D2]' : 'bg-clinical-rose/10 border-clinical-rose/25 text-[#F2B8BC]'
        )}>
          {status.tone === 'ok' ? <ShieldCheck size={16} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />}
          <span>{status.msg}</span>
        </div>
      )}

      {/* Profile */}
      <Card>
        <SectionHeader
          title="Profile & defaults"
          subtitle="Stored locally only. Used for report headers and faster case logging."
          action={
            <button onClick={saveSettings} className="btn-primary btn-sm">
              {saveMsg || 'Save settings'}
            </button>
          }
        />
        {!draft ? (
          <p className="text-sm text-[#7E8CA2]">Loading settings...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Resident name (optional)" hint="Used on PDF reports. Stored locally only.">
              <input className="input" value={draft.residentName || ''} onChange={(e) => setDraft({ ...draft, residentName: e.target.value })} placeholder="Your name" />
            </Field>
            <Field label="Program / institution (optional)">
              <input className="input" value={draft.programName || ''} onChange={(e) => setDraft({ ...draft, programName: e.target.value })} placeholder="Program name" />
            </Field>
            <Field label="Current level">
              <select className="input" value={draft.pgyLevel || ''} onChange={(e) => setDraft({ ...draft, pgyLevel: (e.target.value || undefined) as any })}>
                <option value="">—</option>
                {['PGY-1','CA-1','CA-2','CA-3','Fellow'].map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="CA-1 start date (optional)" hint="Reference for ABA absence window.">
              <input type="date" className="input" value={draft.abaStartDate || ''} onChange={(e) => setDraft({ ...draft, abaStartDate: e.target.value || undefined })} />
            </Field>
            <Field label="Default hospital / site">
              <input className="input" value={draft.defaultHospitalSite || ''} onChange={(e) => setDraft({ ...draft, defaultHospitalSite: e.target.value })} placeholder="e.g. Main OR" />
            </Field>
            <Field label="Default supervising attending">
              <input className="input" value={draft.defaultSupervisingAttending || ''} onChange={(e) => setDraft({ ...draft, defaultSupervisingAttending: e.target.value })} placeholder="Optional default" />
            </Field>
            <div className="sm:col-span-2 pt-2 border-t border-[#22304A]">
              <Toggle
                checked={draft.privacyMonthOnly}
                onChange={(v) => setDraft({ ...draft, privacyMonthOnly: v })}
                label="Month-only case dates"
                description="Store case dates as YYYY-MM instead of full dates for extra de-identification. Applies to new cases."
              />
            </div>
          </div>
        )}
      </Card>

      {/* ACGME Targets */}
      <Card>
        <SectionHeader
          title="ACGME targets"
          subtitle="Edit minimum targets to match your program/board requirements. Counts are calculated from your case and procedure logs."
          action={
            <div className="flex items-center gap-2">
              <button onClick={handleResetTargets} className="btn-ghost btn-sm">
                <RotateCcw size={14} /> Reset defaults
              </button>
              <button onClick={handleSaveTargets} disabled={!targetsDirty} className="btn-primary btn-sm">
                Save targets
              </button>
            </div>
          }
        />
        <div className="overflow-x-auto -mx-1">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-[#7E8CA2] border-b border-[#243047]">
                <th className="py-2.5 px-2 font-semibold">Category</th>
                <th className="py-2.5 px-2 font-semibold">Key</th>
                <th className="py-2.5 px-2 font-semibold w-32">Target</th>
                <th className="py-2.5 px-2 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2740]">
              {targetsDraft.map((t, idx) => (
                <tr key={t.key} className="hover:bg-obsidian-700/20">
                  <td className="py-2.5 px-2">
                    <div className="text-[#E4E9F1] font-medium">{t.label}</div>
                    <div className="text-[11px] text-[#6F7F96]">{t.shortLabel}</div>
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-[#7E8CA2]">{t.key}</td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min="0"
                      className="input input-sm w-28 font-mono"
                      value={t.target}
                      onChange={(e) => {
                        const v = e.target.value === '' ? 0 : Number(e.target.value);
                        setTargetsDraft((prev) => prev.map((x, i) => i === idx ? { ...x, target: v } : x));
                        setTargetsDirty(true);
                      }}
                    />
                  </td>
                  <td className="py-2.5 px-2 text-xs text-[#7E8CA2]">{t.description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-[#6F7F96] mt-3">
          Targets are representative defaults. Confirm current ACGME/ABA/program requirements before relying on them for graduation or credentialing.
        </p>
      </Card>

      {/* Export / Import */}
      <Card>
        <SectionHeader
          title="Backup & restore"
          subtitle="Export regularly. Your data is only on this device unless you back it up."
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-obsidian-900/60 border border-[#22304A] space-y-4">
            <div className="flex items-center gap-2">
              <Download size={16} className="text-clinical-cyan" />
              <h3 className="text-sm font-semibold text-[#EDF2F8]">Export</h3>
            </div>
            <p className="text-xs text-[#7E8CA2] leading-relaxed">
              JSON is human-readable and portable. Encrypted <span className="font-mono">.aetherlog</span> uses AES-GCM with a password (PBKDF2-derived key). CSV exports case logs for spreadsheets.
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={handleExportJSON} disabled={busy !== null} className="btn-secondary btn-sm">
                <FileJson size={14} /> Export JSON
              </button>
              <button onClick={handleExportCSV} disabled={busy !== null} className="btn-secondary btn-sm">
                <FileSpreadsheet size={14} /> Export Cases CSV
              </button>
            </div>
            <div className="pt-2 border-t border-[#22304A]">
              <Field label="Encryption password (for .aetherlog)" hint="Min 8 characters. Don't lose it — encrypted backups cannot be recovered without it.">
                <div className="flex gap-2">
                  <input
                    type="password"
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                  />
                  <button onClick={handleExportEncrypted} disabled={busy !== null || password.length < 8} className="btn-primary btn-sm whitespace-nowrap">
                    <Lock size={14} /> Export encrypted
                  </button>
                </div>
              </Field>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-obsidian-900/60 border border-[#22304A] space-y-4">
            <div className="flex items-center gap-2">
              <Upload size={16} className="text-clinical-amber" />
              <h3 className="text-sm font-semibold text-[#EDF2F8]">Import</h3>
            </div>
            <p className="text-xs text-[#7E8CA2] leading-relaxed">
              Import a <span className="font-mono">.json</span> or encrypted <span className="font-mono">.aetherlog</span> backup. Replace mode overwrites local data; merge mode upserts by ID.
            </p>
            <Field label="Import mode">
              <div className="flex gap-2">
                <button
                  onClick={() => setImportMode('replace')}
                  className={cn('btn-sm rounded-lg border px-3 py-2 text-xs font-semibold', importMode === 'replace' ? 'bg-clinical-amber/10 text-clinical-amber border-clinical-amber/25' : 'bg-obsidian-800 text-[#8A96A8] border-[#2A3650]')}
                >
                  Replace
                </button>
                <button
                  onClick={() => setImportMode('merge')}
                  className={cn('btn-sm rounded-lg border px-3 py-2 text-xs font-semibold', importMode === 'merge' ? 'bg-clinical-cyan/10 text-clinical-cyan border-clinical-cyan/25' : 'bg-obsidian-800 text-[#8A96A8] border-[#2A3650]')}
                >
                  Merge
                </button>
              </div>
            </Field>
            <Field label="Password (only for encrypted backups)">
              <input type="password" className="input" value={importPassword} onChange={(e) => setImportPassword(e.target.value)} placeholder="Leave blank for .json" />
            </Field>
            <div>
              <label className="btn-secondary btn-sm cursor-pointer inline-flex">
                <Upload size={14} /> Choose backup file
                <input
                  type="file"
                  accept=".json,.aetherlog,.somnus-res,.bin,application/json,application/octet-stream"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    void handleImport(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Linked folder backup */}
        <div className="mt-4 p-4 rounded-xl bg-obsidian-900/60 border border-[#22304A] space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <FolderSync size={16} className="text-clinical-teal" />
              <div>
                <h3 className="text-sm font-semibold text-[#EDF2F8]">Linked folder backup</h3>
                <p className="text-xs text-[#7E8CA2] mt-0.5">
                  Optional. Pick a local folder (e.g. an iCloud Drive / Google Drive / Dropbox-synced folder) and write backups directly to it.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {folderPermission === 'unsupported' ? (
                <Badge tone="slate">Not supported in this browser</Badge>
              ) : linkedFolderName ? (
                <Badge tone={folderPermission === 'granted' ? 'teal' : 'amber'}>
                  {folderPermission === 'granted' ? 'Linked' : 'Permission needed'}
                </Badge>
              ) : (
                <Badge tone="slate">Not linked</Badge>
              )}
            </div>
          </div>

          {folderPermission === 'unsupported' ? (
            <p className="text-xs text-[#7E8CA2]">
              Your browser doesn't support the File System Access API. Use the Export buttons above, or open AetherLog in Chrome/Edge for direct folder backups.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={handleLinkFolder} disabled={busy !== null} className="btn-secondary btn-sm">
                  <FolderSync size={14} /> {linkedFolderName ? 'Change folder' : 'Link backup folder'}
                </button>
                {linkedFolderName && (
                  <button onClick={handleUnlinkFolder} disabled={busy !== null} className="btn-ghost btn-sm text-[#8A96A8]">
                    Unlink
                  </button>
                )}
                {linkedFolderName && (
                  <span className="text-xs text-[#8A96A8]">
                    Folder: <span className="text-[#D7DFEA] font-medium">{linkedFolderName}</span>
                  </span>
                )}
              </div>

              {linkedFolderName && (
                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-3 items-end pt-2 border-t border-[#22304A]">
                  <Field label="Backup format">
                    <select className="input" value={folderBackupFormat} onChange={(e) => setFolderBackupFormat(e.target.value as 'json' | 'encrypted')}>
                      <option value="encrypted">Encrypted (.aetherlog)</option>
                      <option value="json">Plain JSON (.json)</option>
                    </select>
                  </Field>
                  <Field label="Encryption password" hint={folderBackupFormat === 'json' ? 'Not used for plain JSON.' : 'Required for encrypted backups.'}>
                    <input
                      type="password"
                      className="input"
                      value={folderPassword}
                      onChange={(e) => setFolderPassword(e.target.value)}
                      placeholder={folderBackupFormat === 'json' ? 'Not required' : 'Password (min 8 chars)'}
                      disabled={folderBackupFormat === 'json'}
                    />
                  </Field>
                  <button onClick={handleBackupToFolder} disabled={busy !== null} className="btn-primary btn-sm whitespace-nowrap">
                    <HardDrive size={14} /> {busy === 'folder-backup' ? 'Backing up...' : 'Backup now'}
                  </button>
                </div>
              )}
              <p className="text-[11px] text-[#6F7F96]">
                Backups are written as <span className="font-mono">aetherlog-backup-YYYY-MM-DD.json/.aetherlog</span>. The folder handle is stored locally in IndexedDB; your browser may ask for permission again after restart.
              </p>
            </>
          )}
        </div>
      </Card>

      {/* PDF Report */}
      <Card>
        <SectionHeader
          title="Credentialing report"
          subtitle="Generate a client-side PDF summary for ACGME/privileging reviews. No data leaves your device."
          action={
            <button onClick={handlePdf} disabled={busy !== null} className="btn-primary btn-sm">
              <FileText size={14} /> {busy === 'pdf' ? 'Generating...' : 'Generate PDF report'}
            </button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
            <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Cases in report</div>
            <div className="font-mono text-xl text-[#F0F4FA] mt-1">{caseCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
            <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">CPD records</div>
            <div className="font-mono text-xl text-[#F0F4FA] mt-1">{cpdCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
            <div className="text-[11px] uppercase tracking-wider text-[#7E8CA2] font-semibold">Format</div>
            <div className="text-sm text-[#D7DFEA] mt-1.5">PDF (A4), generated locally</div>
          </div>
        </div>
      </Card>

      {/* Demo data / onboarding */}
      <Card>
        <SectionHeader
          title="Demo data & onboarding"
          subtitle="Load sample de-identified data to explore the dashboard, or remove it before using the app for real logging."
          action={
            demoPresent ? (
              <Badge tone="amber">Demo data loaded</Badge>
            ) : (
              <Badge tone="slate">No demo data</Badge>
            )
          }
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-obsidian-900/60 border border-[#22304A]">
          <div className="flex gap-3">
            <div className="p-2 rounded-xl bg-clinical-violet/10 border border-clinical-violet/20 text-clinical-violet h-fit">
              <FlaskConical size={18} />
            </div>
            <div>
              <div className="text-sm font-medium text-[#E8EDF4]">Sample residency portfolio</div>
              <p className="text-xs text-[#7E8CA2] mt-0.5 leading-relaxed max-w-2xl">
                Loads demo cases, rotations, leave, CPD, academics, a QI project, a milestone, and an exam record. All demo records are marked <span className="font-mono">demo</span> and can be removed in one click without touching your real data.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {!demoPresent ? (
              <button onClick={handleLoadDemo} disabled={busy !== null} className="btn-secondary btn-sm">
                <FlaskConical size={14} /> {busy === 'demo-load' ? 'Loading...' : 'Load demo data'}
              </button>
            ) : (
              <button onClick={handleRemoveDemo} disabled={busy !== null} className="btn-danger btn-sm">
                <Trash2 size={14} /> {busy === 'demo-remove' ? 'Removing...' : 'Remove demo data'}
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Privacy & trust */}
      <Card>
        <SectionHeader title="Privacy & data safety" subtitle="Designed for de-identified residency logging." />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex gap-3">
              <ShieldCheck size={18} className="text-clinical-teal flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#E8EDF4]">Local-only by default</div>
                <p className="text-xs text-[#7E8CA2] mt-0.5 leading-relaxed">All records are stored in your browser's IndexedDB. No server, no account, no cloud sync.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <UserCircle size={18} className="text-clinical-cyan flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#E8EDF4]">De-identified schema</div>
                <p className="text-xs text-[#7E8CA2] mt-0.5 leading-relaxed">No patient name, MRN, DOB, or admission date fields. Cases use UUIDs, age brackets, and case dates.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <KeyRound size={18} className="text-clinical-amber flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[#E8EDF4]">Encrypted backups</div>
                <p className="text-xs text-[#7E8CA2] mt-0.5 leading-relaxed">Optional AES-GCM encrypted export protects your backup file with a password you control.</p>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-clinical-amber/5 border border-clinical-amber/20">
            <div className="flex items-center gap-2 text-clinical-amber font-semibold text-sm mb-2">
              <AlertTriangle size={16} />
              Important boundaries
            </div>
            <ul className="text-xs text-[#CFC7A8] space-y-2 leading-relaxed list-disc pl-4">
              <li>Do not enter patient names, MRNs, DOBs, or other direct identifiers in notes.</li>
              <li>The notes field warns on MRN-like patterns, but it cannot catch every identifier.</li>
              <li>Browser storage can be cleared by the OS/browser in some conditions. Export backups regularly.</li>
              <li>Certificate files are stored locally in IndexedDB; large files increase backup size.</li>
              <li>This app is a personal logging aid, not an official ACGME case entry system.</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Danger zone */}
      <Card className="border-clinical-rose/20">
        <SectionHeader
          title="Data management"
          subtitle="Destructive actions. Export a backup first."
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-clinical-rose/5 border border-clinical-rose/15">
          <div>
            <div className="text-sm font-medium text-[#F0D6D8]">Delete all local data</div>
            <p className="text-xs text-[#C9A8AB] mt-0.5">Removes cases, CPD, academics, research, rotations, leaves, milestones, and settings from this device.</p>
          </div>
          <button onClick={handleClearAll} className="btn-danger btn-sm whitespace-nowrap">
            <Trash2 size={14} /> Delete everything
          </button>
        </div>
      </Card>

      <div className="text-[11px] text-[#5E6C82] pb-4 flex items-start gap-2">
        <Info size={13} className="mt-0.5 flex-shrink-0" />
        <p>
          AetherLog v1.2.0 · Local-first PWA · Data stored in IndexedDB on this device. Install it from your browser menu ("Add to Home Screen" / "Install app") for the best offline experience.
        </p>
      </div>
    </div>
  );
}
