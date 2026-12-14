export type Role = 'OPD' | 'Nurse' | 'Doctor' | 'Technician' | 'Admin' | 'Quality' | 'Patient';
export type Status = 'READY' | 'IN-SESSION' | 'HOLD' | 'PENDING VERIFICATION' | 'MAINTENANCE';

export interface Machine {
  id: number;
  pool: string;
  bay: string;
  status: Status;
  asset?: string;
  serial?: string;
  model?: string;
  technician?: string;
  nurse?: string;
  pgDoctor?: string;
  jrDoctor?: string;
  adminLocked?: boolean;
  lockReason?: string;
  cleaningRequired?: boolean;
  maintenanceLastDate?: string;
  maintenanceCycle?: string;
  maintenanceNextDueDate?: string;
  maintenanceApprovedBy?: string;
  maintenanceApprovedAt?: string;
  maintenanceNotes?: string;
  wcLocked?: boolean;
  preWcStatus?: Status;
}

export interface Booking {
  id: string;
  date: string;
  shift: string;
  machine: number;
  patient: string;
  status?: 'Pending reports' | 'Confirmed' | 'Completed';
  dialyzer?: string;
  duration?: number;
}

export interface PhotoRecord {
  source: 'camera' | 'file';
  capturedAt?: string;
  receivedAt: string;
  filename?: string;
  mime?: string;
  size?: number;
}

export interface Evidence {
  photo: string;
  internalPhoto: string;
  environmentPhoto: string;
  run: string;
  cycle: string;
  photoRecords?: Record<string, PhotoRecord>;
  submittedAt?: string;
  sessionId?: string;
  cleanedById?: string;
  cleanedByName?: string;
}

export interface Log {
  time: string;
  user: string;
  action: string;
  detail: string;
}

export interface IntakeSubmission {
  pathway: 'OPD' | 'IP' | 'Emergency';
  uhid: string;
  patient: string;
  date: string;
  shift: string;
  pool: string;
  missing?: string[];
  pending?: boolean;
}

export interface PatientTimelineSelection {
  name: string;
  id: string;
  status: string;
}

export interface AttentionRow {
  id: string;
  name: string;
  type: string;
  schedule: string;
  missing: string;
  status: string;
}

export interface PortalUser {
  mobile?: string;
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  shift: string;
  status: 'Active' | 'Inactive';
  created: string;
}

export interface MachineAccessRequest {
  id: string;
  machine: number;
  action: 'Lock' | 'Unlock';
  reason: string;
  createdAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface PatientReport {
  orderId?: string;
  previousOrderId?: string;
  sessionId?: string;
  id: string;
  group: 'Doctor' | 'Nurse' | 'OPD';
  test: string;
  prescribedBy: string;
  filename: string;
  mime: string;
  uploaded: string;
  data: string;
}

export interface HistoryPerson {
  name: string;
  role: string;
  id: string;
  department: string;
}

export interface HistoryPhoto {
  id: string;
  name: string;
  src: string;
}

export interface HistoryEvent {
  title: string;
  actor: HistoryPerson;
  description: string;
  at?: string;
  legacyTime?: string;
  from?: string;
  to?: string;
  phase: 'completed' | 'current' | 'pending';
  photos?: HistoryPhoto[];
}

export interface WorkHistoryRecord {
  id: string;
  title: string;
  description: string;
  raisedBy: HistoryPerson;
  machine: string;
  priority: string;
  status: string;
  category: string;
  events: HistoryEvent[];
  demo: boolean;
}

export interface CleaningQueryPhoto {
  id: string;
  name: string;
  data: string;
}

export type CleaningQueryAction =
  | 'Comment'
  | 'Resubmitted'
  | 'Resubmission revoked'
  | 'Returned for correction'
  | 'Complaint revoked'
  | 'Revoked by technician';

export interface QueryPerson {
  id: string;
  name: string;
  role: Role;
}

export interface QueryMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  body: string;
  createdAt: string;
  photos?: CleaningQueryPhoto[];
  cleaningAction?: string;
}

export interface StaffQuery {
  id: string;
  subject: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  recipientId: string;
  recipientName: string;
  recipientRole: Role;
  messages: QueryMessage[];
  readBy: Record<string, number>;
  cleaning?: {
    machineId: number;
    bay: string;
    status: 'Awaiting correction' | 'Resubmitted' | 'Verified' | 'Revoked';
  };
}

export interface QueryNotice {
  id: string;
  text: string;
  time: string;
  unread: boolean;
}

export interface ClinicalUpload {
  name: string;
  data: string;
  mime: string;
  orderId?: string;
  previousOrderId?: string;
}

export interface ClinicalVitals {
  bp: string;
  pulse: string;
  spo2: string;
  dry: string;
  arrival: string;
  temperature?: string;
  rr?: string;
}

export interface OutsideDialysisRow {
  centre: string;
  dates: string;
  sessions: string;
  access: string;
  recordAvailable: 'Yes' | 'No' | 'Pending' | '';
}

export interface ExposureHistoryRow {
  category: string;
  dateFacility: string;
  source: string;
}

export interface IntradialyticObservationRow {
  time: string;
  bp: string;
  pr: string;
  rr: string;
  spo2: string;
}

export interface MedicationAdminRow {
  time: string;
  medicineDose: string;
  routeOrderRef: string;
  administeredBy: string;
}

export interface ComplicationEscalationRow {
  eventTime: string;
  responseContactTime: string;
  doctorInstructionOutcome: string;
}

export interface DischargeCriterionRow {
  key: string;
  label: string;
  met: 'Yes' | 'No' | '';
  actuals: string;
}

export interface AttendanceDeviationRow {
  scheduledDateTime: string;
  attendanceSession: string;
  reasonContacted: string;
  medicalDecisionDate: string;
}

export interface CapaLinkageRow {
  reference: string;
  actionDueDate: string;
  owner: string;
  closureEvidence: string;
}

export interface NurseFormData {
  status: 'draft' | 'submitted';
  lastSavedAt?: string;
  submittedAt?: string;
  submittedBy?: string;
  flagged?: boolean;
  flagComment?: string;
  flaggedAt?: string;
  // Section 2: A1–A2 Identification & Baseline Profile (OPD / Nurse / Doctor)
  dialysisType: 'Maintenance' | 'Acute' | 'Temporary' | '';
  dialysisVintage?: string;
  nextScheduledReview?: string;
  referringFacility: string;
  firstDialysisDate: string;
  primaryRenalDiagnosis: string;
  ckdStage: string;
  comorbidities: string;
  otherComorbidities: string;
  allergies: string;
  residualUrineOutput: string;
  usualDryWeight?: string;
  mobilityFallRisk: string;
  painAssessment?: string;
  nutritionConcerns: string;
  transplantHistory: string;
  pdHistory: string;
  clinicalPriorities?: string;
  a1a2UpdatedBy?: string;
  a1a2UpdatedAt?: string;
  // Section 3: A3–A5 Dialysis History, Exposure & Vascular Access Master (Doctor)
  outsideDialysis: OutsideDialysisRow[];
  exposureHistory: ExposureHistoryRow[];
  accessType: string;
  accessLocation?: string;
  accessSide: 'Right' | 'Left' | '';
  anatomicalSite: string;
  accessCreationDate: string;
  lastAccessAssessmentDate: string;
  accessThrillBruit: string;
  priorAccessEvents: string;
  a3a5UpdatedBy?: string;
  a3a5UpdatedAt?: string;
  // Section 4: Pre-Dialysis Nursing Assessment (Nurse)
  senderName: string;
  senderRelation: string;
  senderContact: string;
  preDialysisAccessCheck: string;
  painScoreSiteOnset: string;
  fallRiskScreening?: string;
  symptoms: string;
  abnormalLabs: string;
  currentHcv?: string;
  currentHbv?: string;
  precautionsAdvisoryRef?: string;
  pendingInfectionScreen: string;
  nextDueDate: string;
  hiccFollowUpDue: string;
  preDialysisUpdatedBy?: string;
  preDialysisUpdatedAt?: string;
  // Section 5: Intradialytic (Tech observations; Nurse meds; Nurse & Tech complications)
  intradialyticRows: IntradialyticObservationRow[];
  intradialyticUpdatedBy?: string;
  intradialyticUpdatedAt?: string;
  medicationRows: MedicationAdminRow[];
  medicationsUpdatedBy?: string;
  medicationsUpdatedAt?: string;
  complicationRows: ComplicationEscalationRow[];
  complicationsUpdatedBy?: string;
  complicationsUpdatedAt?: string;
  // Section 6: Post-Dialysis Assessment, Disposition & Discharge Criteria (Nurse)
  hdFinished: string;
  actualDuration: string;
  postWeight: string;
  ufTargetVsAchieved: string;
  ufDifferenceOver15?: 'Yes' | 'No' | '';
  postBp: string;
  postPr: string;
  postTemp: string;
  postRr: string;
  postSpo2: string;
  accessHaemostasis: string;
  complicationResolved: 'Y' | 'N' | 'NA' | '';
  medicalReviewRequired: 'Y' | 'N' | '';
  clinicallyStable: 'Y' | 'N' | '';
  dischargeDecision: string;
  postPendingTests: string;
  postHcv?: string;
  nextHdDate?: string;
  nextHdInstructions: string;
  patientAdvice: string;
  dischargeCriteria: DischargeCriterionRow[];
  postDialysisUpdatedBy?: string;
  postDialysisUpdatedAt?: string;
  // Section 7: E1 (Nurse), E2 (Doctor), E3 (Nurse/Quality)
  e1Checks?: TechnicianItemCheckRow[];
  e1UpdatedBy?: string;
  e1UpdatedAt?: string;
  attendanceDeviations: AttendanceDeviationRow[];
  e2UpdatedBy?: string;
  e2UpdatedAt?: string;
  capaLinkage: CapaLinkageRow[];
  e3UpdatedBy?: string;
  e3UpdatedAt?: string;
  editRequest?: FormEditRequest;
}

export interface FormEditRequest {
  status: 'pending' | 'approved' | 'rejected';
  reason: string;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export type DoctorShiftCode = 'M' | 'A' | 'E';

export interface DoctorComplicationRecordRow {
  dateAndDetails: string;
  accessEventIntervention: string;
  clinicianOutcome: string;
}

export interface DoctorPrescriptionChangeRow {
  changeDateTime: string;
  parameter: string;
  indication: string;
  newOrder: string;
  authorizedPrescriberRegNo: string;
}

export interface DoctorHcvChronologyRow {
  id: string;
  specimenDate: string;
  antiHcvAssayResult: string;
  rnaResultIuMlLod: string;
  alt: string;
  labReportId: string;
  source: 'LIS' | 'Doctor';
}

export interface DoctorHisLisSnapshot {
  uhid: string;
  found: boolean;
  hisFields: { label: string; value: string }[];
  sessionFields: { label: string; value: string }[];
  lisFields: { label: string; value: string }[];
  hcvRecords: DoctorHcvChronologyRow[];
}

export interface DoctorHcvAcquisitionSummary {
  lastAntiHcvNegDate: string;
  lastRnaNegDate: string;
  firstAntibodyPosDate: string;
  firstRnaDetectableDate: string;
  repeatSampleReport: string;
  acquisitionIntervalAssessment: string;
}

export interface DoctorSuspectedInfectionReferral {
  triggerDateResultClinician: string;
  patientInformedDateStaff: string;
  hiccReferralIdDate: string;
  externalExposureReviewDate: string;
  sequencingRef: string;
  attributionAssessment: string;
}

export interface DoctorViralInterventions {
  hbvVaccineDoses: string;
  hivTreatment: string;
  previousHcvTreatmentSvr12: string;
}

export interface DoctorSpecialInfectionControl {
  specialistAdviceDate: string;
  patientPlacement: string;
  reference: string;
  machineAllocationPlan: string;
  hiccApproval: string;
  plannedReassessment: string;
  approvalDate: string;
  reviewDate: string;
}

export interface DoctorFormData {
  status: 'draft' | 'submitted';
  lastSavedAt?: string;
  submittedAt?: string;
  submittedBy?: string;
  doctorUpdatedBy?: string;
  doctorUpdatedAt?: string;
  uhidFetched?: string;
  // Section A: Patient-Level CAPA Linkage
  capaLinkage: CapaLinkageRow[];
  // Section B: Date of Complication & Details
  complicationRecords: DoctorComplicationRecordRow[];
  // Section C: Patient-specific access precautions / planned intervention (A6-A8)
  prescriptionFirstIssued: string;
  reviewedDate: string;
  frequencyDays: string;
  nextHdDate?: string;
  assignedShift: DoctorShiftCode[];
  modality: string;
  membrane: string;
  dialyserSpecification: string;
  sessionDurationMin: string;
  qbQd: string;
  targetDryWeightUfPlan: string;
  dialysateComposition: string;
  dialysateTemperature: string;
  anticoagulationAgentDose: string;
  regularMedicinesDoseFrequency: string;
  // Section D: Prescription Change / Modification Records
  prescriptionChanges: DoctorPrescriptionChangeRow[];
  // Section E: HCV Chronology, Acquisition & Viral / Infection Control (A7a-A8)
  hcvChronology: DoctorHcvChronologyRow[];
  hcvAcquisitionSummary?: DoctorHcvAcquisitionSummary;
  suspectedInfectionReferral?: DoctorSuspectedInfectionReferral;
  viralInterventions?: DoctorViralInterventions;
  specialInfectionControl?: DoctorSpecialInfectionControl;
  // Subsection D3: Infectious disease / infection-control specialist advisory
  d3ReviewDate: string;
  d3FindingsInfectionStatus: string;
  d3SpecificInstructionNextDue: string;
  d3SpecialistNameSignature: string;
}

export interface TechnicianItemCheckRow {
  key: string;
  label: string;
  performedDate: string;
  responsibleStaffOutcome: string;
  outcome?: string;
  signature?: string;
  performedDateAuto?: boolean;
}

export type TechnicianCheckResult = 'Y' | 'N' | 'NA' | '';

export interface TechnicianPreUseCheckRow {
  key: string;
  label: string;
  result: TechnicianCheckResult;
  timeException: string;
}

export interface TechnicianTurnoverSnapshot {
  machineAssetStation: string;
  afterUseCleaningLogId: string;
  internalDisinfectionCycleLogId: string;
  releaseStatus: 'Cleared' | 'HOLD' | '';
  holdReason: string;
  completedSessionId: string;
  externalDisinfectionTime: string;
  scheduledDeepCleanDueDate: string;
  verifierName: string;
  verifierSign: string;
  clearanceDateTime: string;
}

export interface TechnicianAutoFetchSnapshot {
  hisLis: DoctorHisLisSnapshot;
  hbvCounsellingPerformedDate: string;
  previousCleaningLogSummary: string;
  turnover: TechnicianTurnoverSnapshot;
}

export interface TechnicianFormData {
  status: 'draft' | 'submitted';
  lastSavedAt?: string;
  submittedAt?: string;
  submittedBy?: string;
  equipmentUpdatedBy?: string;
  equipmentUpdatedAt?: string;
  preUseUpdatedBy?: string;
  preUseUpdatedAt?: string;
  uhidFetched?: string;
  // Section A: 8-row Item / check table
  itemChecks: TechnicianItemCheckRow[];
  // Section B: Prescribed treatment and equipment by technician
  dialysisNo: string;
  dialyserId: string;
  dialysateK: string;
  dialysateNa: string;
  dialysateBicarbonate: string;
  ufGoal: string;
  heparinAgent: string;
  heparinOrder: string;
  heparinDose: string;
  dialyserSingleUse: boolean;
  dialysisDuration: string;
  qb: string;
  qd: string;
  acidConcentrateType: string;
  temp: string;
  conductivity: string;
  needleGauge: string;
  catheter: string;
  // Section C: Technical and infection-control pre-use verification (7 fixed checks)
  preUseChecks: TechnicianPreUseCheckRow[];
  // Section D: Machine turnover — linked technical record (AUTOFETCH snapshot)
  turnover?: TechnicianTurnoverSnapshot;
  editRequest?: FormEditRequest;
}

export interface PrescribedMedication {
  name: string;
  checked: boolean;
  custom?: boolean;
}

export interface ClinicalRecord {
  id: string;
  name: string;
  age: number;
  sex: string;
  blood: string;
  phone: string;
  diagnosis: string;
  attender?: string;
  attenderName?: string;
  doctor?: string;
  complication?: string;
  criticalAlert?: string;
  criticalAlertApplicable?: boolean;
  criticalAlertUpdatedAt?: string;
  alertPriority?: 'warning' | 'critical';
  pathway?: 'OPD' | 'IP' | 'Emergency';
  screeningReviewed?: boolean;
  address?: string;
  ward?: string;
  bed?: string;
  admissionDate?: string;
  resuscitationBay?: string;
  uhid?: string;
  fluidGoal?: string;
  status: 'New Consultation' | 'Awaiting Reports' | 'Reports Uploaded' | 'Pending Schedule' | 'Scheduled' | 'In Session' | 'Completed';
  prescribed: string[];
  uploads: Record<string, ClinicalUpload>;
  other: string;
  pool: string;
  note: string;
  access: string;
  accessLocation?: string;
  customReports?: string[];
  prescriptionNote?: string;
  intakeAt?: string;
  requestedAt?: string;
  reportsSubmittedAt?: string;
  vitals: ClinicalVitals | null;
  vitalsSource?: 'Doctor' | 'Nurse' | 'Demo';
  vitalsRecordedAt?: string;
  screening: Record<string, string>;
  schedule?: string;
  assignedMachineId?: number;
  assignedShift?: 'MR' | 'AF' | 'EV';
  scheduledAt?: string;
  sessionId?: string;
  clearedWithPendingReports?: boolean;
  clearedAt?: string;
  dialysisStartedAt?: string;
  dialysisFinishedAt?: string;
  completedAt?: string;
  prescribedMedications?: PrescribedMedication[];
  nurseForm?: NurseFormData;
  doctorForm?: DoctorFormData;
  technicianForm?: TechnicianFormData;
}

export interface IntakeSlot {
  date: string;
  shift: string;
  machine: string;
}

export interface PatientProfile {
  name: string;
  uhid: string;
  age: number;
  sex: string;
  blood: string;
  pool: string;
  diagnosis: string;
  access: string;
  dry: number;
  arrival: number;
  bp: string;
  pulse: number;
  spo2: number;
  potassium: number;
  hb: number;
  phone: string;
  exposure: string;
  schedule: string;
  last: string;
}

export interface SOPConfig {
  thermal: string;
  chemical: string;
  disinfectant: string;
  contact: number;
  photos: boolean;
  duration: number;
  distinct: boolean;
}

export const ROLES: Role[] = ['OPD', 'Nurse', 'Doctor', 'Technician', 'Admin', 'Quality', 'Patient'];
export const roleLabel = (role: string | null | undefined) => role || '';

export const NAVIGATION: Record<Role, [string, string][]> = {
  Admin: [
    ['Dashboard', 'calendar'],
    ['Analytics', 'grid'],
    ['Machine Floor', 'machine'],
    ['Patients', 'users'],
    ['Users', 'users'],
    ['Queries', 'log'],
    ['Audit Logs', 'log'],
    ['Settings', 'settings'],
  ],
  Quality: [
    ['Dashboard', 'calendar'],
    ['Analytics', 'chart'],
    ['Cleaning Verification', 'shield'],
    ['Patient Profiles', 'users'],
  ],
  OPD: [
    ['Dashboard', 'calendar'],
    ['Patients queue', 'grid'],
    ['All Patients', 'users'],
    ['Queries', 'log'],
  ],
  Nurse: [
    ['Dashboard', 'calendar'],
    ['Patient queue', 'grid'],
    ['All Patients', 'users'],
    ['Queries', 'log'],
  ],
  Doctor: [
    ['Dashboard', 'calendar'],
    ['Patients queue', 'grid'],
    ['Cleaning Verification', 'shield'],
    ['Patient Profiles', 'users'],
    ['Queries', 'log'],
  ],
  Technician: [
    ['Dashboard', 'calendar'],
    ['Patient queue', 'grid'],
    ['Dialysis queue', 'machine'],
    ['Cleaning Submission', 'shield'],
    ['Queries', 'log'],
  ],
  Patient: [
    ['My Passport', 'shield'],
    ['Scheduled Dialysis', 'calendar'],
    ['Pending Test', 'heart'],
    ['History', 'clock'],
  ],
};

export const PATIENTS = ['R. Krishnan', 'M. Lakshmi', 'S. Kumar', 'A. Fathima'];
export const MACHINE_GROUP_NAMES = ['Positive', 'Negative', 'Bridge'] as const;

export function machinePoolName(pool: string): string {
  if (['HCV', 'HBV', 'HCV Pool PC', 'HBV Isolation PB', 'Positive'].includes(pool)) return 'Positive';
  if (['Negative', 'Negative Reserve', 'Negative Pool N'].includes(pool)) return 'Negative';
  if (['Bridging', 'Screening', 'Transplant Reserve', 'Isolation Group S', 'Bridge'].includes(pool)) return 'Bridge';
  return pool;
}

export function machinePoolText(text: string): string {
  return text
    .replace(/Negative Pool N|Routine HCV-Negative|Routine Negative|Negative-Area Emergency Reserve|Negative Reserve/gi, 'Negative')
    .replace(/HCV Pool PC|HBV Isolation PB|Confirmed HCV-Positive|HBsAg-Positive \(Hepatitis B\)|HCV-Positive|HBV Isolation/gi, 'Positive')
    .replace(/Emergency Isolation Group S|Isolation Group S|ED Screening \/ Unscreened|ED Screening|Renal Transplant Reserve|Transplant Reserve|Seroreverted \/ Bridging|Bridging/gi, 'Bridge')
    .replace(/\b(?:HCV|HBV) pool\b|\bpool (?:PC|PB)\b/gi, 'Positive')
    .replace(/\bPool N\b/gi, 'Negative')
    .replace(/\bGroup S\b/gi, 'Bridge');
}

export const PATIENT_PROFILES: PatientProfile[] = [
  {
    name: PATIENTS[0], uhid: '2563-1024', age: 58, sex: 'Male', blood: 'O+', pool: 'Negative',
    diagnosis: 'CKD stage 5 · Diabetic nephropathy', access: 'Left forearm AV fistula', dry: 64.5, arrival: 67,
    bp: '128/82', pulse: 76, spo2: 98, potassium: 4.6, hb: 10.8, phone: '9876543210',
    exposure: 'No outside dialysis or transfusion reported', schedule: 'Monday / Wednesday / Friday', last: '24 Nov 2025',
  },
  {
    name: PATIENTS[1], uhid: '2563-1025', age: 46, sex: 'Female', blood: 'B+', pool: 'Negative',
    diagnosis: 'CKD stage 5 · Hypertensive nephropathy', access: 'Right internal jugular Permcath', dry: 58, arrival: 60.1,
    bp: '132/84', pulse: 80, spo2: 99, potassium: 4.3, hb: 10.2, phone: 'Not provided',
    exposure: 'Outside dialysis reported · No transfusion', schedule: 'Tuesday / Thursday / Saturday', last: '25 Nov 2025',
  },
  {
    name: PATIENTS[2], uhid: '2563-1026', age: 62, sex: 'Male', blood: 'A+', pool: 'HCV',
    diagnosis: 'CKD stage 5 · Chronic glomerulonephritis', access: 'Left upper arm AV fistula', dry: 71, arrival: 73.8,
    bp: '140/86', pulse: 78, spo2: 97, potassium: 4.9, hb: 9.8, phone: 'Not provided',
    exposure: 'Outside dialysis and prior transfusion reported', schedule: 'Monday / Wednesday / Friday', last: '24 Nov 2025',
  },
  {
    name: PATIENTS[3], uhid: '2563-1027', age: 51, sex: 'Female', blood: 'AB+', pool: 'HBV',
    diagnosis: 'CKD stage 5 · Diabetic nephropathy', access: 'Right forearm AV fistula', dry: 55.5, arrival: 57.4,
    bp: '126/78', pulse: 74, spo2: 98, potassium: 4.5, hb: 10.5, phone: 'Not provided',
    exposure: 'No outside dialysis · Prior transfusion reported', schedule: 'Tuesday / Thursday / Saturday', last: '25 Nov 2025',
  },
];

export const MACHINE_CATEGORIES = [
  { key: 'Negative', label: 'Negative', short: 'Negative', code: 'N', ids: Array.from({ length: 13 }, (_, i) => i + 1), purpose: 'Virus-free maintenance patients' },
  { key: 'Negative Reserve', label: 'Negative', short: 'Negative', code: 'N / Reserve', ids: [14], purpose: 'Crash / emergency dialysis for negative patients' },
  { key: 'HCV', label: 'Positive', short: 'Positive', code: 'PC', ids: [15, 16, 17, 18, 20], purpose: 'Dedicated Hepatitis C machines' },
  { key: 'HBV', label: 'Positive', short: 'Positive', code: 'PB', ids: [19], purpose: 'Machine 19 · Strict isolation' },
  { key: 'Bridging', label: 'Bridge', short: 'Bridge', code: 'B', ids: [21, 22, 23], purpose: 'Patients transitioning or with resolved infection' },
  { key: 'Screening', label: 'Bridge', short: 'Bridge', code: 'S', ids: [24, 25], purpose: 'Emergency / acute screening pool' },
  { key: 'Transplant Reserve', label: 'Bridge', short: 'Bridge', code: 'RTX', ids: [26, 27], purpose: 'Transplant reserve pool' },
];

export const categoryForMachine = (id: number) => MACHINE_CATEGORIES.find(c => c.ids.includes(id)) || MACHINE_CATEGORIES[0];
export const categoryForPool = (pool: string) => MACHINE_CATEGORIES.find(c => c.key === pool) || MACHINE_CATEGORIES[0];

export function createSessionId(uhid: string, machine: Pick<Machine, 'id' | 'asset' | 'pool'>, date: string, shift: string, sequence: number): string {
  const four = (value: string) => value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(-4).padStart(4, '0');
  const asset = machine.asset || `HD${String(machine.id).padStart(2, '0')}`;
  const group = categoryForPool(machine.pool).code.split(' ')[0];
  const day = `${date.slice(8, 10)}${date.slice(5, 7)}${date.slice(2, 4)}`;
  return `${four(uhid)}-${four(asset)}-${group}-${day}-${shift}-${String(sequence).padStart(4, '0')}`;
}

export function nextSessionSequence(bookings: Booking[]): number {
  return bookings.reduce((largest, booking) => Math.max(largest, Number(booking.id.match(/-(\d+)$/)?.[1] || 0)), 0) + 1;
}

export const TECHNICIAN_OPTIONS = ['Tech Ramesh', 'Tech Suresh', 'Tech Priya', 'Tech Anbarasu', 'Tech Arun Raj', 'Tech Karthik'];
export const NURSE_STAFF_OPTIONS = ['Nurse Anjali Devi', 'Nurse Kavitha S', 'Nurse Meenakshi R', 'Nurse Divya Menon', 'Nurse Revathi B'];
export const PG_DOCTOR_OPTIONS = ['Dr. Harish V (PG)', 'Dr. Niveditha S (PG)', 'Dr. Praveen K (PG)', 'Dr. Sneha M (PG)'];
export const JR_DOCTOR_OPTIONS = ['Dr. Vignesh R (JR)', 'Dr. Keerthana P (JR)', 'Dr. Sanjay N (JR)', 'Dr. Aishwarya T (JR)'];

export function defaultMachineStaff(id: number): Pick<Machine, 'technician' | 'nurse' | 'pgDoctor' | 'jrDoctor'> {
  const idx = Math.max(0, id - 1);
  return {
    technician: id === 4 ? TECHNICIAN_OPTIONS[0] : TECHNICIAN_OPTIONS[idx % TECHNICIAN_OPTIONS.length],
    nurse: NURSE_STAFF_OPTIONS[idx % NURSE_STAFF_OPTIONS.length],
    pgDoctor: PG_DOCTOR_OPTIONS[idx % PG_DOCTOR_OPTIONS.length],
    jrDoctor: JR_DOCTOR_OPTIONS[idx % JR_DOCTOR_OPTIONS.length],
  };
}

export const MAINTENANCE_CYCLES = ['2 weeks', '1 month', '3 months', '6 months', '12 months'] as const;
export type MaintenanceCycle = (typeof MAINTENANCE_CYCLES)[number] | string;

export function formatDateDDMMYYYY(raw?: string | Date | null, fallback = ''): string {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return fallback;
    return `${String(raw.getDate()).padStart(2, '0')}/${String(raw.getMonth() + 1).padStart(2, '0')}/${raw.getFullYear()}`;
  }
  const s = String(raw).trim();
  if (!s) return fallback;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return s;
  return `${String(parsed.getDate()).padStart(2, '0')}/${String(parsed.getMonth() + 1).padStart(2, '0')}/${parsed.getFullYear()}`;
}

export function formatDateTimeDDMMYYYY(
  raw?: string | Date | null,
  withSeconds = false,
  fallback = ''
): string {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const s = raw instanceof Date ? '' : String(raw).trim();
  if (s && /^(1[3-9]|2\d|3[01])\/\d{2}\/\d{4}/.test(s)) return s;
  const d = raw instanceof Date ? raw : new Date(s);
  if (Number.isNaN(d.getTime())) return s || fallback;
  const datePart = formatDateDDMMYYYY(d, fallback);
  const timePart = d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
  });
  return `${datePart}, ${timePart}`;
}

export function addMaintenanceCycleToIso(lastDateIso: string, cycle: string): string {
  const base = new Date(`${(lastDateIso || '').slice(0, 10)}T12:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  const lower = (cycle || '3 months').toLowerCase();
  if (lower.includes('week')) {
    const weeks = Number.parseInt(lower, 10) || 2;
    base.setDate(base.getDate() + weeks * 7);
  } else if (lower.includes('year')) {
    const yrs = Number.parseInt(lower, 10) || 1;
    base.setFullYear(base.getFullYear() + yrs);
  } else if (lower.includes('day')) {
    const days = Number.parseInt(lower, 10) || 30;
    base.setDate(base.getDate() + days);
  } else {
    const months = Number.parseInt(lower, 10) || 3;
    base.setMonth(base.getMonth() + months);
  }
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}

export function machineMaintenanceSummary(machine: Machine, todayIso: string): {
  lastDate: string;
  cycle: string;
  nextDueDate: string;
  pending: boolean;
  daysOverdue: number;
  statusLabel: 'Maintenance Pending' | 'Up to Date';
} {
  const defaultCycles = ['3 months', '6 months', '2 weeks', '1 month'];
  const cycle = machine.maintenanceCycle || defaultCycles[(machine.id - 1) % defaultCycles.length];
  const lastDate =
    machine.maintenanceLastDate ||
    ([3, 13, 26].includes(machine.id) ? '2026-08-15' : '2026-11-20');
  const nextDueDate = machine.maintenanceNextDueDate || addMaintenanceCycleToIso(lastDate, cycle);
  const dueMs = new Date(`${nextDueDate}T12:00:00`).getTime();
  const todayMs = new Date(`${todayIso}T12:00:00`).getTime();
  const diffDays = Number.isNaN(dueMs) || Number.isNaN(todayMs) ? 0 : Math.floor((todayMs - dueMs) / 86400000);
  const pending = diffDays >= 0 || machine.status === 'MAINTENANCE';
  return {
    lastDate: formatDateDDMMYYYY(lastDate),
    cycle,
    nextDueDate: formatDateDDMMYYYY(nextDueDate),
    pending,
    daysOverdue: Math.max(0, diffDays),
    statusLabel: pending ? 'Maintenance Pending' : 'Up to Date',
  };
}

export const FLEET: Machine[] = Array.from({ length: 27 }, (_, i) => {
  const id = i + 1;
  const cycle = ['3 months', '6 months', '2 weeks', '1 month'][i % 4];
  const lastDate = [3, 13, 26].includes(id) ? '2026-08-15' : '2026-11-20';
  return {
    id,
    pool: categoryForMachine(id).key,
    bay: `${i < 10 ? 'FS' : i < 20 ? 'GR' : 'IS'}${(i % 10) + 1}`,
    status: ([2, 8, 16].includes(i) ? 'HOLD' : [12, 25].includes(i) ? 'MAINTENANCE' : i % 3 === 0 && i !== 3 ? 'READY' : 'IN-SESSION') as Status,
    maintenanceLastDate: lastDate,
    maintenanceCycle: cycle,
    maintenanceNextDueDate: addMaintenanceCycleToIso(lastDate, cycle),
    maintenanceApprovedBy: [3, 13, 26].includes(id) ? undefined : 'Anitha Kumar (ADM-001)',
    ...defaultMachineStaff(id),
  };
});

export const INITIAL_LOGS: Log[] = [
  { time: '10:42:18', user: 'NUR-014', action: 'Cleaning verified', detail: 'HD-01 · HOLD → READY' },
  { time: '10:38:52', user: 'TEC-008', action: 'Treatment completed', detail: 'HD-03 · Machine locked on HOLD' },
  { time: '10:35:06', user: 'DOC-003', action: 'Clinical eligibility approved', detail: 'R. Krishnan · Negative pool' },
  { time: '10:31:44', user: 'ADM-001', action: 'Maintenance scheduled', detail: 'HD-26 · Routine service' },
];

export const TONES: Record<Status, string> = {
  READY: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  'IN-SESSION': 'border-blue-200 bg-blue-50 text-blue-800',
  HOLD: 'border-red-200 bg-red-50 text-red-800',
  'PENDING VERIFICATION': 'border-amber-200 bg-amber-50 text-amber-900',
  MAINTENANCE: 'border-slate-200 bg-slate-100 text-slate-700',
};

export const BTN_CLS =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#e5dfe2] bg-white px-4 text-sm font-semibold shadow-[0_1px_2px_rgba(45,25,34,0.04)] transition-all duration-200 enabled:hover:border-[#cdb5bd] enabled:hover:bg-[#faf6f7] enabled:active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 motion-reduce:transition-none cursor-pointer';
export const PRIMARY_CLS = `${BTN_CLS} border-transparent! bg-[#6B1D2F]! bg-linear-to-br from-[#7b2a40] to-[#60182b] text-white! shadow-[0_4px_12px_-4px_rgba(107,29,47,0.45)] enabled:hover:from-[#682036] enabled:hover:to-[#4e1323] enabled:hover:shadow-[0_6px_18px_-5px_rgba(107,29,47,0.5)] disabled:text-white! disabled:bg-[#6B1D2F]!`;
export const GREEN_CLS = `${BTN_CLS} border-transparent! bg-emerald-700! text-white! shadow-[0_4px_12px_-5px_rgba(4,120,87,0.4)] disabled:text-white! disabled:bg-emerald-700! enabled:hover:bg-emerald-800!`;
export const INPUT_CLS =
  'min-h-11 w-full min-w-0 rounded-xl border border-[#c9b9c0] bg-white px-3.5 text-sm text-slate-800 shadow-[0_1px_2px_rgba(45,25,34,0.05)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400/60 enabled:hover:border-[#a98995] focus:border-[#8a4057] focus:ring-2 focus:ring-[#6B1D2F]/15 disabled:bg-slate-50 disabled:text-slate-600 motion-reduce:transition-none';
export const PANEL_CLS =
  'min-w-0 rounded-2xl border border-[#e9e3e7] bg-white bg-linear-to-b from-white to-[#fffefe] shadow-surface transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none';
export const TOGGLE_GROUP_CLS =
  'inline-flex h-10 w-fit max-w-full items-center gap-1 rounded-xl border border-slate-200/90 bg-slate-100/90 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]';
export const TOGGLE_BTN_BASE_CLS =
  'inline-flex h-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] focus-visible:ring-offset-1 cursor-pointer motion-reduce:transition-none';
export const TOGGLE_BTN_ACTIVE_CLS = `${TOGGLE_BTN_BASE_CLS} bg-white text-[#6B1D2F] shadow-[0_1px_3px_rgba(15,23,42,0.10),0_0_0_1px_rgba(107,29,47,0.08)]`;
export const TOGGLE_BTN_IDLE_CLS = `${TOGGLE_BTN_BASE_CLS} font-medium! text-slate-600 hover:bg-white/60 hover:text-slate-900`;

export const machineStatusGroup = (status: Status): Status => status;
export const machineStatusLabel = (status: Status) => (status === 'HOLD' ? 'LOCKED' : status === 'PENDING VERIFICATION' ? 'REVIEW CLEANING' : status);
export const machineStatusText = (text: string) => text.replace(/\bPENDING VERIFICATION\b/g, 'REVIEW CLEANING').replace(/\bHOLD\b/g, 'LOCKED');

export function releaseAdminMachineLock(machine: Machine): Machine {
  return {
    ...machine,
    adminLocked: false,
    status: machine.status === 'HOLD' && !machine.cleaningRequired ? 'READY' : machine.status,
    lockReason: machine.cleaningRequired ? machine.lockReason : undefined,
  };
}

export function saveFile(content: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function createDummyQrSvg(id: string, name: string): string {
  const size = 29;
  const quietZone = 3;
  const modules = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const addFinder = (startX: number, startY: number) => {
    for (let y = -1; y <= 7; y += 1) {
      for (let x = -1; x <= 7; x += 1) {
        const px = startX + x;
        const py = startY + y;
        if (px < 0 || py < 0 || px >= size || py >= size) continue;
        reserved[py][px] = true;
        modules[py][px] =
          x >= 0 &&
          x <= 6 &&
          y >= 0 &&
          y <= 6 &&
          (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4));
      }
    }
  };
  addFinder(0, 0);
  addFinder(size - 7, 0);
  addFinder(0, size - 7);

  let seed = 2166136261;
  for (const char of `${id}|${name}|DUMMY`) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (reserved[y][x]) continue;
      seed = Math.imul(seed ^ (x + y * size + 1), 2246822519);
      modules[y][x] = ((seed >>> 0) & 3) !== 0;
    }
  }

  const rects: string[] = [];
  modules.forEach((row, y) =>
    row.forEach((filled, x) => {
      if (filled) rects.push(`<rect x="${x + quietZone}" y="${y + quietZone}" width="1" height="1"/>`);
    })
  );
  const viewSize = size + quietZone * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="1024" height="1024"><rect width="${viewSize}" height="${viewSize}" fill="white"/><g fill="#111827">${rects.join('')}</g></svg>`;
}

export function downloadDummyQr(id: string, name: string): void {
  saveFile(createDummyQrSvg(id, name), `${id.replace(/[^a-z0-9-]+/gi, '-')}-dummy-qr.svg`, 'image/svg+xml');
}

export function passportPDF(): void {
  const lines = [
    'TSRMMCHRC - Emergency Dialysis Passport',
    'Patient Treatment Summary',
    'R. Krishnan | UHID 2563-1024 | O Positive',
    `Phone: ${PATIENT_PROFILES[0].phone}`,
    'Access: Left forearm AVF | Dry weight: 64.5 kg',
    'Hepatitis negative - Certified 20 Nov 2025',
    'Anti-HCV, HBsAg and HIV: Non-reactive',
    'Nephrologist: Dr. Meera Raman | Hospital renal care desk',
  ];
  const stream = `BT /F1 14 Tf 50 780 Td ${lines.map((l, i) => `${i ? '0 -32 Td ' : ''}(${l}) Tj`).join('\n')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  saveFile(pdf, 'dialysis-passport.pdf', 'application/pdf');
}

export const INITIAL_USERS: PortalUser[] = [
  { id: 'ADM-001', name: 'Anitha Kumar', email: 'anitha.kumar@example.org', role: 'Admin', department: 'Hospital Administration', shift: 'Morning', status: 'Active', created: '2025-11-01' },
  { id: 'QLT-001', name: 'Dr. Kavya Nair', email: 'kavya.nair@example.org', role: 'Quality', department: 'Quality & Infection Control', shift: 'Morning', status: 'Active', created: '2025-11-02' },
  { id: 'DOC-003', name: 'Dr. Meera Raman', email: 'meera.raman@example.org', role: 'Doctor', department: 'Nephrology', shift: 'Morning', status: 'Active', created: '2025-11-01' },
  { id: 'OPD-014', name: 'Priya Srinivasan', email: 'priya.s@example.org', role: 'OPD', department: 'Renal Care Unit', shift: 'Morning', status: 'Active', created: '2025-11-03' },
  { id: 'NUR-014', name: 'Anjali Devi', email: 'anjali.d@example.org', role: 'Nurse', department: 'Renal Care Unit', shift: 'Morning', status: 'Active', created: '2025-11-05' },
  { id: 'TEC-008', name: 'Arun Raj', email: 'arun.raj@example.org', role: 'Technician', department: 'Dialysis Operations', shift: 'Morning', status: 'Active', created: '2025-11-04' },
  { id: 'NUR-019', name: 'Divya Menon', email: 'divya.menon@example.org', role: 'Nurse', department: 'Renal Care Unit', shift: 'Evening', status: 'Inactive', created: '2025-11-08' },
  { id: 'PAT-024', name: 'R. Krishnan', email: 'r.krishnan@example.org', role: 'Patient', department: 'Out-patient', shift: 'Not assigned', status: 'Active', created: '2025-11-10' },
];

export const VERIFICATION_SEEDS: Record<number, { tech: string; time: string; cycle: string; run: string; session: string; photo: string }> = {
  2: { tech: 'Tech Ramesh', time: '10:45 AM', cycle: 'Thermal Citric 85°C', run: '8921', session: '2563-HD02-N-271126-MR-0002', photo: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=600&auto=format&fit=crop' },
  8: { tech: 'Tech Suresh', time: '11:15 AM', cycle: 'Peracetic Chemical', run: '4120', session: '1024-HD08-N-271126-MR-0005', photo: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=600&auto=format&fit=crop' },
};

export const ROLE_NOTICES: Record<Role, string[]> = {
  OPD: ['3 scheduled patients missing mandatory HCV/Potassium reports', 'Draft saved for Nandhini Rao'],
  Nurse: ['Patient queue ready for nursing review', 'All patient records synced with latest schedule'],
  Doctor: ['Machine HD-02 submitted for cleaning verification & unlock', 'New HCV RNA test result awaiting clinical eligibility review'],
  Technician: ['HD-04 treatment finished — please begin dual disinfection', 'Slot 2 patient called to Bay FS2'],
  Admin: ['RO Water daily chloramine check verified', 'HD-12 placed on Biomedical Maintenance Lock'],
  Quality: ['Cleaning verification audit queue synced', 'Active non-completed patient register ready for review'],
  Patient: ['Reminder: Please upload your pending Hepatitis C RNA report', 'Dialysis session confirmed for Tomorrow, 07:00 AM'],
};

export const QUERY_DIRECTORY: QueryPerson[] = [
  ...INITIAL_USERS.filter(user => user.status === 'Active').map(({ id, name, role }) => ({ id, name, role })),
  { id: 'DOC-004', name: 'Dr. Arvind Kumar', role: 'Doctor' },
  ...[
    ['TEC-RAMESH', 'Tech Ramesh'],
    ['TEC-SURESH', 'Tech Suresh'],
    ['TEC-PRIYA', 'Tech Priya'],
    ['TEC-ANBARASU', 'Tech Anbarasu'],
  ].map(([id, name]) => ({ id, name, role: 'Technician' as Role })),
];

export function machineCleaner(machine: Machine, evidence: Evidence | undefined, people: QueryPerson[]): QueryPerson | undefined {
  const recordedName = evidence?.cleanedByName || VERIFICATION_SEEDS[machine.id]?.tech || machine.technician || (machine.id === 4 ? 'Tech Ramesh' : '');
  const normalize = (name: string) => name.toLowerCase().replace(/^tech\s+/, '').trim();
  return (
    people.find(person => person.id === evidence?.cleanedById && person.role === 'Technician') ||
    people.find(person => person.role === 'Technician' && normalize(person.name) === normalize(recordedName))
  );
}

export const HISTORY_PEOPLE: HistoryPerson[] = [
  { name: 'Dr. Ramesh', role: 'Doctor', id: 'DOC-DEMO-01', department: 'Nephrology' },
  { name: 'Kumar', role: 'Technician', id: 'TEC-DEMO-01', department: 'Biomedical Engineering' },
  { name: 'Dr. Meera', role: 'Doctor', id: 'DOC-DEMO-02', department: 'Nephrology' },
  { name: 'Arun', role: 'Technician', id: 'TEC-DEMO-02', department: 'Biomedical Engineering' },
];

export const HISTORY_PHOTOS: HistoryPhoto[] = [
  { id: 'original', name: 'Original complaint photograph', src: '/work-history/complaint-machine.png' },
  { id: 'inspection', name: 'Machine inspection photograph', src: '/work-history/inspection.png' },
  { id: 'after', name: 'After-maintenance photograph', src: '/work-history/after-maintenance.png' },
];

export const HISTORY_DEMOS: WorkHistoryRecord[] = [
  {
    id: 'CMP-001',
    title: 'Operational error on dialysis machine HD-01',
    description: 'Dialysis machine HD-01 is showing an operational error during the pre-treatment check. Please inspect the machine, identify the issue and complete maintenance before final verification.',
    raisedBy: HISTORY_PEOPLE[0],
    machine: 'HD-01',
    priority: 'High',
    status: 'Resolved',
    category: 'Complaint',
    demo: true,
    events: [
      { title: 'Complaint Raised', actor: HISTORY_PEOPLE[0], at: '2026-12-01T09:15:00', description: 'Dialysis machine HD-01 showing an operational error. The original photograph was attached for the maintenance team.', to: 'Submitted', phase: 'completed', photos: [HISTORY_PHOTOS[0]] },
      { title: 'Complaint Received', actor: HISTORY_PEOPLE[1], at: '2026-12-01T09:25:00', description: 'Complaint acknowledged and accepted for inspection.', from: 'Submitted', to: 'Received', phase: 'completed' },
      { title: 'Machine Inspection', actor: HISTORY_PEOPLE[1], at: '2026-12-01T09:45:00', description: 'Machine inspected and issue identified. Connections and tubing were checked and inspection photographs were recorded.', from: 'Received', to: 'Inspected', phase: 'completed', photos: [HISTORY_PHOTOS[1]] },
      { title: 'Maintenance Started', actor: HISTORY_PEOPLE[1], at: '2026-12-01T10:05:00', description: 'Maintenance and troubleshooting started. The machine remained unavailable during the work.', from: 'Inspected', to: 'In progress', phase: 'completed' },
      { title: 'Maintenance Completed', actor: HISTORY_PEOPLE[1], at: '2026-12-01T10:45:00', description: 'Required maintenance completed. Connections were checked again and an after-maintenance photograph was attached.', from: 'In progress', to: 'Awaiting verification', phase: 'completed', photos: [HISTORY_PHOTOS[2]] },
      { title: 'Final Verification', actor: HISTORY_PEOPLE[0], at: '2026-12-01T11:00:00', description: 'The Doctor inspected the machine and verified the completed maintenance work.', from: 'Awaiting verification', to: 'Verified', phase: 'completed' },
      { title: 'Complaint Resolved', actor: HISTORY_PEOPLE[0], at: '2026-12-01T11:10:00', description: 'The Doctor closed the complaint after final verification. All supporting photographs remain linked to their original activities.', from: 'Verified', to: 'Resolved', phase: 'completed' },
    ],
  },
  {
    id: 'CMP-002',
    title: 'Pressure alarm during machine preparation',
    description: 'An intermittent pressure alarm was reported on HD-08 during preparation. The biomedical team is investigating the connections and pressure monitoring assembly.',
    raisedBy: HISTORY_PEOPLE[2],
    machine: 'HD-08',
    priority: 'Medium',
    status: 'In progress',
    category: 'Maintenance',
    demo: true,
    events: [
      { title: 'Complaint Raised', actor: HISTORY_PEOPLE[2], at: '2026-12-02T08:30:00', description: 'Reported an intermittent pressure alarm before treatment preparation was completed.', to: 'Submitted', phase: 'completed', photos: [HISTORY_PHOTOS[0]] },
      { title: 'Complaint Received', actor: HISTORY_PEOPLE[3], at: '2026-12-02T08:42:00', description: 'Acknowledged the report and accepted the maintenance assignment.', from: 'Submitted', to: 'Received', phase: 'completed' },
      { title: 'Machine Inspection', actor: HISTORY_PEOPLE[3], at: '2026-12-02T09:05:00', description: 'Inspected the pressure monitoring connections and recorded the inspection photograph.', from: 'Received', to: 'Inspected', phase: 'completed', photos: [HISTORY_PHOTOS[1]] },
      { title: 'Maintenance Started', actor: HISTORY_PEOPLE[3], at: '2026-12-02T09:20:00', description: 'Troubleshooting is in progress. Final checks have not yet been completed.', from: 'Inspected', to: 'In progress', phase: 'current' },
      { title: 'Final Verification', actor: HISTORY_PEOPLE[2], description: 'Planned next step after the technician completes maintenance. No verification has been recorded.', phase: 'pending' },
    ],
  },
  {
    id: 'REQ-003',
    title: 'Request inspection of the HD-19 display',
    description: 'The display on HD-19 responds intermittently. A technician inspection has been requested before further use. The request is awaiting acknowledgement.',
    raisedBy: HISTORY_PEOPLE[0],
    machine: 'HD-19',
    priority: 'High',
    status: 'Submitted',
    category: 'Request',
    demo: true,
    events: [
      { title: 'Inspection Requested', actor: HISTORY_PEOPLE[0], at: '2026-12-03T10:10:00', description: 'Requested an inspection of the intermittently responding display and attached a photograph.', to: 'Submitted', phase: 'current', photos: [HISTORY_PHOTOS[0]] },
      { title: 'Technician Acknowledgement', actor: HISTORY_PEOPLE[1], description: 'Awaiting acknowledgement. No inspection or maintenance activity has been recorded.', phase: 'pending' },
    ],
  },
];

export const MANDATORY_TESTS = ['Anti-HCV RNA PCR', 'HBsAg', 'HIV', 'Serum Potassium (K+)'];
export const INVESTIGATION_TESTS = [...MANDATORY_TESTS, 'CBC', 'Serum Creatinine', 'Electrolytes', 'Serum Albumin', 'Baseline Dry Weight'];
export const PREDEFINED_MEDICATIONS = ['Medication 1', 'Medication 2', 'Medication 3', 'Medication 4', 'Medication 5'] as const;
export const CLINICAL_POOLS = ['Negative Pool N', 'HCV Pool PC', 'HBV Isolation PB'];

export function normalizePrescribedMedications(list?: PrescribedMedication[] | null): PrescribedMedication[] {
  const source = Array.isArray(list) ? list : [];
  const predefinedSet = new Set(PREDEFINED_MEDICATIONS.map(m => m.toLowerCase()));
  const seen = new Set<string>();

  const predefined = PREDEFINED_MEDICATIONS.map(name => {
    const key = name.toLowerCase();
    seen.add(key);
    const match = source.find(item => typeof item?.name === 'string' && item.name.trim().toLowerCase() === key);
    return { name, checked: Boolean(match?.checked), custom: false };
  });

  const custom: PrescribedMedication[] = [];
  for (const item of source) {
    const clean = typeof item?.name === 'string' ? item.name.trim().replace(/\s+/g, ' ') : '';
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (predefinedSet.has(key) || seen.has(key)) continue;
    seen.add(key);
    custom.push({ name: clean, checked: Boolean(item.checked), custom: true });
  }

  return [...predefined, ...custom];
}

export const validOrderId = (value?: string) => /^\d{1,2}$/.test(value || '');
export const validDemographics = (patient: Pick<ClinicalRecord, 'age' | 'sex'>) =>
  Number.isInteger(patient.age) && patient.age > 0 && patient.age <= 120 && ['M', 'F', 'O', 'Male', 'Female', 'Other'].includes(patient.sex);
export const validVitals = (vitals: ClinicalRecord['vitals']) =>
  Boolean(
    vitals &&
      /^\d{2,3}\/\d{2,3}$/.test(vitals.bp) &&
      Number(vitals.pulse) > 0 &&
      Number(vitals.spo2) > 0 &&
      Number(vitals.spo2) <= 100 &&
      Number(vitals.dry) > 0 &&
      Number(vitals.arrival) > 0
  );
export const isInpatientRecord = (p: ClinicalRecord) => p.pathway === 'IP' || p.id.startsWith('IP-');
export const requiredClinicalReports = (p: ClinicalRecord) => (p.status === 'New Consultation' ? [] : [...new Set(p.prescribed)]);
export const submittedClinicalReports = (p: ClinicalRecord) => requiredClinicalReports(p).filter(test => Boolean(p.uploads[test]?.data)).length;
export const prescribedClinical = (p: ClinicalRecord) => (p.status === 'New Consultation' ? [] : p.prescribed);
export const pendingClinical = (p: ClinicalRecord) => requiredClinicalReports(p).length - submittedClinicalReports(p);

export function clinicalSampleReport(name: string, test: string): ClinicalUpload {
  const line = `TSRMMCHRC - Sample laboratory record | ${name} | ${test} | For interface review only`;
  const stream = `BT /F1 12 Tf 40 750 Td (${line.replace(/[()]/g, '')}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 900 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return {
    orderId: String(Math.max(1, INVESTIGATION_TESTS.indexOf(test) + 1)),
    name: `${test.replace(/[^a-z0-9]/gi, '-')}-report.pdf`,
    mime: 'application/pdf',
    data: `data:application/pdf;base64,${btoa(pdf)}`,
  };
}

export const CLINICAL_SEEDS: ClinicalRecord[] = [
  { id: '2563-1025', name: 'M. Lakshmi', age: 46, sex: 'F', blood: 'B+', status: 'Pending Schedule', pool: CLINICAL_POOLS[0], prescribed: MANDATORY_TESTS, note: 'Screening reviewed: Anti-HCV Neg, HBsAg Neg, HIV Neg. Baseline vitals stable. Approved for Pool N.' },
  { id: '2563-4412', name: 'K. Ramamurthy', age: 61, sex: 'M', blood: 'O+', status: 'Pending Schedule', pool: CLINICAL_POOLS[1], prescribed: ['Anti-HCV RNA PCR', 'HBsAg', 'Serum Potassium (K+)'], note: 'Anti-HCV RNA PCR Reactive. Dedicated machine isolation pool PC approved.' },
  { id: 'IP-2026-9044', name: 'P. Shanthi', age: 52, sex: 'F', blood: 'A+', status: 'Pending Schedule', pool: CLINICAL_POOLS[0], prescribed: ['Serum Potassium (K+)', 'CBC'], note: 'Inpatient nephrology review completed. Viral screening non-reactive. Cleared for Pool N.' },
  { id: '2563-4501', name: 'Selvi Kumar', age: 54, sex: 'F', blood: 'B+', status: 'Awaiting Reports', prescribed: ['Anti-HCV RNA PCR', 'Serum Potassium (K+)'], criticalAlert: 'Potassium report pending', alertPriority: 'warning' },
  { id: '2563-4518', name: 'Joseph Daniel', age: 44, sex: 'M', blood: 'AB+', status: 'Awaiting Reports', prescribed: ['HBsAg'] },
  { id: 'IP-2026-8941', name: 'Lakshmi Narayanan', age: 57, sex: 'F', blood: 'O-', status: 'Awaiting Reports', prescribed: ['Serum Potassium (K+)'] },
  { id: '2563-4410', name: 'Nandhini Rao', age: 43, sex: 'F', blood: 'A+', status: 'New Consultation', prescribed: [] },
  { id: 'IP-2026-9012', name: 'Revathi Mani', age: 60, sex: 'F', blood: 'B+', status: 'Reports Uploaded', prescribed: ['Anti-HCV RNA PCR', 'HBsAg'] },
  { id: '2563-1027', name: 'A. Fathima', age: 51, sex: 'F', blood: 'AB+', status: 'Completed', pool: CLINICAL_POOLS[2], prescribed: [], note: 'Previous dialysis completed.', schedule: '25 Nov 2025 · 04:00 PM (Evening Shift) · Machine HD-19 · HBV Isolation PB' },
  { id: '2563-1024', name: 'R. Krishnan', age: 58, sex: 'M', blood: 'O+', status: 'Scheduled', pool: CLINICAL_POOLS[0], prescribed: ['HCV RNA PCR'], note: 'Clinical eligibility confirmed.', sessionId: '1024-HD04-N-281126-MR-0006', schedule: '28 Nov 2026 · 07:00 AM (Morning Shift) · Machine HD-04 (Bay FS2) · Negative Pool N' },
  { id: '2563-4520', name: 'K. Venkatesh', age: 63, sex: 'M', blood: 'O+', status: 'Scheduled', pool: CLINICAL_POOLS[0], prescribed: MANDATORY_TESTS, criticalAlert: 'Intradialytic hypotension risk — monitor BP q15m', alertPriority: 'critical', note: 'Clinical eligibility confirmed with haemodynamic monitoring.' },
  { id: '2563-4521', name: 'S. Anitha', age: 49, sex: 'F', blood: 'A+', status: 'Scheduled', pool: CLINICAL_POOLS[0], prescribed: MANDATORY_TESTS, criticalAlert: 'Post-AVF haematoma — no BP cuff on left arm', alertPriority: 'critical', note: 'Clinical eligibility confirmed with left-arm access precautions.' },
].map(row => ({
  phone: row.id === '2563-1024' ? '9876543210' : 'Not recorded',
  doctor: 'Dr. Meera Raman',
  diagnosis: 'CKD stage 5',
  other: '',
  pool: '',
  note: '',
  access: 'AV Fistula',
  schedule: '',
  ...row,
  status: row.status as ClinicalRecord['status'],
  alertPriority: row.alertPriority as ClinicalRecord['alertPriority'],
  uploads: Object.fromEntries(
    ['Pending Schedule', 'Reports Uploaded'].includes(row.status)
      ? (row.prescribed || []).map(test => [test, clinicalSampleReport(row.name, test)])
      : []
  ),
  screening: {
    'Anti-HCV': row.pool === CLINICAL_POOLS[1] ? 'Positive' : row.pool ? 'Negative' : 'Pending',
    HBsAg: row.pool ? 'Negative' : 'Pending',
    HIV: row.pool ? 'Negative' : 'Pending',
  },
  vitals: row.status === 'New Consultation' ? null : { bp: '128/82', pulse: '76', spo2: '98', dry: '64.5', arrival: '67.0' },
  vitalsSource: row.status === 'New Consultation' ? undefined : ('Demo' as const),
}));

export const TECHNICIAN_SLOTS = [
  { patient: 'Rajesh Kumar', uhid: '2563-3101', shift: 'Morning', time: '07:00 AM' },
  { patient: 'Meena Lakshmi', uhid: '2563-3102', shift: 'Afternoon', time: '11:30 AM' },
  { patient: 'S. Karthik', uhid: '2563-3103', shift: 'Evening', time: '04:00 PM' },
];

export const TECHNICIAN_CLINICAL_SEEDS: ClinicalRecord[] = (
  [
    ['2563-3101', 'Rajesh Kumar', 'MR'],
    ['2563-3102', 'Meena Lakshmi', 'AF'],
    ['2563-3103', 'S. Karthik', 'EV'],
  ] as const
).map(([id, name, shift], index) => ({
  id,
  name,
  age: [48, 52, 45][index],
  sex: ['M', 'F', 'M'][index],
  blood: ['B+', 'O+', 'A+'][index],
  phone: 'Not recorded',
  diagnosis: '',
  pathway: 'OPD',
  status: 'Scheduled',
  prescribed: [],
  uploads: {},
  other: '',
  pool: CLINICAL_POOLS[0],
  note: 'Local sample: scheduled and cleared for dialysis.',
  access: 'Not recorded',
  vitals: { bp: ['130/80', '126/82', '128/84'][index], pulse: ['78', '80', '76'][index], spo2: '98', dry: ['65', '58', '70'][index], arrival: ['67', '60', '72'][index] },
  vitalsSource: 'Demo',
  screening: {},
  screeningReviewed: true,
  criticalAlert: '',
  criticalAlertApplicable: false,
  complication: '',
  sessionId: createSessionId(id, FLEET[3], '2026-11-28', shift, index + 1),
  schedule: `HD-04 · ${shift} · Scheduled local sample`,
  doctor: 'Dr. Meera Raman',
}));

export const INPATIENT_ADMISSIONS = [
  { id: 'IP-2026-8941', uhid: '2563-2048', name: 'Lakshmi Narayanan', age: 57, sex: 'F', blood: 'O-', ward: 'Nephro Ward A', bed: 'Bed 14' },
  { id: 'IP-2026-9044', uhid: '2563-2244', name: 'P. Shanthi', age: 52, sex: 'F', blood: 'A+', ward: 'Nephro Ward B', bed: 'Bed 09' },
  { id: 'IP-2026-9012', uhid: '2563-2212', name: 'Revathi Mani', age: 60, sex: 'F', blood: 'B+', ward: 'Nephro Ward B', bed: 'Bed 12' },
].map((admission, index) => ({
  ...admission,
  attenderName: ['S. Narayanan', 'K. Kumar', 'M. Mani'][index],
  attender: ['9876502048', '9876502244', '9876502212'][index],
  doctor: 'Dr. Meera Raman',
  vitals: { bp: ['138/86', '128/82', '134/84'][index], pulse: String(78 + index * 2), spo2: '98', dry: ['64.5', '58.0', '62.0'][index], arrival: ['67.0', '60.1', '64.0'][index] },
}));

export function normalizeClinicalRecords(records: ClinicalRecord[]): ClinicalRecord[] {
  const seeds = [...CLINICAL_SEEDS, ...TECHNICIAN_CLINICAL_SEEDS];
  return [...records, ...seeds.filter(seed => !records.some(record => record.id === seed.id))].map(original => {
    const queueSeed = TECHNICIAN_CLINICAL_SEEDS.find(seed => seed.id === original.id);
    const base = queueSeed && original.status === 'New Consultation' && !original.requestedAt && !original.sessionId ? queueSeed : original;
    const admission = INPATIENT_ADMISSIONS.find(item => item.id === base.id);
    const record: ClinicalRecord = {
      ...base,
      uploads: Object.fromEntries(
        Object.entries(base.uploads || {}).map(([test, upload]) => {
          const sample = clinicalSampleReport(base.name, test);
          return [
            test,
            !validOrderId(upload.orderId)
              ? upload.data === sample.data
                ? { ...upload, orderId: sample.orderId }
                : { ...upload, previousOrderId: upload.previousOrderId || upload.orderId, orderId: '' }
              : upload,
          ];
        })
      ),
      uhid: base.uhid || admission?.uhid,
      attenderName: base.attenderName || admission?.attenderName,
      attender: base.attender || admission?.attender,
      doctor: base.doctor || admission?.doctor,
      vitals: base.vitals || null,
      prescribedMedications: normalizePrescribedMedications(base.prescribedMedications),
    };
    const known = queueSeed || CLINICAL_SEEDS.find(seed => seed.id === record.id) || admission;
    if (!validDemographics(record) && known && validDemographics(known)) {
      record.age = known.age;
      record.sex = known.sex;
    }
    if (record.status === 'New Consultation' && record.vitalsSource !== 'Doctor' && record.vitalsSource !== 'Nurse') {
      record.vitals = null;
      record.vitalsSource = undefined;
      record.vitalsRecordedAt = undefined;
    }
    const demoVitals = queueSeed?.vitals || CLINICAL_SEEDS.find(seed => seed.id === record.id)?.vitals;
    if (record.status !== 'New Consultation' && record.vitalsSource !== 'Doctor' && record.vitalsSource !== 'Nurse' && !validVitals(record.vitals) && demoVitals) {
      record.vitals = demoVitals;
      record.vitalsSource = 'Demo';
    }
    if (record.status === 'New Consultation' && !record.requestedAt) {
      record.prescribed = [];
      record.customReports = [];
      record.pool = '';
      record.schedule = '';
      record.sessionId = undefined;
      record.screening = {};
      record.screeningReviewed = false;
      if (!record.criticalAlertUpdatedAt) {
        record.complication = '';
        record.criticalAlert = '';
        record.criticalAlertApplicable = false;
      }
    }
    const parsedAssignment = resolvePatientAssignment(record, []);
    if (!record.assignedMachineId && parsedAssignment.machineId) {
      record.assignedMachineId = parsedAssignment.machineId;
    }
    if (!record.assignedShift && parsedAssignment.shift) {
      record.assignedShift = parsedAssignment.shift;
    }
    return record;
  });
}

export function patientCriticalAlert(patient: ClinicalRecord): string {
  if (patient.criticalAlertApplicable === false) return '';
  return (patient.criticalAlert ?? CLINICAL_SEEDS.find(seed => seed.id === patient.id)?.criticalAlert ?? '').trim();
}

export const ROLE_CLINICAL_FORMS: Partial<Record<Role, { key: 'nurseForm' | 'doctorForm' | 'technicianForm'; title: string }[]>> = {
  Nurse: [{ key: 'nurseForm', title: 'Nursing Clinical Form' }],
  Doctor: [{ key: 'doctorForm', title: 'Doctor Clinical Form' }],
  Technician: [{ key: 'technicianForm', title: 'Technician Clinical Form' }],
};

export function pendingClinicalFormsForRole(role: Role | null, patient?: ClinicalRecord): string[] {
  if (!role) return [];
  const specs = ROLE_CLINICAL_FORMS[role] || [];
  return specs
    .filter(spec => patient?.[spec.key]?.status !== 'submitted')
    .map(spec => spec.title);
}

export function pendingTechnicianFormSections(patient: ClinicalRecord): string[] {
  const tf = patient.technicianForm;
  if (tf?.status === 'submitted') return [];
  const missing: string[] = [];
  if (!tf?.equipmentUpdatedAt && !tf?.equipmentUpdatedBy) {
    missing.push('Treatment & Equipment');
  }
  const allPreUseChecked = Boolean(tf?.preUseChecks?.length && tf.preUseChecks.every(r => Boolean(r.result)));
  if (!tf?.preUseUpdatedAt && !tf?.preUseUpdatedBy && !allPreUseChecked) {
    missing.push('Pre-Use Verification');
  }
  if (isIntradialyticSectionOpen(patient) && !patient.nurseForm?.intradialyticUpdatedAt && !patient.nurseForm?.intradialyticUpdatedBy) {
    missing.push('Intradialytic Observations');
  }
  return missing;
}

export const CLINICAL_SHIFTS = [
  { code: 'MR', name: 'Morning', time: '07:00 AM', range: '07:00 AM – 11:00 AM' },
  { code: 'AF', name: 'Afternoon', time: '11:30 AM', range: '11:30 AM – 03:30 PM' },
  { code: 'EV', name: 'Evening', time: '04:00 PM', range: '04:00 PM – 08:00 PM' },
];

export function calendarAvailability(machines: Machine[], bookings: Booking[], date: string) {
  const total = machines.length * CLINICAL_SHIFTS.length;
  const occupied = machines.reduce(
    (count, machine) => count + CLINICAL_SHIFTS.filter(shift => bookings.some(booking => booking.machine === machine.id && booking.date === date && booking.shift === shift.code)).length,
    0
  );
  return { available: total - occupied, total };
}

export function calendarAvailabilityTone({ available, total }: { available: number; total: number }) {
  if (!total) return TONES.MAINTENANCE;
  if (!available) return TONES.HOLD;
  return available > total / 2 ? TONES.READY : TONES['PENDING VERIFICATION'];
}

export const poolMachineIds = (pool: string) =>
  pool === CLINICAL_POOLS[0] ? Array.from({ length: 14 }, (_, i) => i + 1) : pool === CLINICAL_POOLS[1] ? [15, 16, 17, 18, 20] : pool === CLINICAL_POOLS[2] ? [19] : pool === 'Isolation Group S' ? [24, 25] : [];

export const localDateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const clinicalSlotBooked = (machine: number, date: string, shift: string, bookings: Booking[]) =>
  bookings.some(b => b.machine === machine && b.date === date && b.shift === shift) || (date === '2026-11-28' && machine === 4 && shift === 'MR');

export const schedulingPoolLabel = (pool: string) =>
  `${machinePoolName(pool)} · ${pool === 'Isolation Group S' ? 'Machines HD-24 & HD-25' : pool === CLINICAL_POOLS[0] ? 'Machines 01–14' : pool === CLINICAL_POOLS[1] ? 'Machines 15–18, 20' : 'Machine 19'}`;

export const readySchedulingMachines = (pool: string, machines: Machine[]) => machines.filter(m => m.status === 'READY' && poolMachineIds(pool).includes(m.id));

export const freeSchedulingMachines = (pool: string, machines: Machine[], bookings: Booking[], patientName: string, date: string, shift: string) => {
  if (!date || date < localDateKey(new Date()) || bookings.some(b => b.patient === patientName && b.date === date && b.shift === shift)) return [];
  return readySchedulingMachines(pool, machines).filter(m => !clinicalSlotBooked(m.id, date, shift, bookings));
};

export type ShiftCode = 'MR' | 'AF' | 'EV';

export interface PatientAssignment {
  machineId?: number;
  shift?: ShiftCode;
}

export interface PatientNextSchedule {
  isoDate: string;
  dateLabel: string;
  shiftCode?: ShiftCode;
  shiftLabel: string;
  machineId?: number;
  bay?: string;
  source: 'Confirmed' | 'Form date' | 'Alternate / Form plan';
}

const DOCTOR_SHIFT_TO_CODE: Record<DoctorShiftCode, ShiftCode> = {
  M: 'MR',
  A: 'AF',
  E: 'EV',
};

export function shiftCodeFromText(text?: string): ShiftCode | undefined {
  if (!text) return undefined;
  const upper = text.toUpperCase();
  if (/\bMR\b/.test(upper) || /\bMORNING\b/.test(upper)) return 'MR';
  if (/\bAF\b/.test(upper) || /\bAFTERNOON\b/.test(upper)) return 'AF';
  if (/\bEV\b/.test(upper) || /\bEVENING\b/.test(upper)) return 'EV';
  return undefined;
}

export function resolvePatientAssignment(patient: ClinicalRecord, bookings: Booking[]): PatientAssignment {
  let machineId = patient.assignedMachineId;
  let shift: ShiftCode | undefined = patient.assignedShift;

  const patientBookings = bookings
    .filter(b => b.patient === patient.name && (!patient.pool || categoryForMachine(b.machine).key === patient.pool || machinePoolName(categoryForMachine(b.machine).key) === machinePoolName(patient.pool)))
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const booking of patientBookings) {
    if (!machineId && booking.machine) machineId = booking.machine;
    if (!shift) shift = shiftCodeFromText(booking.shift);
    if (machineId && shift) break;
  }

  const combinedSchedule = `${patient.sessionId || ''} ${patient.schedule || ''}`;
  if (!machineId) {
    const hdMatch = /HD-?(\d{1,2})/i.exec(combinedSchedule);
    if (hdMatch) machineId = Number(hdMatch[1]);
  }
  if (!shift) {
    shift = shiftCodeFromText(combinedSchedule);
  }
  if (!shift && patient.doctorForm?.assignedShift?.length) {
    shift = DOCTOR_SHIFT_TO_CODE[patient.doctorForm.assignedShift[0]];
  }

  return { machineId, shift };
}

export function parseIsoDateFromText(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(trimmed);
  if (isoMatch) return isoMatch[1];
  const dmyTextMatch = /\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/i.exec(trimmed);
  if (dmyTextMatch) {
    const parsed = new Date(dmyTextMatch[1]);
    if (!Number.isNaN(parsed.getTime())) return localDateKey(parsed);
  }
  const slashMatch = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(trimmed);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    const d = new Date(year, month - 1, day);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return localDateKey(d);
    }
  }
  return '';
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return localDateKey(d);
}

export function computeNextDatesFromCadence(frequencyDays: string, anchorIso: string, minIso: string, maxCount = 3): string[] {
  const raw = frequencyDays.trim().toLowerCase();
  if (!raw || !anchorIso) return [];

  const results: string[] = [];
  const pushIfNew = (iso: string) => {
    if (iso && iso >= minIso && !results.includes(iso)) results.push(iso);
  };

  const weekdaySet = (targetDays: number[]) => {
    let cursor = anchorIso < minIso ? minIso : addDaysIso(anchorIso, 1);
    let guard = 0;
    while (results.length < maxCount && guard < 42 && cursor) {
      const day = new Date(`${cursor}T12:00:00`).getDay();
      if (targetDays.includes(day)) pushIfNew(cursor);
      cursor = addDaysIso(cursor, 1);
      guard += 1;
    }
  };

  if ((/\bmon\b/.test(raw) && /\bwed\b/.test(raw)) || /\bmwf\b/.test(raw)) {
    weekdaySet([1, 3, 5]);
    return results;
  }
  if ((/\btue\b/.test(raw) && /\bthu\b/.test(raw)) || /\btts\b/.test(raw)) {
    weekdaySet([2, 4, 6]);
    return results;
  }
  if (/alternate|every\s*2\s*day|q2d|thrice|3\s*day|3x/.test(raw)) {
    const anchorDay = new Date(`${anchorIso}T12:00:00`).getDay();
    if (/3\s*day|thrice|3x/.test(raw) && [1, 3, 5].includes(anchorDay)) {
      weekdaySet([1, 3, 5]);
      return results;
    }
    if (/3\s*day|thrice|3x/.test(raw) && [2, 4, 6].includes(anchorDay)) {
      weekdaySet([2, 4, 6]);
      return results;
    }
    let cursor = addDaysIso(anchorIso, 2);
    let guard = 0;
    while (results.length < maxCount && guard < 30 && cursor) {
      pushIfNew(cursor);
      cursor = addDaysIso(cursor, 2);
      guard += 1;
    }
    return results;
  }
  if (/twice|2\s*day|2x/.test(raw)) {
    weekdaySet([1, 4]);
    return results;
  }
  if (/weekly|1\s*day|once\s*a\s*week/.test(raw)) {
    let cursor = addDaysIso(anchorIso, 7);
    let guard = 0;
    while (results.length < maxCount && guard < 12 && cursor) {
      pushIfNew(cursor);
      cursor = addDaysIso(cursor, 7);
      guard += 1;
    }
    return results;
  }
  if (/daily|every\s*day/.test(raw)) {
    let cursor = addDaysIso(anchorIso, 1);
    let guard = 0;
    while (results.length < maxCount && guard < 14 && cursor) {
      pushIfNew(cursor);
      cursor = addDaysIso(cursor, 1);
      guard += 1;
    }
    return results;
  }

  return [];
}

function formatScheduleDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })}, ${formatDateDDMMYYYY(d)}`;
}

export function patientNextSchedules(patient: ClinicalRecord, bookings: Booking[], machines: Machine[]): PatientNextSchedule[] {
  const today = localDateKey(new Date());
  const assignment = resolvePatientAssignment(patient, bookings);
  const shiftLabelFor = (code?: ShiftCode) => {
    const found = CLINICAL_SHIFTS.find(s => s.code === code);
    return found ? `${found.name} Shift (${found.time})` : 'Session pending';
  };
  const bayFor = (machineId?: number) => (machineId ? machines.find(m => m.id === machineId)?.bay : undefined);

  const items: PatientNextSchedule[] = [];
  const seenDates = new Set<string>();

  const upcomingBookings = bookings
    .filter(b => b.patient === patient.name && b.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.shift.localeCompare(b.shift));

  for (const booking of upcomingBookings) {
    const code = shiftCodeFromText(booking.shift);
    seenDates.add(booking.date);
    items.push({
      isoDate: booking.date,
      dateLabel: formatScheduleDateLabel(booking.date),
      shiftCode: code,
      shiftLabel: shiftLabelFor(code),
      machineId: booking.machine,
      bay: bayFor(booking.machine),
      source: 'Confirmed',
    });
  }

  const formExplicitDates = [
    patient.nurseForm?.nextHdDate,
    patient.doctorForm?.nextHdDate,
    parseIsoDateFromText(patient.nurseForm?.nextHdInstructions),
  ].filter((d): d is string => Boolean(d && d >= today));

  for (const isoDate of formExplicitDates) {
    if (seenDates.has(isoDate)) continue;
    seenDates.add(isoDate);
    items.push({
      isoDate,
      dateLabel: formatScheduleDateLabel(isoDate),
      shiftCode: assignment.shift,
      shiftLabel: shiftLabelFor(assignment.shift),
      machineId: assignment.machineId,
      bay: bayFor(assignment.machineId),
      source: 'Form date',
    });
  }

  const frequency = patient.doctorForm?.frequencyDays?.trim() || '';
  if (frequency) {
    const allPatientBookingDates = bookings
      .filter(b => b.patient === patient.name)
      .map(b => b.date)
      .sort();
    const latestBookingDate = allPatientBookingDates[allPatientBookingDates.length - 1] || '';
    const explicitLatest = formExplicitDates.sort().slice(-1)[0] || '';
    const anchorIso =
      [explicitLatest, latestBookingDate, parseIsoDateFromText(patient.schedule), patient.doctorForm?.reviewedDate]
        .filter(Boolean)
        .sort()
        .slice(-1)[0] || today;

    const plannedDates = computeNextDatesFromCadence(frequency, anchorIso, today, 3);
    for (const isoDate of plannedDates) {
      if (seenDates.has(isoDate)) continue;
      seenDates.add(isoDate);
      items.push({
        isoDate,
        dateLabel: formatScheduleDateLabel(isoDate),
        shiftCode: assignment.shift,
        shiftLabel: shiftLabelFor(assignment.shift),
        machineId: assignment.machineId,
        bay: bayFor(assignment.machineId),
        source: 'Alternate / Form plan',
      });
    }
  }

  return items.sort((a, b) => a.isoDate.localeCompare(b.isoDate)).slice(0, 3);
}

export const E1_COUNSELLING_ROWS: Omit<TechnicianItemCheckRow, 'performedDate' | 'responsibleStaffOutcome'>[] = [
  { key: 'treatment_schedule', label: 'Dialysis treatment and expected schedule explained' },
  { key: 'avf_cvc_care', label: 'AVF / CVC care, infection-warning signs' },
  { key: 'hbv_counselling', label: 'HBV immunisation / results counselling', performedDateAuto: true },
  { key: 'hcv_disclosure', label: 'HCV result disclosure, referral and treatment (if applicable)' },
  { key: 'medication_adherence', label: 'Medication adherence / reconciliation' },
  { key: 'fluid_diet_nutrition', label: 'Fluid restriction / diet / nutrition' },
  { key: 'consent_understanding', label: 'Consent recorded; patient/attender understanding' },
  { key: 'missed_dialysis_transport', label: 'Missed dialysis / transport or mobility issues' },
];

export const E1_RESPONSIBLE_STAFF_BY_KEY: Record<string, string> = {
  treatment_schedule: 'Nephrologist',
  avf_cvc_care: 'Nephrologist',
  hbv_counselling: 'Nephrologist',
  hcv_disclosure: 'Nephrologist',
  medication_adherence: 'Doctor- JR/PG',
  fluid_diet_nutrition: 'Dietician',
  consent_understanding: 'Nephrologist/Nurse',
  missed_dialysis_transport: 'Dialysis Technician',
};

export const DEFAULT_EXPOSURE_CATEGORIES = [
  'Blood transfusion & blood products details',
  'Hospitalization / surgery / invasive procedure',
  'External catheter insertion',
  'Injections / known occupational or other exposure',
  'Jaundice / previous HCV / HBV / treatment',
];

export const DEFAULT_DISCHARGE_CRITERIA_SPECS: Omit<DischargeCriterionRow, 'met' | 'actuals'>[] = [
  { key: 'pulse', label: 'Pulse (Between 50 – 110 / min)' },
  { key: 'bp', label: 'BP (SBP 110 – 210 mmHg / DBP 70 – 110 mmHg)' },
  { key: 'saturation', label: 'Saturation (> 90 %)' },
  { key: 'accessFunctioning', label: 'Access Functioning' },
  { key: 'bleeding', label: 'Bleeding from access' },
];

export function isDialysisActivePhase(patient: ClinicalRecord): boolean {
  return patient.status === 'In Session' || (Boolean(patient.dialysisStartedAt) && !patient.dialysisFinishedAt && patient.status !== 'Completed');
}

export function isDialysisFinishedPhase(patient: ClinicalRecord): boolean {
  return Boolean(patient.dialysisFinishedAt) || patient.status === 'Completed';
}

export function isIntradialyticSectionOpen(patient: ClinicalRecord): boolean {
  return isDialysisActivePhase(patient);
}

export function isPostDialyticSectionOpen(patient: ClinicalRecord): boolean {
  return isDialysisFinishedPhase(patient);
}

export function extractEmployeeId(actor?: string | null, fallbackName?: string): string {
  const candidates = [actor, fallbackName].filter((s): s is string => Boolean(s && s.trim()));
  for (const raw of candidates) {
    const paren = /\(([A-Z]{2,5}-[A-Z0-9-]+)\)/i.exec(raw);
    if (paren) return paren[1].toUpperCase();
    const direct = /\b([A-Z]{2,5}-(?:[0-9]{2,4}|[A-Z0-9]{2,12}))\b/.exec(raw);
    if (direct) return direct[1].toUpperCase();
    const matchedUser = QUERY_DIRECTORY.find(
      u => u.name.toLowerCase() === raw.trim().toLowerCase() || raw.toLowerCase().includes(u.name.toLowerCase())
    );
    if (matchedUser) return matchedUser.id;
  }
  return '';
}

export interface MachineHistoryPhoto {
  label: string;
  src: string;
}

export interface MachineHistoryRow {
  id: string;
  isoDate: string;
  dateDisplay: string;
  shift: string;
  eventType: 'Treatment Session' | 'Cleaning & Verification' | 'Safety Lock / Hold' | 'Maintenance';
  sessionId: string;
  patientName: string;
  uhid: string;
  cleaningImages: MachineHistoryPhoto[];
  verificationStatus: 'Verified & Unlocked' | 'Pending Verification' | 'Cleaning Due' | 'Complaint Raised' | 'N/A';
  verifiedBy: string;
  disinfectionDetail: string;
  lockStatus: 'Locked' | 'Unlocked' | 'Maintenance Lock';
  lockReason: string;
}

export function buildMachineHistoryRows(
  machine: Machine,
  bookings: Booking[],
  evidence: Evidence | undefined,
  queries: StaffQuery[],
  clinicalRecords: ClinicalRecord[],
  todayIso: string
): MachineHistoryRow[] {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const seed = VERIFICATION_SEEDS[machine.id];
  const defStaff = defaultMachineStaff(machine.id);
  const rows: MachineHistoryRow[] = [];

  const photosFromEvidence = (ev?: Evidence, s?: { photo: string }): MachineHistoryPhoto[] => {
    const out: MachineHistoryPhoto[] = [];
    if (ev?.photo) out.push({ label: 'External', src: ev.photo });
    else if (s?.photo) out.push({ label: 'External', src: s.photo });
    if (ev?.internalPhoto) out.push({ label: 'Internal', src: ev.internalPhoto });
    if (ev?.environmentPhoto) out.push({ label: 'Environment', src: ev.environmentPhoto });
    return out;
  };

  const formatDateDisp = (iso: string) => {
    return formatDateDDMMYYYY(iso, iso);
  };

  // 1. Commissioning & early historical cycle records (from start up to today)
  const assetCode = machine.asset || `HD${pad2(machine.id)}`;
  const groupCode = categoryForPool(machine.pool).code.split(' ')[0];
  const baseSamplePhoto =
    seed?.photo || 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=600&auto=format&fit=crop';

  const baselineSnapshots: Omit<MachineHistoryRow, 'id' | 'dateDisplay'>[] = [
    {
      isoDate: '2025-11-01',
      shift: 'MR',
      eventType: 'Maintenance',
      sessionId: `${assetCode}-INIT-0001`,
      patientName: 'Biomedical Commissioning',
      uhid: '—',
      cleaningImages: [{ label: 'Commissioning', src: baseSamplePhoto }],
      verificationStatus: 'Verified & Unlocked',
      verifiedBy: 'Anitha Kumar (ADM-001)',
      disinfectionDetail: 'Initial thermal citric calibration 85°C · RO water conductivity pass',
      lockStatus: 'Unlocked',
      lockReason: 'None — Initial biomedical clearance passed',
    },
    {
      isoDate: '2025-11-24',
      shift: 'MR',
      eventType: 'Treatment Session',
      sessionId: `1024-${assetCode}-${groupCode}-241125-MR-0001`,
      patientName: PATIENTS[machine.id % PATIENTS.length],
      uhid: `2563-102${4 + (machine.id % 4)}`,
      cleaningImages: [{ label: 'External', src: baseSamplePhoto }],
      verificationStatus: 'Verified & Unlocked',
      verifiedBy: 'Dr. Meera Raman (DOC-003)',
      disinfectionDetail: `Thermal Citric 85°C · Run #${7100 + machine.id} · Cleaned by ${machine.technician || defStaff.technician}`,
      lockStatus: 'Unlocked',
      lockReason: 'Post-session safety HOLD cleared after Doctor verification',
    },
    {
      isoDate: '2026-06-18',
      shift: 'AF',
      eventType: 'Safety Lock / Hold',
      sessionId: `1025-${assetCode}-${groupCode}-180626-AF-0009`,
      patientName: 'Scheduled Sanitization Audit',
      uhid: '—',
      cleaningImages: [{ label: 'External', src: baseSamplePhoto }],
      verificationStatus: 'Verified & Unlocked',
      verifiedBy: 'Dr. Arvind Kumar (DOC-004)',
      disinfectionDetail: `Weekly 12h Deep-Clean & Peracetic 0.2% · Run #${7800 + machine.id}`,
      lockStatus: 'Unlocked',
      lockReason: 'Scheduled weekly deep-clean HOLD released on cycle pass',
    },
  ];

  baselineSnapshots.forEach((b, idx) => {
    rows.push({
      ...b,
      id: `hist-base-${machine.id}-${idx}`,
      dateDisplay: formatDateDisp(b.isoDate),
    });
  });

  // 2. Live & scheduled bookings for this machine up to today (plus scheduled today)
  const machineBookings = bookings
    .filter(b => b.machine === machine.id && b.date <= todayIso)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const b of machineBookings) {
    const rec = clinicalRecords.find(r => r.name === b.patient || r.sessionId === b.id);
    const isCurrentHold = b.date === todayIso && (machine.status === 'HOLD' || machine.status === 'PENDING VERIFICATION');
    const imgs = b.date === todayIso ? photosFromEvidence(evidence, seed) : [{ label: 'External', src: baseSamplePhoto }];
    const verStatus: MachineHistoryRow['verificationStatus'] =
      machine.status === 'PENDING VERIFICATION' && b.date === todayIso
        ? 'Pending Verification'
        : machine.status === 'HOLD' && b.date === todayIso
          ? 'Cleaning Due'
          : 'Verified & Unlocked';

    rows.push({
      id: `hist-bk-${b.id}`,
      isoDate: b.date,
      dateDisplay: formatDateDisp(b.date),
      shift: b.shift,
      eventType: 'Treatment Session',
      sessionId: b.id,
      patientName: b.patient,
      uhid: rec?.uhid || rec?.id || '—',
      cleaningImages: imgs,
      verificationStatus: verStatus,
      verifiedBy:
        verStatus === 'Verified & Unlocked'
          ? 'Dr. Meera Raman (DOC-003)'
          : verStatus === 'Pending Verification'
            ? 'Awaiting Doctor Review'
            : 'Pending Cleaning',
      disinfectionDetail:
        evidence && b.date === todayIso
          ? `${evidence.cycle} · Run #${evidence.run} · Cleaned by ${evidence.cleanedByName || machine.technician || defStaff.technician}`
          : `${b.dialyzer || 'High-flux F6'} · ${b.duration || 4}h session · Thermal Citric 85°C`,
      lockStatus: isCurrentHold ? 'Locked' : 'Unlocked',
      lockReason: isCurrentHold
        ? machine.lockReason || 'Dialysis completed. Mandatory safety HOLD awaiting cleaning verification.'
        : 'Completed & cleared',
    });
  }

  // 3. Live cleaning evidence & verification queue entry (if present and not already duplicated)
  if (evidence || seed) {
    const imgs = photosFromEvidence(evidence, seed);
    const runId = evidence?.run || seed?.run || '8921';
    const cycle = evidence?.cycle || seed?.cycle || 'Thermal Citric 85°C';
    const cleaner = evidence?.cleanedByName || seed?.tech || machine.technician || defStaff.technician;
    const sess = evidence?.sessionId || seed?.session || `${assetCode}-CLN-${runId}`;
    const verStatus: MachineHistoryRow['verificationStatus'] =
      machine.status === 'PENDING VERIFICATION'
        ? 'Pending Verification'
        : machine.status === 'HOLD'
          ? 'Cleaning Due'
          : 'Verified & Unlocked';

    rows.push({
      id: `hist-ev-${machine.id}-${runId}`,
      isoDate: evidence?.submittedAt ? evidence.submittedAt.slice(0, 10) : todayIso,
      dateDisplay: evidence?.submittedAt ? formatDateDisp(evidence.submittedAt.slice(0, 10)) : formatDateDisp(todayIso),
      shift: 'Current',
      eventType: 'Cleaning & Verification',
      sessionId: sess,
      patientName: 'Turnover Cleaning Log',
      uhid: '—',
      cleaningImages: imgs,
      verificationStatus: verStatus,
      verifiedBy: verStatus === 'Verified & Unlocked' ? 'Dr. Meera Raman (DOC-003)' : 'Pending Doctor Unlock',
      disinfectionDetail: `${cycle} · Run #${runId} · Cleaned by ${cleaner}`,
      lockStatus: machine.adminLocked ? 'Maintenance Lock' : machine.status === 'HOLD' || machine.status === 'PENDING VERIFICATION' ? 'Locked' : 'Unlocked',
      lockReason:
        machine.lockReason ||
        (machine.status === 'PENDING VERIFICATION'
          ? 'Awaiting Doctor cleaning verification & unlock authorization'
          : machine.status === 'HOLD'
            ? 'Post-dialysis HOLD — cleaning evidence required'
            : 'Verified & released'),
    });
  }

  // 4. Cleaning complaints & queries linked to this machine
  for (const q of queries.filter(item => item.cleaning?.machineId === machine.id)) {
    const complaintPhotos: MachineHistoryPhoto[] = q.messages.flatMap((m, idx) =>
      (m.photos || []).map((p, pIdx) => ({ label: p.name || `Complaint ${idx + 1}.${pIdx + 1}`, src: p.data }))
    );
    const firstBody = q.messages[0]?.body || 'Cleaning quality complaint raised';
    const iso = q.messages[0]?.createdAt?.slice(0, 10) || todayIso;
    rows.push({
      id: `hist-q-${q.id}`,
      isoDate: iso,
      dateDisplay: formatDateDisp(iso),
      shift: 'Audit',
      eventType: 'Safety Lock / Hold',
      sessionId: q.cleaning?.status || q.id,
      patientName: `Complaint · ${q.recipientName}`,
      uhid: '—',
      cleaningImages: complaintPhotos,
      verificationStatus: q.cleaning?.status === 'Verified' ? 'Verified & Unlocked' : 'Complaint Raised',
      verifiedBy: q.senderName,
      disinfectionDetail: `${q.subject} · ${q.messages.length} message(s)`,
      lockStatus: q.cleaning?.status === 'Verified' ? 'Unlocked' : 'Locked',
      lockReason: `Cleaning complaint: ${firstBody}`,
    });
  }

  // 5. Active machine HOLD / Maintenance lock if not already captured
  if (machine.status === 'HOLD' || machine.status === 'MAINTENANCE' || machine.adminLocked) {
    const alreadyHasLock = rows.some(r => r.isoDate === todayIso && r.lockStatus !== 'Unlocked');
    if (!alreadyHasLock) {
      rows.push({
        id: `hist-lock-${machine.id}`,
        isoDate: todayIso,
        dateDisplay: formatDateDisp(todayIso),
        shift: 'Live',
        eventType: machine.status === 'MAINTENANCE' || machine.adminLocked ? 'Maintenance' : 'Safety Lock / Hold',
        sessionId: seed?.session || `${assetCode}-LOCK-LIVE`,
        patientName: machine.status === 'MAINTENANCE' ? 'Biomedical Engineering' : 'Safety Interlock',
        uhid: '—',
        cleaningImages: photosFromEvidence(evidence, seed),
        verificationStatus: machine.status === 'HOLD' ? 'Cleaning Due' : 'N/A',
        verifiedBy: machine.adminLocked ? 'Anitha Kumar (ADM-001)' : 'System Interlock',
        disinfectionDetail: machine.status === 'MAINTENANCE' ? 'Offline for biomedical calibration / chloramine check' : 'Safety interlock active',
        lockStatus: machine.adminLocked || machine.status === 'MAINTENANCE' ? 'Maintenance Lock' : 'Locked',
        lockReason:
          machine.lockReason ||
          (machine.status === 'MAINTENANCE'
            ? 'Biomedical maintenance & sanitization lock'
            : 'Dialysis completed. Machine locked on HOLD pending cleaning & Doctor unlock.'),
      });
    }
  }

  return rows.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
}

export interface MachineSessionHistoryRow {
  id: string;
  isoDate: string;
  dateDisplay: string;
  shift: 'MR' | 'AF' | 'EV';
  shiftWindow: string;
  sessionId: string;
  patientName: string;
  uhid: string;
  dialyzer: string;
  durationHours: string;
  ufSummary: string;
  startFinishTime: string;
  technician: string;
  nurse: string;
  doctor: string;
  sessionOutcome: 'Completed' | 'In Session' | 'Scheduled' | 'Held / Locked';
  lockReason: string;
}

export interface MachineCleaningLogRow {
  id: string;
  isoDate: string;
  dateDisplay: string;
  timeDisplay: string;
  cleaningLogId: string;
  linkedSessionId: string;
  disinfectionType: string;
  runNumber: string;
  cleanedBy: string;
  cleaningImages: MachineHistoryPhoto[];
  verificationStatus: 'Verified & Unlocked' | 'Pending Verification' | 'Cleaning Due' | 'Complaint Raised';
  verifiedBy: string;
  lockStatus: 'Unlocked' | 'Locked' | 'Maintenance Lock';
  lockReason: string;
}

const SESSION_PATIENTS_BY_GROUP: Record<'Positive' | 'HBV' | 'Negative' | 'Bridge', { name: string; uhid: string }[]> = {
  Positive: [
    { name: 'K. Ramamurthy', uhid: '2563-4412' },
    { name: 'S. Kumar', uhid: '2563-1026' },
    { name: 'M. Murugan', uhid: '2563-3411' },
    { name: 'V. Selvam', uhid: '2563-3309' },
  ],
  HBV: [
    { name: 'A. Fathima', uhid: '2563-1027' },
    { name: 'K. Natarajan', uhid: '2563-3512' },
  ],
  Negative: [
    { name: 'R. Krishnan', uhid: '2563-1024' },
    { name: 'M. Lakshmi', uhid: '2563-1025' },
    { name: 'P. Shanthi', uhid: '2563-2244' },
    { name: 'K. Venkatesh', uhid: '2563-4520' },
    { name: 'S. Anitha', uhid: '2563-4521' },
    { name: 'Revathi Mani', uhid: '2563-2212' },
  ],
  Bridge: [
    { name: 'Lakshmi Narayanan', uhid: '2563-2048' },
    { name: 'Joseph Daniel', uhid: '2563-4518' },
    { name: 'Selvi Kumar', uhid: '2563-4501' },
  ],
};

function fmtHistoryDate(iso: string): string {
  return formatDateDDMMYYYY(iso, iso);
}

function machinePatientPoolList(machine: Machine): { name: string; uhid: string }[] {
  if (machine.pool === 'HBV' || machine.id === 19) return SESSION_PATIENTS_BY_GROUP.HBV;
  const grp = machinePoolName(machine.pool);
  if (grp === 'Positive') return SESSION_PATIENTS_BY_GROUP.Positive;
  if (grp === 'Bridge') return SESSION_PATIENTS_BY_GROUP.Bridge;
  return SESSION_PATIENTS_BY_GROUP.Negative;
}

function recentOperatingDays(todayIso: string, count = 25): string[] {
  const base = new Date(`${todayIso}T12:00:00`);
  if (Number.isNaN(base.getTime())) return [todayIso];
  const dates: string[] = [];
  for (let offset = 0; dates.length < count && offset < 45; offset += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - offset);
    if (d.getDay() === 0 && offset > 0) continue; // Mon-Sat regular unit shifts (always keep today)
    dates.push(localDateKey(d));
  }
  // Include key early commissioning & periodic checkpoints up to today
  for (const milestone of ['2026-09-10', '2026-06-18', '2025-11-24']) {
    if (milestone < dates[dates.length - 1] && milestone <= todayIso) dates.push(milestone);
  }
  return dates;
}

export function buildMachineSessionHistory(
  machine: Machine,
  bookings: Booking[],
  evidence: Evidence | undefined,
  clinicalRecords: ClinicalRecord[],
  todayIso: string
): MachineSessionHistoryRow[] {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const defStaff = defaultMachineStaff(machine.id);
  const tech = machine.technician || defStaff.technician || 'Assigned Technician';
  const nurse = machine.nurse || defStaff.nurse || 'Assigned Nurse';
  const doc = machine.pgDoctor || defStaff.pgDoctor || 'Dr. Meera Raman (DOC-003)';
  const roster = machinePatientPoolList(machine);
  const shiftSpecs: { code: 'MR' | 'AF' | 'EV'; window: string }[] = [
    { code: 'MR', window: '07:00 AM - 11:00 AM' },
    { code: 'AF', window: '11:30 AM - 03:30 PM' },
    { code: 'EV', window: '04:00 PM - 08:00 PM' },
  ];
  const dialyzers = ['High-flux F6', 'Fresenius FX60', 'High-flux F8', 'Polyflux 17L'];
  const slotMap = new Map<string, MachineSessionHistoryRow>();

  // 1. Live & historical bookings for this machine up to today
  for (const b of bookings.filter(item => item.machine === machine.id && item.date <= todayIso)) {
    const shiftCode = (shiftCodeFromText(b.shift) || 'MR') as 'MR' | 'AF' | 'EV';
    const spec = shiftSpecs.find(s => s.code === shiftCode) || shiftSpecs[0];
    const rec = clinicalRecords.find(r => r.name === b.patient || r.sessionId === b.id);
    const isToday = b.date === todayIso;
    const isLockedToday = isToday && (machine.status === 'HOLD' || machine.status === 'PENDING VERIFICATION' || Boolean(machine.adminLocked));
    const outcome: MachineSessionHistoryRow['sessionOutcome'] =
      isToday && machine.status === 'IN-SESSION'
        ? 'In Session'
        : isLockedToday
          ? 'Held / Locked'
          : b.status === 'Confirmed' && isToday
            ? 'Scheduled'
            : 'Completed';

    slotMap.set(`${b.date}::${shiftCode}`, {
      id: `sess-bk-${b.id}`,
      isoDate: b.date,
      dateDisplay: fmtHistoryDate(b.date),
      shift: shiftCode,
      shiftWindow: spec.window,
      sessionId: b.id,
      patientName: b.patient,
      uhid: rec?.uhid || rec?.id || '2563-1024',
      dialyzer: b.dialyzer || dialyzers[machine.id % dialyzers.length],
      durationHours: `${b.duration || 4}h 00m`,
      ufSummary: rec?.nurseForm?.ufTargetVsAchieved || 'Target 2.2L / Achieved 2.1L',
      startFinishTime:
        rec?.dialysisStartedAt
          ? `${new Date(rec.dialysisStartedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} - ${rec.dialysisFinishedAt ? new Date(rec.dialysisFinishedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Ongoing'}`
          : spec.window,
      technician: tech,
      nurse,
      doctor: rec?.doctor || doc,
      sessionOutcome: outcome,
      lockReason: isLockedToday
        ? machine.lockReason || 'Post-session safety HOLD pending cleaning & Doctor verification.'
        : 'Session completed & cleared',
    });
  }

  // 2. Live clinical records assigned directly to this machine today
  for (const rec of clinicalRecords.filter(r => r.assignedMachineId === machine.id && r.sessionId)) {
    const shiftCode = (rec.assignedShift || 'MR') as 'MR' | 'AF' | 'EV';
    const dateKey = rec.dialysisStartedAt?.slice(0, 10) || rec.scheduledAt?.slice(0, 10) || todayIso;
    if (dateKey > todayIso || slotMap.has(`${dateKey}::${shiftCode}`)) continue;
    const spec = shiftSpecs.find(s => s.code === shiftCode) || shiftSpecs[0];
    slotMap.set(`${dateKey}::${shiftCode}`, {
      id: `sess-cr-${rec.id}-${dateKey}`,
      isoDate: dateKey,
      dateDisplay: fmtHistoryDate(dateKey),
      shift: shiftCode,
      shiftWindow: spec.window,
      sessionId: rec.sessionId!,
      patientName: rec.name,
      uhid: rec.uhid || rec.id,
      dialyzer: rec.doctorForm?.dialyserSpecification || dialyzers[machine.id % dialyzers.length],
      durationHours: rec.nurseForm?.actualDuration || '4h 00m',
      ufSummary: rec.nurseForm?.ufTargetVsAchieved || 'Target 2.3L / Achieved 2.2L',
      startFinishTime: spec.window,
      technician: tech,
      nurse,
      doctor: rec.doctor || doc,
      sessionOutcome: rec.status === 'In Session' ? 'In Session' : rec.status === 'Completed' ? 'Completed' : 'Scheduled',
      lockReason: rec.status === 'Completed' && machine.status === 'HOLD'
        ? machine.lockReason || 'Completed — awaiting machine cleaning verification'
        : 'Active / Scheduled clearance',
    });
  }

  // 3. Complete day-by-day session ledger across all shifts up to present day
  const days = recentOperatingDays(todayIso, 25);
  days.forEach((isoDate, dayIdx) => {
    const isToday = isoDate === todayIso;
    const singleTodaySession =
      machine.status === 'HOLD' ||
      machine.status === 'PENDING VERIFICATION' ||
      machine.status === 'MAINTENANCE' ||
      Boolean(machine.adminLocked);
    const activeShifts = isToday
      ? shiftSpecs.slice(0, singleTodaySession ? 1 : 2)
      : shiftSpecs.slice(0, (dayIdx + machine.id) % 4 === 0 ? 2 : 3);

    activeShifts.forEach((spec, sIdx) => {
      const key = `${isoDate}::${spec.code}`;
      if (slotMap.has(key)) return;

      const pat = roster[(dayIdx * 3 + sIdx + machine.id) % roster.length];
      const seq = 100 + dayIdx * 3 + sIdx + 1;
      const seedMatch = isToday && sIdx === 0 ? VERIFICATION_SEEDS[machine.id]?.session : undefined;
      const sessId = seedMatch || createSessionId(pat.uhid, machine, isoDate, spec.code, seq);
      const ufVal = (1.6 + ((dayIdx + sIdx + machine.id) % 12) * 0.1).toFixed(1);

      let outcome: MachineSessionHistoryRow['sessionOutcome'] = 'Completed';
      let lockReason = 'Completed & post-session cleaning verified';
      if (isToday) {
        if (sIdx === 0 && (machine.status === 'HOLD' || machine.status === 'PENDING VERIFICATION')) {
          outcome = 'Held / Locked';
          lockReason = machine.lockReason || (machine.status === 'PENDING VERIFICATION'
            ? 'Cleaning submitted — awaiting Doctor verification unlock'
            : 'Dialysis completed — machine locked on HOLD pending cleaning');
        } else if (sIdx === 1 && machine.status === 'IN-SESSION') {
          outcome = 'In Session';
          lockReason = 'Treatment currently active in bay';
        } else if (machine.status === 'MAINTENANCE' || machine.adminLocked) {
          outcome = 'Held / Locked';
          lockReason = machine.lockReason || 'Biomedical maintenance lock active';
        }
      }

      slotMap.set(key, {
        id: `sess-day-${machine.id}-${isoDate}-${spec.code}`,
        isoDate,
        dateDisplay: fmtHistoryDate(isoDate),
        shift: spec.code,
        shiftWindow: spec.window,
        sessionId: sessId,
        patientName: pat.name,
        uhid: pat.uhid,
        dialyzer: dialyzers[(dayIdx + sIdx + machine.id) % dialyzers.length],
        durationHours: '4h 00m',
        ufSummary: `Target ${ufVal}L / Achieved ${ufVal}L`,
        startFinishTime: spec.window,
        technician: tech,
        nurse,
        doctor: doc,
        sessionOutcome: outcome,
        lockReason,
      });
    });
  });

  const shiftOrder: Record<string, number> = { EV: 0, AF: 1, MR: 2 };
  return [...slotMap.values()].sort(
    (a, b) => b.isoDate.localeCompare(a.isoDate) || (shiftOrder[a.shift] ?? 9) - (shiftOrder[b.shift] ?? 9)
  );
}

export function buildMachineCleaningLogs(
  machine: Machine,
  sessions: MachineSessionHistoryRow[],
  evidence: Evidence | undefined,
  queries: StaffQuery[],
  todayIso: string
): MachineCleaningLogRow[] {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const assetCode = machine.asset || `HD${pad2(machine.id)}`;
  const seed = VERIFICATION_SEEDS[machine.id];
  const defStaff = defaultMachineStaff(machine.id);
  const cleanerDefault = evidence?.cleanedByName || seed?.tech || machine.technician || defStaff.technician || 'Assigned Technician';
  const basePhoto = seed?.photo || 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=600&auto=format&fit=crop';
  const livePhotos: MachineHistoryPhoto[] = [];
  if (evidence?.photo) livePhotos.push({ label: 'External', src: evidence.photo });
  else if (seed?.photo) livePhotos.push({ label: 'External', src: seed.photo });
  if (evidence?.internalPhoto) livePhotos.push({ label: 'Internal', src: evidence.internalPhoto });
  if (evidence?.environmentPhoto) livePhotos.push({ label: 'Environment', src: evidence.environmentPhoto });

  const endTimeByShift: Record<string, string> = { MR: '11:25 AM', AF: '03:50 PM', EV: '08:20 PM' };
  const logs: MachineCleaningLogRow[] = [];

  // 1. Commissioning baseline log
  logs.push({
    id: `cln-init-${machine.id}`,
    isoDate: '2025-11-01',
    dateDisplay: fmtHistoryDate('2025-11-01'),
    timeDisplay: '08:30 AM',
    cleaningLogId: `CLN-${assetCode}-0001`,
    linkedSessionId: `${assetCode}-INIT-0001`,
    disinfectionType: 'Commissioning Thermal Citric 85°C + RO Pass',
    runNumber: String(7000 + machine.id),
    cleanedBy: cleanerDefault,
    cleaningImages: [{ label: 'Commissioning', src: basePhoto }],
    verificationStatus: 'Verified & Unlocked',
    verifiedBy: 'Anitha Kumar (ADM-001)',
    lockStatus: 'Unlocked',
    lockReason: 'None — Initial biomedical disinfection verified',
  });

  // 2. Cleaning log paired to each historical / today completed or held session
  sessions.forEach((sess, idx) => {
    if (sess.sessionOutcome === 'In Session' || sess.sessionOutcome === 'Scheduled') return;
    const isLatestToday = sess.isoDate === todayIso && idx === 0;
    const runNo = isLatestToday && (evidence?.run || seed?.run)
      ? evidence?.run || seed?.run || '8921'
      : String(8900 - idx + machine.id);
    const cycle = isLatestToday && (evidence?.cycle || seed?.cycle)
      ? evidence?.cycle || seed?.cycle || 'Thermal Citric 85°C'
      : idx % 3 === 0
        ? 'Thermal Citric 85°C + Surface 1% Hypochlorite'
        : 'Peracetic 0.2% Chemical + External Wipe';

    let verStatus: MachineCleaningLogRow['verificationStatus'] = 'Verified & Unlocked';
    let verifiedBy = idx % 2 === 0 ? 'Dr. Meera Raman (DOC-003)' : 'Dr. Arvind Kumar (DOC-004)';
    let lockStatus: MachineCleaningLogRow['lockStatus'] = 'Unlocked';
    let lockReason = 'Post-dialysis cleaning verified & machine released';
    let imgs: MachineHistoryPhoto[] = [{ label: 'External', src: basePhoto }];

    if (isLatestToday) {
      imgs = livePhotos.length ? livePhotos : [{ label: 'External', src: basePhoto }];
      if (machine.status === 'PENDING VERIFICATION') {
        verStatus = 'Pending Verification';
        verifiedBy = 'Pending Doctor Review';
        lockStatus = 'Locked';
        lockReason = machine.lockReason || 'Cleaning photos submitted — awaiting Doctor verification';
      } else if (machine.status === 'HOLD') {
        verStatus = 'Cleaning Due';
        verifiedBy = 'Pending Cleaning Submission';
        lockStatus = 'Locked';
        lockReason = machine.lockReason || 'Post-session safety HOLD — dual disinfection due';
      } else if (machine.status === 'MAINTENANCE' || machine.adminLocked) {
        lockStatus = 'Maintenance Lock';
        lockReason = machine.lockReason || 'Biomedical maintenance lock active';
      }
    }

    logs.push({
      id: `cln-sess-${sess.id}`,
      isoDate: sess.isoDate,
      dateDisplay: sess.dateDisplay,
      timeDisplay: isLatestToday && seed?.time ? seed.time : endTimeByShift[sess.shift] || '11:25 AM',
      cleaningLogId: `CLN-${assetCode}-${runNo}`,
      linkedSessionId: sess.sessionId,
      disinfectionType: cycle,
      runNumber: runNo,
      cleanedBy: sess.technician,
      cleaningImages: imgs,
      verificationStatus: verStatus,
      verifiedBy,
      lockStatus,
      lockReason,
    });
  });

  // 3. Cleaning complaints / correction threads from queries
  for (const q of queries.filter(item => item.cleaning?.machineId === machine.id)) {
    const imgs: MachineHistoryPhoto[] = q.messages.flatMap((m, mIdx) =>
      (m.photos || []).map((p, pIdx) => ({ label: p.name || `Evidence ${mIdx + 1}.${pIdx + 1}`, src: p.data }))
    );
    const iso = q.messages[0]?.createdAt?.slice(0, 10) || todayIso;
    logs.push({
      id: `cln-q-${q.id}`,
      isoDate: iso,
      dateDisplay: fmtHistoryDate(iso),
      timeDisplay: new Date(q.messages[0]?.createdAt || Date.now()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      cleaningLogId: `CMP-${q.id.slice(0, 6).toUpperCase()}`,
      linkedSessionId: q.cleaning?.status || 'Audit Thread',
      disinfectionType: `${q.subject} · ${q.messages.length} thread message(s)`,
      runNumber: evidence?.run || seed?.run || 'AUDIT',
      cleanedBy: q.recipientName,
      cleaningImages: imgs,
      verificationStatus: q.cleaning?.status === 'Verified' ? 'Verified & Unlocked' : 'Complaint Raised',
      verifiedBy: q.senderName,
      lockStatus: q.cleaning?.status === 'Verified' ? 'Unlocked' : 'Locked',
      lockReason: `Cleaning complaint: ${q.messages[0]?.body || 'Correction requested'}`,
    });
  }

  return logs.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
}

export type WeeklyCleaningScope = 'All' | 'Group' | 'Specific';

export interface WeeklyCleaningConfig {
  autoSaturdayEveningLock: boolean;
  saturdayLockHour: number; // e.g., 18 (6:00 PM)
  scope: WeeklyCleaningScope;
  targetGroups: ('Positive' | 'Negative' | 'Bridge')[];
  targetMachineIds: number[];
  disinfectantCycle: string;
  contactMinutes: number;
  requireEndotoxinFlush: boolean;
  requireQualitySignoffForMonday: boolean;
  notes: string;
}

export interface WeeklyCleaningPhoto {
  label: string;
  data: string;
}

export interface WeeklyCleaningSubmission {
  machineId: number;
  submittedBy: string;
  submittedAt: string;
  cycle: string;
  notes: string;
  photo?: string;
  photos?: WeeklyCleaningPhoto[];
}

export interface WeeklyCleaningVerification {
  machineId: number;
  verifiedBy: string;
  verifiedAt: string;
}

export interface WeeklyCleaningRun {
  id: string;
  active: boolean;
  reason: 'Scheduled Saturday Evening Lock' | 'Declared by Quality';
  declaredBy: string;
  declaredAt: string;
  completedAt?: string;
  targetMachineIds: number[];
  submissions: Record<number, WeeklyCleaningSubmission>;
  verifications: Record<number, WeeklyCleaningVerification>;
}

export interface WeeklyCleaningState {
  config: WeeklyCleaningConfig;
  activeRun: WeeklyCleaningRun | null;
  historyRuns: WeeklyCleaningRun[];
  lastAutoSaturdayDate?: string;
}

export const DEFAULT_WEEKLY_CLEANING_STATE: WeeklyCleaningState = {
  config: {
    autoSaturdayEveningLock: true,
    saturdayLockHour: 18,
    scope: 'All',
    targetGroups: ['Positive', 'Negative', 'Bridge'],
    targetMachineIds: [],
    disinfectantCycle: 'Thermal Citric 85°C + Peracetic 0.2% Deep-Clean',
    contactMinutes: 45,
    requireEndotoxinFlush: true,
    requireQualitySignoffForMonday: true,
    notes: 'Saturday evening fleet lock. All machines require weekly deep-clean & Quality verification before Monday morning release.',
  },
  activeRun: null,
  historyRuns: [],
};
