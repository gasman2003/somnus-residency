# AetherLog — Anesthesia Residency Portfolio (PWA)

AetherLog is a **de-identified, offline-first, zero-backend** Progressive Web App for anesthesiology residents. It captures the full residency portfolio — case logs, live case timers, ACGME minimums, procedures/airway, CPD/CME, academics, QI/research, rotations/leaves, milestones, and board exams — with all data stored locally on your device.

> **Privacy by design:** No patient name, MRN, DOB, or admission date fields. Cases use UUIDs, age brackets, and case dates. Notes include a heuristic identifier warning. There is no server and no account.

**Current version:** 1.2.0 (see [`CHANGELOG.md`](./CHANGELOG.md))

## Highlights

- **SOMNUS-inspired workflow:** dark clinical UI, tactile cards, rapid tap-to-log, modular dashboard tiles.
- **Live case timer:** start/pause/resume/mark milestones/end. Timer state persists across reloads (IndexedDB).
- **3-tap case templates:** Lap Chole (GA/ETT), Labor Epidural, C-Section (Spinal), CABG on Pump, Ortho Block + GA.
- **ACGME dashboard:** editable category/procedure targets (defaults included) with progress bars and pacing cues.
- **Procedure & airway vault:** totals, success rates, ultrasound-guided counts, airway device mix, difficult airway flags.
- **Academic portfolio:** attended vs delivered activities, CPD/CME log, local certificate storage (PDF/image blobs in IndexedDB).
- **QI / Research tracker:** pipeline from idea/protocol to publication.
- **Rotations & ABA leave tracker:** working-day counter against the 60-day CA-1–CA-3 cap, per-rotation case linkage/analytics (linked/unlinked cases, hours, target progress).
- **Clinical Activities log:** track non-OR rotation activities (SICU, acute/chronic pain rounds, preop clinic, OB epidural follow-up, PACU, consults, etc.) with hours/encounter counts and rotation linkage.
- **Milestones & exams:** CCC milestone radar (1.0–5.0 domains) and ITE percentile trend.
- **Backup & export:** plain JSON, AES-GCM encrypted `.aetherlog` backup (password-protected), CSV case export, client-side credentialing PDF report (jsPDF).
- **Linked folder backup:** optional File System Access API "Backup now" to a user-selected folder (e.g., iCloud/Google Drive/Dropbox-synced folder) in supported browsers.
- **Demo data onboarding:** load/remove realistic de-identified sample data to explore the app safely.
- **PWA / offline:** installable, caches the app shell via Workbox. Works inside ORs with no signal.

## Tech stack

- React + TypeScript + Vite
- Tailwind CSS (dark clinical theme)
- Dexie.js (IndexedDB) for local-first persistence
- `vite-plugin-pwa` (Workbox) for offline/installability
- Recharts for dashboard charts
- jsPDF + jspdf-autotable for credentialing PDF reports
- GitHub Actions for GitHub Pages deployment

## Local development

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

1. Create a GitHub repo named `somnus-residency` (or change the `base` in `vite.config.ts` to match your repo name).
2. Push to `main`.
3. In GitHub repo settings, enable **Pages** → **Source: GitHub Actions**.
4. The workflow at `.github/workflows/deploy.yml` will build and deploy automatically.

The app will be available at:

`https://<your-username>.github.io/somnus-residency/`

## Data model (local IndexedDB)

The Dexie database (`AetherLogDB`) stores:

- `cases` — de-identified anesthesia case logs (ACGME flags, procedures, airway, timing, outcomes, optional rotation link)
- `cpd` — CPD/CME records + optional certificate blobs
- `academics` — attended/delivered teaching activities
- `scholarly` — QI/research/case report projects
- `rotations` — rotation blocks
- `leaves` — leave records (working-day counts)
- `milestones` — CCC milestone assessments
- `boardExams` — ITE/BASIC/ADVANCED/APPLIED records
- `timer` — active case timer singleton (survives reloads)
- `settings` — local profile/defaults + editable ACGME targets + backup preferences
- `kv` — local metadata (e.g., linked backup folder handle)

## De-identification guardrails

- No fields for patient name, MRN, DOB, or admission date.
- UUID case IDs.
- Age category + optional numeric age (no DOB).
- Case date (or month-only mode).
- Notes field warns when MRN-like (7–10 digit) / SSN-like / identifier-label patterns are detected.
- Credentialing PDF includes an explicit "DE-IDENTIFIED" notice.

## Backup recommendations

- Export an encrypted `.aetherlog` backup regularly (and after big logging sessions).
- Keep backups in a location you control (e.g., encrypted drive / institutional storage per your policy).
- Browser storage is local and can be cleared by device/browser maintenance; backups are your safety net.

## Important note

AetherLog is a personal logging and portfolio aid. It is **not** an official ACGME case entry system and does not submit data to ACGME. Verify case category definitions and minimum targets against your program and current ACGME/ABA requirements.
