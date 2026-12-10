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
  ClinicalActivity,
} from '../db/schema';
import { emptyAcgmeFlags } from '../db/schema';
import { uid } from './utils';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}
function monthOffset(monthsAgo: number, day = 15): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  d.setDate(Math.min(day, 28));
  return d.toISOString().slice(0, 10);
}

export async function seedDemoData(): Promise<void> {
  // Guard: don't double-seed if demo data already exists
  const existingDemo = await db.cases.filter((c) => !!c.demo).count();
  if (existingDemo > 0) {
    throw new Error('Demo data is already loaded. Remove demo data first if you want to reload it.');
  }

  const now = new Date().toISOString();

  const rotations: RotationBlock[] = [
    { id: uid(), pgyLevel: 'CA-1', serviceName: 'General OR', hospitalSite: 'University Hospital', startDate: monthOffset(5, 1), endDate: monthOffset(4, 28), targetCases: 60, notes: 'Demo rotation', demo: true },
    { id: uid(), pgyLevel: 'CA-1', serviceName: 'Obstetric', hospitalSite: "Women's Hospital", startDate: monthOffset(4, 1), endDate: monthOffset(3, 28), targetCases: 40, notes: 'Demo rotation', demo: true },
    { id: uid(), pgyLevel: 'CA-1', serviceName: 'Pediatric', hospitalSite: "Children's Hospital", startDate: monthOffset(3, 1), endDate: monthOffset(2, 28), targetCases: 30, notes: 'Demo rotation', demo: true },
    { id: uid(), pgyLevel: 'CA-1', serviceName: 'Cardiac', hospitalSite: 'Heart Center', startDate: monthOffset(2, 1), endDate: monthOffset(1, 28), targetCases: 25, notes: 'Demo rotation', demo: true },
    { id: uid(), pgyLevel: 'CA-1', serviceName: 'Neuroanesthesia', hospitalSite: 'University Hospital', startDate: monthOffset(1, 1), endDate: monthOffset(0, 28), targetCases: 25, notes: 'Demo rotation (current)', demo: true },
  ];

  const [rotGeneral, rotOb, rotPeds, rotCardiac, rotNeuro] = rotations;

  const mkCase = (partial: Partial<AnesthesiaCase>): AnesthesiaCase => {
    const base: AnesthesiaCase = {
      id: uid(),
      date: isoDaysAgo(1),
      hospitalSite: 'University Hospital',
      urgency: 'Elective',
      asaStatus: 2,
      isEmergencyE: false,
      ageCategory: '12-64y',
      sex: '',
      bmiCategory: '',
      surgicalSpecialty: 'General',
      procedureName: 'Demo case',
      acgmeFlags: emptyAcgmeFlags(),
      primaryTechnique: 'GA',
      secondaryTechniques: [],
      airway: { device: 'DL ETT', grade: 'Cormack-Lehane 1', difficultAirwayFlag: false },
      procedures: [],
      timestamps: { totalMinutes: 90, isAfterHours: false },
      complications: [],
      supervisingAttending: 'Dr. Demo',
      clinicalPearls: '',
      tags: ['demo'],
      createdAt: now,
      updatedAt: now,
      demo: true,
    };
    return { ...base, ...partial, acgmeFlags: { ...base.acgmeFlags, ...(partial.acgmeFlags || {}) }, airway: { ...base.airway, ...(partial.airway || {}) }, timestamps: { ...base.timestamps, ...(partial.timestamps || {}) } };
  };

  const cases: AnesthesiaCase[] = [
    mkCase({ date: isoDaysAgo(2), rotationId: rotNeuro.id, surgicalSpecialty: 'Neurosurgery', procedureName: 'Craniotomy for tumor (demo)', primaryTechnique: 'GA', asaStatus: 3, timestamps: { totalMinutes: 310, isAfterHours: false, anesthesiaStart: '07:00', anesthesiaEnd: '12:10' }, acgmeFlags: { ...emptyAcgmeFlags(), intracerebralTotal: true, intracerebralOpenCranium: true }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }, { id: uid(), type: 'CVC - IJ', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(5), rotationId: rotNeuro.id, surgicalSpecialty: 'Neurosurgery', procedureName: 'Lumbar laminectomy (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 185, isAfterHours: false } }),
    mkCase({ date: isoDaysAgo(9), rotationId: rotNeuro.id, surgicalSpecialty: 'Orthopedics', procedureName: 'Spine fusion (demo)', primaryTechnique: 'GA', asaStatus: 3, timestamps: { totalMinutes: 260, isAfterHours: true }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(12), rotationId: rotCardiac.id, surgicalSpecialty: 'Cardiac', procedureName: 'CABG on CPB (demo)', primaryTechnique: 'GA', asaStatus: 4, timestamps: { totalMinutes: 360, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), cardiacTotal: true, cardiacWithCPB: true }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }, { id: uid(), type: 'CVC - IJ', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }, { id: uid(), type: 'TEE - Basic', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(18), rotationId: rotCardiac.id, surgicalSpecialty: 'Cardiac', procedureName: 'Valve replacement (demo)', primaryTechnique: 'GA', asaStatus: 4, timestamps: { totalMinutes: 330, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), cardiacTotal: true, cardiacWithCPB: true }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }, { id: uid(), type: 'CVC - IJ', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(25), rotationId: rotCardiac.id, surgicalSpecialty: 'Vascular', procedureName: 'Carotid endarterectomy (demo)', primaryTechnique: 'GA', asaStatus: 3, timestamps: { totalMinutes: 210, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), majorVessel: true }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(35), rotationId: rotPeds.id, surgicalSpecialty: 'Pediatric', procedureName: 'Inguinal hernia repair (demo)', primaryTechnique: 'GA', asaStatus: 2, ageCategory: '3m-<3y', ageNumeric: 1.5, timestamps: { totalMinutes: 75, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), pediatricTotal: true, pediatricUnder3y: true }, airway: { device: 'LMA / SGA', grade: '', difficultAirwayFlag: false } }),
    mkCase({ date: isoDaysAgo(40), rotationId: rotPeds.id, surgicalSpecialty: 'Pediatric', procedureName: 'Tympanostomy tubes (demo)', primaryTechnique: 'GA', asaStatus: 1, ageCategory: '3-<12y', ageNumeric: 4, timestamps: { totalMinutes: 35, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), pediatricTotal: true }, airway: { device: 'Mask', grade: '', difficultAirwayFlag: false } }),
    mkCase({ date: isoDaysAgo(45), rotationId: rotPeds.id, surgicalSpecialty: 'Pediatric', procedureName: 'Neonatal laparotomy (demo)', primaryTechnique: 'GA', asaStatus: 4, ageCategory: '<3m', ageNumeric: 0.1, timestamps: { totalMinutes: 160, isAfterHours: true }, acgmeFlags: { ...emptyAcgmeFlags(), pediatricTotal: true, pediatricUnder3y: true, pediatricUnder3m: true, complexLifeThreatening: true }, airway: { device: 'DL ETT', grade: '2a', difficultAirwayFlag: false } }),
    mkCase({ date: isoDaysAgo(55), rotationId: rotOb.id, surgicalSpecialty: 'Obstetric', procedureName: 'Cesarean section (demo)', primaryTechnique: 'Spinal', asaStatus: 2, ageCategory: '12-64y', timestamps: { totalMinutes: 85, isAfterHours: true }, acgmeFlags: { ...emptyAcgmeFlags(), cesareanSection: true }, airway: { device: 'None', grade: '', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'Spinal', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(58), rotationId: rotOb.id, surgicalSpecialty: 'Obstetric', procedureName: 'Labor epidural (demo)', primaryTechnique: 'Epidural', asaStatus: 2, ageCategory: '12-64y', timestamps: { totalMinutes: 40, isAfterHours: true }, acgmeFlags: { ...emptyAcgmeFlags(), newPainEvaluation: true }, airway: { device: 'None', grade: '', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'Epidural - Labor', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(62), rotationId: rotOb.id, surgicalSpecialty: 'Obstetric', procedureName: 'Vaginal delivery analgesia (demo)', primaryTechnique: 'Epidural', asaStatus: 2, ageCategory: '12-64y', timestamps: { totalMinutes: 55, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), vaginalDelivery: true, newPainEvaluation: true }, airway: { device: 'None', grade: '', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'Epidural - Labor', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(70), rotationId: rotGeneral.id, surgicalSpecialty: 'General', procedureName: 'Laparoscopic cholecystectomy (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 95, isAfterHours: false } }),
    mkCase({ date: isoDaysAgo(75), rotationId: rotGeneral.id, surgicalSpecialty: 'Orthopedics', procedureName: 'Total knee arthroplasty (demo)', primaryTechnique: 'Combined', secondaryTechniques: ['GA', 'PNB'], asaStatus: 3, ageCategory: '>=65y', timestamps: { totalMinutes: 140, isAfterHours: false }, airway: { device: 'LMA / SGA', grade: '', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'PNB - Single', blockName: 'Adductor canal', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(80), rotationId: rotGeneral.id, surgicalSpecialty: 'Thoracic', procedureName: 'VATS lobectomy (demo)', primaryTechnique: 'GA', asaStatus: 3, timestamps: { totalMinutes: 220, isAfterHours: false }, acgmeFlags: { ...emptyAcgmeFlags(), nonCardiacIntrathoracic: true }, airway: { device: 'DLT / Bronchial Blocker', grade: 'Cormack-Lehane 1', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'Arterial Line', ultrasoundGuided: true, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(90), rotationId: rotGeneral.id, surgicalSpecialty: 'ENT', procedureName: 'Thyroidectomy (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 130, isAfterHours: false } }),
    mkCase({ date: isoDaysAgo(100), rotationId: rotGeneral.id, surgicalSpecialty: 'General', procedureName: 'Laparoscopic appendectomy (demo)', primaryTechnique: 'GA', asaStatus: 2, urgency: 'Urgent', timestamps: { totalMinutes: 80, isAfterHours: true } }),
    mkCase({ date: isoDaysAgo(110), rotationId: rotGeneral.id, surgicalSpecialty: 'Urology', procedureName: 'TURP (demo)', primaryTechnique: 'Spinal', asaStatus: 3, ageCategory: '>=65y', timestamps: { totalMinutes: 75, isAfterHours: false }, airway: { device: 'None', grade: '', difficultAirwayFlag: false }, procedures: [{ id: uid(), type: 'Spinal', ultrasoundGuided: false, supervisionRole: 'Performed', successful: true }] }),
    mkCase({ date: isoDaysAgo(130), surgicalSpecialty: 'GI / Endoscopy', procedureName: 'EGD/colonoscopy (demo)', primaryTechnique: 'MAC', asaStatus: 2, timestamps: { totalMinutes: 45, isAfterHours: false }, airway: { device: 'Mask', grade: '', difficultAirwayFlag: false } }),
    mkCase({ date: isoDaysAgo(150), surgicalSpecialty: 'General', procedureName: 'Open inguinal hernia repair (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 85, isAfterHours: false } }),
  ];

  // A few more cases spread over earlier months for chart shape
  for (let m = 6; m <= 10; m++) {
    cases.push(mkCase({ date: monthOffset(m, 6), surgicalSpecialty: 'General', procedureName: 'General OR case (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 100, isAfterHours: false } }));
    cases.push(mkCase({ date: monthOffset(m, 18), surgicalSpecialty: 'Orthopedics', procedureName: 'Orthopedic case (demo)', primaryTechnique: 'GA', asaStatus: 2, timestamps: { totalMinutes: 120, isAfterHours: m % 2 === 0 } }));
  }

  const cpd: CpdCourseRecord[] = [
    { id: uid(), title: 'ACLS Renewal (Demo)', provider: 'AHA', category: 'Life Support (ACLS/PALS/BLS)', dateCompleted: isoDaysAgo(120), expiryDate: monthOffset(-10, 1), credits: 8, creditType: 'AMA PRA Cat 1', createdAt: now, demo: true },
    { id: uid(), title: 'Airway Management Workshop (Demo)', provider: 'Institution', category: 'Workshop', dateCompleted: isoDaysAgo(60), credits: 4, creditType: 'Internal Hours', createdAt: now, demo: true },
    { id: uid(), title: 'Regional Anesthesia CME (Demo)', provider: 'NYSORA', category: 'CME', dateCompleted: isoDaysAgo(30), credits: 2, creditType: 'AMA PRA Cat 1', createdAt: now, demo: true },
  ];

  const academics: AcademicActivity[] = [
    { id: uid(), direction: 'Attended', type: 'Grand Rounds', title: 'Perioperative hypotension (Demo)', date: isoDaysAgo(14), durationHours: 1, role: 'Attendee', audience: 'Peers', createdAt: now, demo: true },
    { id: uid(), direction: 'Attended', type: 'M&M Conference', title: 'Airway complication review (Demo)', date: isoDaysAgo(28), durationHours: 1, role: 'Attendee', audience: 'Multidisciplinary', createdAt: now, demo: true },
    { id: uid(), direction: 'Delivered', type: 'Didactic Lecture', title: 'Ultrasound-guided IV access (Demo)', date: isoDaysAgo(21), durationHours: 1, role: 'Presenter', audience: 'Medical Students', createdAt: now, demo: true },
  ];

  const scholarly: ScholarlyProject[] = [
    { id: uid(), track: 'QI Initiative', title: 'OR hypothermia prevention bundle (Demo)', role: 'QI Lead', status: 'Data Collection', mentor: 'Dr. Demo Mentor', startDate: monthOffset(4, 1), impactSummary: 'Demo project: reduce postoperative hypothermia rate.', createdAt: now, updatedAt: now, demo: true },
  ];

  const leaves: LeaveRecord[] = [
    { id: uid(), type: 'Annual / Vacation', startDate: monthOffset(3, 10), endDate: monthOffset(3, 14), workingDaysCount: 5, notes: 'Demo leave', demo: true },
    { id: uid(), type: 'Conference / Educational', startDate: monthOffset(2, 5), endDate: monthOffset(2, 6), workingDaysCount: 2, notes: 'Demo leave', demo: true },
  ];

  const milestones: MilestoneAssessment[] = [
    { id: uid(), date: monthOffset(5, 15), pgyLevel: 'CA-1', period: 'Mid-Year (Dec)', domainScores: { patientCare: 2.0, medicalKnowledge: 2.0, systemsBasedPractice: 2.0, practiceBasedLearning: 2.0, professionalism: 2.5, interpersonalCommunication: 2.5 }, cccFeedback: 'Demo milestone: solid start.', actionPlan: 'Focus on line placement and regional exposure.', demo: true },
  ];

  const boardExams: BoardExamRecord[] = [
    { id: uid(), exam: 'ITE', date: monthOffset(4, 10), pgyLevel: 'CA-1', score: 32, percentile: 55, notes: 'Demo ITE result', demo: true },
  ];

  const activities: ClinicalActivity[] = [
    { id: uid(), date: isoDaysAgo(3), type: 'SICU', title: 'SICU day shift (demo)', rotationId: rotGeneral.id, hospitalSite: 'University Hospital', supervisor: 'Dr. Demo', durationHours: 10, patientCount: 8, notes: 'Ventilator rounds, sedation weaning plans (de-identified).', tags: ['demo'], createdAt: now, updatedAt: now, demo: true },
    { id: uid(), date: isoDaysAgo(6), type: 'Acute Pain Rounds', title: 'Acute pain service rounds (demo)', rotationId: rotGeneral.id, hospitalSite: 'University Hospital', supervisor: 'Dr. Demo', durationHours: 4, patientCount: 12, notes: 'Post-op epidural/PCA checks, block follow-ups.', tags: ['demo'], createdAt: now, updatedAt: now, demo: true },
    { id: uid(), date: isoDaysAgo(10), type: 'Preoperative Assessment', title: 'Preop clinic (demo)', rotationId: rotGeneral.id, hospitalSite: 'Preop Clinic', supervisor: 'Dr. Demo', durationHours: 6, patientCount: 9, notes: 'Pre-op evaluations and optimization plans.', tags: ['demo'], createdAt: now, updatedAt: now, demo: true },
    { id: uid(), date: isoDaysAgo(20), type: 'Chronic Pain Clinic', title: 'Chronic pain clinic (demo)', hospitalSite: 'Pain Clinic', supervisor: 'Dr. Demo', durationHours: 8, patientCount: 10, notes: 'Multimodal chronic pain evaluations.', tags: ['demo'], createdAt: now, updatedAt: now, demo: true },
    { id: uid(), date: isoDaysAgo(32), type: 'Obstetric Epidural Follow-up', title: 'OB epidural follow-up (demo)', rotationId: rotOb.id, hospitalSite: "Women's Hospital", supervisor: 'Dr. Demo', durationHours: 2, patientCount: 6, notes: 'Postpartum epidural checks and satisfaction/complication screen.', tags: ['demo'], createdAt: now, updatedAt: now, demo: true },
  ];

  await db.transaction('rw', [db.cases, db.cpd, db.academics, db.scholarly, db.rotations, db.leaves, db.milestones, db.boardExams, db.activities], async () => {
    await db.rotations.bulkPut(rotations);
    await db.cases.bulkPut(cases);
    await db.cpd.bulkPut(cpd);
    await db.academics.bulkPut(academics);
    await db.scholarly.bulkPut(scholarly);
    await db.leaves.bulkPut(leaves);
    await db.milestones.bulkPut(milestones);
    await db.boardExams.bulkPut(boardExams);
    await db.activities.bulkPut(activities);
  });
}

export async function removeDemoData(): Promise<number> {
  let removed = 0;
  await db.transaction('rw', [db.cases, db.cpd, db.academics, db.scholarly, db.rotations, db.leaves, db.milestones, db.boardExams, db.activities], async () => {
    const tables = [db.cases, db.cpd, db.academics, db.scholarly, db.rotations, db.leaves, db.milestones, db.boardExams, db.activities] as const;
    for (const table of tables) {
      const demoIds = (await (table as any).filter((r: any) => !!r.demo).primaryKeys()) as string[];
      if (demoIds.length) {
        await (table as any).bulkDelete(demoIds);
        removed += demoIds.length;
      }
    }
  });
  return removed;
}

export async function hasDemoData(): Promise<boolean> {
  const c = await db.cases.filter((x) => !!x.demo).count();
  if (c > 0) return true;
  const r = await db.rotations.filter((x) => !!x.demo).count();
  return r > 0;
}
