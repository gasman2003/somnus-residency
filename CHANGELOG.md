# Changelog

All notable changes to **AetherLog** (Anesthesia Residency Portfolio PWA) are documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) (adapted).  
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned / ideas
- Editable procedure-type catalog and custom procedure targets.
- Per-rotation case-target pacing warnings and rotation summary on Dashboard.
- Optional local demo-data "first run" welcome banner.
- File System Access API auto-backup reminder / scheduled prompt.
- Case import from CSV (de-identified).
- Multi-resident/device merge workflow guidance.
- Additional analytics (supervision mix, complication trends, airway grade distribution).
- Custom activity types/categories.

## [1.2.0] - 2026-12-10

### Added
- **Clinical / Rotation Activities log (Portfolio → Activities):** log non-OR rotation activities including SICU, Acute Pain Rounds, Chronic Pain Clinic, Preoperative Assessment, Obstetric Epidural Follow-up, PACU, Airway Management, Code/Trauma Response, Consult, Regional Block Rounds, and Other.
- Activity fields: date, type, title, rotation link (optional), site, supervisor, duration hours, patient/encounter count, tags, and de-identified notes.
- Activity summary cards (count, total hours, encounters, types logged) and type filter.
- Demo data includes sample clinical activities.
- Export/import includes `activities` (backward-compatible with older backups).

### Changed
- IndexedDB schema bumped to **v3** (adds `activities` store).
- Settings “Delete everything” and import replace-mode now include activities.
- App version bumped to 1.2.0.

## [1.1.0] - 2026-12-10

### Added
- **Editable ACGME targets:** Settings now includes an ACGME Targets editor. Target minimums can be customized per program and are saved locally; Dashboard and the credentialing PDF use the configured targets. "Reset defaults" restores the built-in representative targets.
- **Per-case rotation linkage:** Case editor supports linking a case to a rotation block (with auto-suggestion based on case date). Cases list shows linked rotation.
- **Rotation analytics:** Rotations & Leaves tab shows linked/unlinked case counts, per-rotation case totals, anesthesia hours, and progress toward each rotation's target case count.
- **Demo data onboarding:** Settings includes "Load demo data" / "Remove demo data" to populate a realistic de-identified sample portfolio (cases, rotations, leave, CPD, academics, QI, milestone, exam). Demo records are flagged and can be removed without affecting real records.
- **Linked folder backup (File System Access API):** Optional "Link backup folder" flow stores a directory handle in IndexedDB and allows one-click "Backup now" writes (`.json` or encrypted `.aetherlog`) to a user-selected folder (e.g., iCloud/Google Drive/Dropbox-synced folder). Includes permission status and browser-support fallback.
- **Version history:** Added `CHANGELOG.md`, `src/version.ts`, and visible app version in Settings.
- **IndexedDB schema v2:** Added `kv` store for local metadata (e.g., backup directory handle) while preserving existing data.

### Changed
- Dashboard pacing note is hidden when no cases are logged (avoids noisy "behind" warning on fresh installs).
- Dashboard CPD stat copy clarified ("CPD records · teaching delivered").
- Settings "Delete everything" also clears local kv metadata.

### Notes
- ACGME targets remain representative defaults; verify against current program/ABA/ACGME requirements.
- File System Access API folder backup is supported in Chromium-based browsers; other browsers should use standard Export/Import.

## [1.0.0] - 2026-12-10

### Added
- Initial AetherLog PWA release.
- Local-first IndexedDB data model (Dexie) for cases, CPD, academics, scholarly projects, rotations, leaves, milestones, board exams, timer, settings.
- SOMNUS-inspired dark clinical UI with dashboard, case log, procedure vault, portfolio tabs, and settings.
- Live case timer with persisted state and milestone stamps.
- Case templates and de-identified case editor with ACGME flag rollups.
- ACGME minimums dashboard, monthly volume chart, specialty mix, after-hours/utilization stats.
- Procedure & airway analytics.
- CPD/CME with local certificate blob storage.
- QI/research pipeline, rotations/leaves (ABA 60-day tracker), milestones radar, ITE trend.
- JSON export/import, AES-GCM encrypted `.aetherlog` backup, CSV case export, client-side credentialing PDF.
- PWA manifest/service worker and GitHub Pages deploy workflow.
