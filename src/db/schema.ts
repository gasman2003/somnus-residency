// AetherLog — de-identified anesthesia residency portfolio schema.
// PRIVACY: No patient name, MRN, DOB, or exact admission date. Ever.

export type AgeCategory = '<3m' | '3m-<3y' | '3-<12y' | '12-64y' | '>=65y';
export type AsaStatus = 1 | 2 | 3 | 4 | 5 | 6;
export type Urgency = 'Elective' | 'Urgent' | 'Emergent';
export type PrimaryTechnique = 'GA' | 'Spinal' | 'Epidural' | 'CSE' | 'PNB' | 'MAC' | 'Combined';
export type SupervisionRole = 'Performed' | 'Supervised Junior' | 'Assisted';

export interface ProcedurePerformed {
  id: string;
  type:
    | 'Arterial Line'
    | 'CVC - IJ'
    | 'CVC - Subclavian'
    | 'CVC - Femoral'
    | 'Swan-Ganz'
    | 'Spinal'
    | 'Epidural - Labor'
    | 'Epidural - Thoracic'
    | 'CSE'
    | 'PNB - Single'
    | 'PNB - Catheter'
    | 'TEE - Basic'
    | 'TEE - Comprehensive'
    | 'POCUS - Gastric/Cardiac/Lung'
    | 'Other';
  blockName?: string; // e.g., Interscalene, Adductor Canal, ESP
  ultrasoundGuided: boolean;
  supervisionRole: SupervisionRole;
  successful: boolean;
}

export interface AirwayRecord {
  device:
    | 'DL ETT'
    | 'VL ETT'
    | 'Fiberoptic Awake'
    | 'Fiberoptic Asleep'
    | 'DLT / Bronchial Blocker'
    | 'LMA / SGA'
    | 'Mask'
    | 'Tracheostomy'
    | 'Surgical Airway'
    | 'None';
  grade?: 'Cormack-Lehane 1' | '2a' | '2b' | '3' | '4' | '';
  difficultAirwayFlag: boolean;
}

export interface CaseTimestamps {
  anesthesiaStart?: string; // HH:mm
  inductionTime?: string;
  surgeryStart?: string;
  surgeryEnd?: string;
  anesthesiaEnd?: string;
  totalMinutes: number; // Auto-calculated
  isAfterHours: boolean; // Nights/Weekends
}

export interface AcgmeFlags {
  pediatricTotal: boolean;
  pediatricUnder3y: boolean;
  pediatricUnder3m: boolean;
  vaginalDelivery: boolean;
  cesareanSection: boolean;
  cardiacTotal: boolean;
  cardiacWithCPB: boolean;
  majorVessel: boolean; // Excludes AV fistula/dialysis access
  nonCardiacIntrathoracic: boolean;
  intracerebralTotal: boolean;
  intracerebralOpenCranium: boolean;
  complexLifeThreatening: boolean;
  newPainEvaluation: boolean;
  trauma?: boolean;
  ambulatory?: boolean;
}

export interface AnesthesiaCase {
  id: string; // UUID (De-identified)
  date: string; // ISO YYYY-MM-DD (case date, not DOB/admission)
  rotationId?: string;
  hospitalSite: string;
  urgency: Urgency;
  asaStatus: AsaStatus;
  isEmergencyE: boolean;

  // Patient Demographics (Strictly De-identified)
  ageCategory: AgeCategory;
  ageNumeric?: number; // years (or decimal for infants)
  sex?: 'M' | 'F' | 'Other' | '';
  bmiCategory?:
    | 'Underweight'
    | 'Normal'
    | 'Overweight'
    | 'Obese I-II'
    | 'Obese III (>=40)'
    | '';

  // Surgical & ACGME Categories
  surgicalSpecialty: string;
  procedureName: string;
  acgmeFlags: AcgmeFlags;

  // Anesthetic Techniques & Airway
  primaryTechnique: PrimaryTechnique;
  secondaryTechniques: string[];
  airway: AirwayRecord;

  // Procedures Performed (Auto-increments Procedure Tracker)
  procedures: ProcedurePerformed[];

  // Case Timestamps & Duration Tracking
  timestamps: CaseTimestamps;

  // Outcomes & Learning
  complications: string[];
  supervisingAttending: string;
  clinicalPearls: string; // De-identified reflection
  tags: string[];

  createdAt: string;
  updatedAt: string;
  demo?: boolean;
}

// 2. CPD / CME & COURSES
export interface CpdCourseRecord {
  id: string;
  title: string;
  provider: string; // e.g., ASA, ESAIC, NYSORA, Institutional
  category:
    | 'CME'
    | 'CPD'
    | 'Workshop'
    | 'Simulation'
    | 'Conference'
    | 'Life Support (ACLS/PALS/BLS)';
  dateCompleted: string;
  expiryDate?: string; // Crucial for ACLS/PALS/NRP/State License
  credits: number;
  creditType:
    | 'AMA PRA Cat 1'
    | 'European CME (ECMEC)'
    | 'MOCA Patient Safety'
    | 'Internal Hours'
    | 'Other';
  certificateBlob?: Blob; // Stored locally in IndexedDB
  certificateFileName?: string;
  certificateMime?: string;
  createdAt: string;
  demo?: boolean;
}

// 3. ACADEMIC PORTFOLIO (Attended vs. Delivered)
export interface AcademicActivity {
  id: string;
  direction: 'Attended' | 'Delivered'; // Core distinction
  type:
    | 'Grand Rounds'
    | 'M&M Conference'
    | 'Journal Club'
    | 'Didactic Lecture'
    | 'Board Review'
    | 'Simulation Session'
    | 'Bedside Teaching'
    | 'Other';
  title: string;
  date: string;
  durationHours: number;
  audience?:
    | 'Medical Students'
    | 'Junior Residents'
    | 'Peers'
    | 'Multidisciplinary'
    | 'National/International'
    | '';
  role?: 'Presenter' | 'Moderator' | 'Facilitator' | 'Attendee' | '';
  feedbackScore?: number;
  notes?: string;
  createdAt: string;
  demo?: boolean;
}

// 4. QUALITY IMPROVEMENT (QI) & RESEARCH
export type ScholarlyStatus =
  | 'Idea / Protocol'
  | 'IRB / QI Approval'
  | 'Data Collection'
  | 'Analysis'
  | 'Submitted'
  | 'Presented'
  | 'Published';

export interface ScholarlyProject {
  id: string;
  track:
    | 'QI Initiative'
    | 'Clinical Research'
    | 'Case Report / MCC'
    | 'Curriculum Development';
  title: string;
  role:
    | 'Principal Investigator'
    | 'Co-Investigator'
    | 'QI Lead'
    | 'Team Member';
  status: ScholarlyStatus;
  mentor: string;
  startDate: string;
  completionDate?: string;
  targetJournalOrConference?: string;
  citationOrDoi?: string;
  impactSummary?: string; // e.g., "Reduced OR hypothermia rate by 18%"
  createdAt: string;
  updatedAt: string;
  demo?: boolean;
}

// 5. ROTATIONS, LEAVES & ABA ABSENCE TRACKER
export type PgyLevel = 'PGY-1' | 'CA-1' | 'CA-2' | 'CA-3' | 'Fellow';

export interface RotationBlock {
  id: string;
  pgyLevel: PgyLevel;
  serviceName:
    | 'General OR'
    | 'Cardiac'
    | 'Pediatric'
    | 'Obstetric'
    | 'Neuroanesthesia'
    | 'Regional / Acute Pain'
    | 'Chronic Pain'
    | 'ICU / CCM'
    | 'Preop Clinic'
    | 'PACU'
    | 'Off-Service'
    | 'Other';
  hospitalSite: string;
  startDate: string;
  endDate: string;
  targetCases?: number;
  notes?: string;
  demo?: boolean;
}

export interface LeaveRecord {
  id: string;
  type:
    | 'Annual / Vacation'
    | 'Sick Leave'
    | 'Conference / Educational'
    | 'Parental'
    | 'Emergency / Compassionate'
    | 'Exam Leave';
  startDate: string;
  endDate: string;
  workingDaysCount: number; // Tracks against the strict 60-day ABA 3-year cap
  approvedBy?: string;
  notes?: string;
  demo?: boolean;
}

// 5b. NON-OR / ROTATION CLINICAL ACTIVITIES
export type ClinicalActivityType =
  | 'SICU'
  | 'Acute Pain Rounds'
  | 'Chronic Pain Clinic'
  | 'Preoperative Assessment'
  | 'Obstetric Epidural Follow-up'
  | 'PACU'
  | 'Airway Management'
  | 'Code / Trauma Response'
  | 'Consult'
  | 'Regional Block Rounds'
  | 'Other';

export interface ClinicalActivity {
  id: string;
  date: string;
  type: ClinicalActivityType;
  title: string;
  rotationId?: string;
  hospitalSite: string;
  supervisor: string;
  durationHours: number;
  patientCount?: number;
  notes: string; // de-identified
  tags: string[];
  createdAt: string;
  updatedAt: string;
  demo?: boolean;
}

// 6. ACGME MILESTONES & BOARD EXAMS
export interface MilestoneAssessment {
  id: string;
  date: string;
  pgyLevel: PgyLevel;
  period: 'Mid-Year (Dec)' | 'Year-End (Jun)' | 'Other';
  domainScores: {
    patientCare: number; // 1.0 to 5.0
    medicalKnowledge: number;
    systemsBasedPractice: number;
    practiceBasedLearning: number;
    professionalism: number;
    interpersonalCommunication: number;
  };
  cccFeedback: string;
  actionPlan: string;
  demo?: boolean;
}

export interface BoardExamRecord {
  id: string;
  exam: 'ITE' | 'BASIC' | 'ADVANCED' | 'APPLIED' | 'Other';
  date: string;
  pgyLevel?: PgyLevel;
  score?: number;
  percentile?: number;
  passed?: boolean;
  notes?: string;
  demo?: boolean;
}

// Live timer state (persisted so it survives reload/navigation)
export interface ActiveTimerState {
  id: 'active'; // singleton
  caseDraftId: string;
  startedAt: string; // ISO timestamp
  isRunning: boolean;
  accumulatedMs: number; // ms accumulated when paused
  lastResumedAt?: string;
  milestones: {
    inductionTime?: string;
    surgeryStart?: string;
    surgeryEnd?: string;
  };
}

// Configurable ACGME target (editable in Settings)
export interface AcgmeTargetConfig {
  key: string;
  label: string;
  shortLabel: string;
  target: number;
  description?: string;
}

export type BackupFormat = 'json' | 'encrypted';

export interface AppSettings {
  id: 'settings'; // singleton
  residentName?: string; // optional, stored locally only
  programName?: string;
  pgyLevel?: PgyLevel;
  abaStartDate?: string; // CA-1 start for absence window
  defaultHospitalSite?: string;
  defaultSupervisingAttending?: string;
  privacyMonthOnly: boolean; // store case date as YYYY-MM
  theme: 'dark';
  acgmeTargets?: AcgmeTargetConfig[]; // user-editable; falls back to defaults
  backupFormat?: BackupFormat;
  linkedBackupFolderName?: string; // display-only (actual handle stored in kv table)
}

// Helper: empty ACGME flags
export const emptyAcgmeFlags = (): AcgmeFlags => ({
  pediatricTotal: false,
  pediatricUnder3y: false,
  pediatricUnder3m: false,
  vaginalDelivery: false,
  cesareanSection: false,
  cardiacTotal: false,
  cardiacWithCPB: false,
  majorVessel: false,
  nonCardiacIntrathoracic: false,
  intracerebralTotal: false,
  intracerebralOpenCranium: false,
  complexLifeThreatening: false,
  newPainEvaluation: false,
  trauma: false,
  ambulatory: false,
});

export const newCase = (): AnesthesiaCase => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    date: now.slice(0, 10),
    hospitalSite: '',
    urgency: 'Elective',
    asaStatus: 2,
    isEmergencyE: false,
    ageCategory: '12-64y',
    sex: '',
    bmiCategory: '',
    surgicalSpecialty: 'General',
    procedureName: '',
    acgmeFlags: emptyAcgmeFlags(),
    primaryTechnique: 'GA',
    secondaryTechniques: [],
    airway: { device: 'DL ETT', grade: '', difficultAirwayFlag: false },
    procedures: [],
    timestamps: { totalMinutes: 0, isAfterHours: false },
    complications: [],
    supervisingAttending: '',
    clinicalPearls: '',
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
};
