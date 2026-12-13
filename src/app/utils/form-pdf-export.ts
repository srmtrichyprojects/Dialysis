import {
  Booking,
  CLINICAL_SHIFTS,
  ClinicalRecord,
  DoctorFormData,
  E1_COUNSELLING_ROWS,
  E1_RESPONSIBLE_STAFF_BY_KEY,
  INPATIENT_ADMISSIONS,
  Machine,
  NurseFormData,
  TechnicianFormData,
  defaultMachineStaff,
  extractEmployeeId,
  machinePoolName,
} from '../models/dialysis.models';
import {
  PdfCellSpec,
  PdfDocumentBuilder,
  PdfPageCanvas,
  PdfRgb,
  drawTsrmmchrcHeader,
  measurePdfText,
  wrapPdfText,
} from './pdf-builder';

const MARGIN_X = 30;
const CONTENT_W = 535; // 595 - 60
const BORDER_COLOR: PdfRgb = { r: 0.25, g: 0.25, b: 0.28 };
const HEAD_FILL: PdfRgb = { r: 0.96, g: 0.94, b: 0.95 };
const MAROON: PdfRgb = { r: 0.42, g: 0.11, b: 0.18 };
const DARK: PdfRgb = { r: 0.1, g: 0.12, b: 0.15 };
const MUTED: PdfRgb = { r: 0.35, g: 0.38, b: 0.43 };

function fmtDate(iso?: string): string {
  if (!iso) return '';
  const s = iso.trim();
  if (!s) return '';
  const d = new Date(s.length === 10 ? `${s}T12:00:00` : s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function fmtTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function val(s?: string | number | null): string {
  if (s === undefined || s === null) return '';
  return String(s).trim();
}

function drawSectionHeading(
  page: PdfPageCanvas,
  x: number,
  topY: number,
  title: string,
  empTag: string,
  subnote?: string
): number {
  const titleSize = 8.6;
  page.text(x, topY, title, { size: titleSize, bold: true, color: DARK });
  const titleW = measurePdfText(title, titleSize, true);
  page.text(x + titleW + 5, topY, `(${empTag})`, { size: 8.2, bold: true, color: MAROON });
  let nextY = topY + 5;
  if (subnote) {
    nextY += 6;
    for (const ln of wrapPdfText(subnote, CONTENT_W, 7.2)) {
      page.text(x, nextY, ln, { size: 7.2, color: MUTED });
      nextY += 8.8;
    }
    nextY -= 3;
  }
  return nextY;
}

function drawPageFooterNote(page: PdfPageCanvas, uhid: string, pageLabel: string): void {
  page.line(MARGIN_X, 814, MARGIN_X + CONTENT_W, 814, { r: 0.78, g: 0.78, b: 0.8 }, 0.4);
  page.text(MARGIN_X, 825, `Patient UHID: ${uhid}  |  TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE`, {
    size: 6.8,
    color: MUTED,
  });
  page.text(MARGIN_X + CONTENT_W, 825, pageLabel, {
    size: 6.8,
    bold: true,
    color: MUTED,
    align: 'right',
  });
}

function resolveTeam(patient: ClinicalRecord, machines: Machine[], bookings: Booking[]) {
  const booking = bookings.find(b => b.patient === patient.name);
  const hdMatch = /HD-?(\d+)/i.exec(patient.schedule || patient.sessionId || '');
  const mId = booking?.machine ?? (hdMatch ? Number(hdMatch[1]) : patient.assignedMachineId);
  const machine = mId ? machines.find(m => m.id === mId) : undefined;
  const def = machine ? defaultMachineStaff(machine.id) : null;
  return {
    machine,
    booking,
    nurse: machine?.nurse || def?.nurse || 'Assigned Nurse',
    tech: machine?.technician || def?.technician || 'Assigned Technician',
    mo: machine?.pgDoctor || def?.pgDoctor || 'Dialysis MO (JR/PG)',
    consultant: patient.doctor || 'Dr. Meera Raman',
  };
}

function empIdOrPending(primary?: string | null, ...fallbacks: (string | undefined | null)[]): string {
  for (const cand of [primary, ...fallbacks]) {
    if (!cand) continue;
    const id = extractEmployeeId(cand, cand);
    if (id) return id;
  }
  return 'Pending';
}

function padRows<T>(rows: T[], minCount: number, blankFactory: () => T): T[] {
  const out = [...rows];
  while (out.length < minCount) {
    out.push(blankFactory());
  }
  return out;
}

export interface CaseSheetPdfInput {
  patient: ClinicalRecord;
  nurseForm: NurseFormData;
  doctorForm: DoctorFormData;
  techForm: TechnicianFormData;
  machines: Machine[];
  bookings: Booking[];
  signOffRows: { stage: string; staff: string; stamp: string }[];
}

export function downloadCaseSheetPdf(input: CaseSheetPdfInput): void {
  const { patient: p, nurseForm: nf, doctorForm: df, techForm: tf, machines, bookings, signOffRows } = input;
  const team = resolveTeam(p, machines, bookings);
  const uhid = p.uhid || INPATIENT_ADMISSIONS.find(a => a.id === p.id)?.uhid || p.id;
  const doc = new PdfDocumentBuilder();

  const hasA1A2Data = Boolean(
    nf.a1a2UpdatedBy ||
      nf.dialysisType ||
      nf.primaryRenalDiagnosis ||
      nf.referringFacility ||
      p.intakeAt
  );
  const empA1 = nf.a1a2UpdatedBy
    ? empIdOrPending(nf.a1a2UpdatedBy)
    : empIdOrPending(hasA1A2Data ? 'OPD-014' : '');
  const empA2 = nf.a1a2UpdatedBy
    ? empIdOrPending(nf.a1a2UpdatedBy)
    : empIdOrPending(nf.primaryRenalDiagnosis || p.diagnosis ? team.consultant : '', hasA1A2Data ? 'OPD-014' : '');
  const empPriorities = nf.clinicalPriorities?.trim()
    ? empIdOrPending(nf.a1a2UpdatedBy, df.doctorUpdatedBy, team.consultant)
    : empIdOrPending(nf.a1a2UpdatedBy);

  const outsideFilled = (nf.outsideDialysis || []).some(r => r.centre || r.dates || r.sessions || r.access || r.recordAvailable);
  const exposureFilled = (nf.exposureHistory || []).some(r => r.dateFacility || r.source);
  const accessFilled = Boolean(nf.accessType || nf.accessSide || nf.anatomicalSite || p.access);
  const compFilled = (df.complicationRecords || []).some(r => r.dateAndDetails || r.accessEventIntervention || r.clinicianOutcome);

  const empA3 = nf.a3a5UpdatedBy
    ? empIdOrPending(nf.a3a5UpdatedBy)
    : outsideFilled
      ? empIdOrPending(df.doctorUpdatedBy, team.consultant)
      : 'Pending';
  const empA4 = nf.a3a5UpdatedBy
    ? empIdOrPending(nf.a3a5UpdatedBy)
    : exposureFilled
      ? empIdOrPending(df.doctorUpdatedBy, team.consultant)
      : 'Pending';
  const empA5 = nf.a3a5UpdatedBy
    ? empIdOrPending(nf.a3a5UpdatedBy)
    : accessFilled
      ? empIdOrPending(df.doctorUpdatedBy, team.consultant)
      : 'Pending';
  const empCompRecords = compFilled || nf.a3a5UpdatedBy || df.doctorUpdatedBy
    ? empIdOrPending(nf.a3a5UpdatedBy, df.doctorUpdatedBy, team.consultant)
    : 'Pending';

  const hasA6 = Boolean(
    df.doctorUpdatedBy ||
      df.submittedBy ||
      df.prescriptionFirstIssued ||
      df.modality ||
      df.dialyserSpecification ||
      df.qbQd
  );
  const empA6 = hasA6 ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : 'Pending';
  const hasPrescChange = (df.prescriptionChanges || []).some(r => r.changeDateTime || r.parameter || r.indication || r.newOrder);
  const empPrescChange = hasPrescChange ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : empA6;
  const empHcv = (df.hcvChronology || []).length
    ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant)
    : 'Pending';

  const acq = df.hcvAcquisitionSummary;
  const hasAcq = Boolean(
    acq?.lastAntiHcvNegDate ||
      acq?.lastRnaNegDate ||
      acq?.firstAntibodyPosDate ||
      acq?.firstRnaDetectableDate ||
      acq?.repeatSampleReport ||
      acq?.acquisitionIntervalAssessment
  );
  const empAcq = hasAcq || df.doctorUpdatedBy ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : 'Pending';

  const ref = df.suspectedInfectionReferral;
  const hasRef = Boolean(
    ref?.triggerDateResultClinician ||
      ref?.patientInformedDateStaff ||
      ref?.hiccReferralIdDate ||
      ref?.externalExposureReviewDate ||
      ref?.sequencingRef ||
      ref?.attributionAssessment
  );
  const empRef = hasRef || df.doctorUpdatedBy ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : 'Pending';

  const a7 = df.viralInterventions;
  const hasA7 = Boolean(a7?.hbvVaccineDoses || a7?.hivTreatment || a7?.previousHcvTreatmentSvr12);
  const empA7 = hasA7 || df.doctorUpdatedBy ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : 'Pending';

  const a8 = df.specialInfectionControl;
  const hasA8 = Boolean(a8?.specialistAdviceDate || a8?.patientPlacement || a8?.reference || a8?.machineAllocationPlan || a8?.hiccApproval);
  const empA8 = hasA8 || df.doctorUpdatedBy ? empIdOrPending(df.doctorUpdatedBy, df.submittedBy, team.consultant) : 'Pending';

  const hasD3 = Boolean(df.d3ReviewDate || df.d3FindingsInfectionStatus || df.d3SpecificInstructionNextDue);
  const empD3 = hasD3 || df.doctorUpdatedBy
    ? empIdOrPending(df.doctorUpdatedBy, df.d3SpecialistNameSignature, team.consultant)
    : 'Pending';

  const hasE1 = (nf.e1Checks || []).some(r => r.performedDate || r.outcome || r.signature);
  const empE1 = nf.e1UpdatedBy ? empIdOrPending(nf.e1UpdatedBy) : hasE1 ? empIdOrPending(team.nurse) : 'Pending';

  const hasE2 = (nf.attendanceDeviations || []).some(r => r.scheduledDateTime || r.attendanceSession || r.reasonContacted || r.medicalDecisionDate);
  const empE2 = nf.e2UpdatedBy ? empIdOrPending(nf.e2UpdatedBy) : hasE2 ? empIdOrPending(df.doctorUpdatedBy, team.consultant) : 'Pending';

  const hasE3 = (nf.capaLinkage || []).some(r => r.reference || r.actionDueDate || r.closureEvidence);
  const empE3 = nf.e3UpdatedBy ? empIdOrPending(nf.e3UpdatedBy) : hasE3 ? empIdOrPending(team.nurse) : 'Pending';

  const empSignOff = empIdOrPending(df.doctorUpdatedBy, nf.postDialysisUpdatedBy, tf.submittedBy, team.consultant);

  // ==================== PAGE 1 OF 6 ====================
  const p1 = doc.addPage('portrait');
  let y = drawTsrmmchrcHeader(
    p1,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 1 of 6'
  );
  y += 4;
  y = drawSectionHeading(p1, MARGIN_X, y, 'A1. Identification and service enrollment:', empA1);

  const a1TopCols = [150, 130, 120, 135]; // 535
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    a1TopCols,
    [
      { text: 'Patient name / UHID', bold: true, fill: HEAD_FILL },
      { text: 'Profile opened (date/time)', bold: true, fill: HEAD_FILL },
      { text: 'Dialysis vintage', bold: true, fill: HEAD_FILL },
      { text: 'Next Scheduled review', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.8, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    a1TopCols,
    [
      { text: `${p.name} / ${uhid}` },
      { text: fmtDateTime(p.intakeAt) || 'Registered' },
      { text: val(nf.dialysisVintage) },
      { text: val(nf.nextScheduledReview) || 'Every 3 months' },
    ],
    { fontSize: 7.8, minHeight: 28, padY: 4, border: BORDER_COLOR }
  );

  y += 10;
  const twoCols = [267, 268]; // 535
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Attender name / relationship / phone:\n${val(p.attenderName)} ${p.attender ? '· ' + p.attender : ''}` },
      { text: `Mobile number / address:\n${val(p.phone)}${p.address ? ' · ' + p.address : ''}` },
    ],
    { fontSize: 7.8, minHeight: 34, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialysis medical officer / JR/PG:\n${team.mo}` },
      { text: `Nephrologist / consultant:\n${team.consultant}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Date registered at TSRM:\n${fmtDate(p.intakeAt) || ''}` },
      {
        text: 'Type: HD :',
        checkboxes: [
          { label: 'Maintenance', checked: nf.dialysisType === 'Maintenance' },
          { label: 'Acute', checked: nf.dialysisType === 'Acute' },
          { label: 'Temporary', checked: nf.dialysisType === 'Temporary' },
        ],
      },
    ],
    { fontSize: 7.8, minHeight: 36, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Referring facility and contact :\n${val(nf.referringFacility)}` },
      { text: `First dialysis date (any centre):\n${fmtDate(nf.firstDialysisDate)}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialysis nursing in-charge:\n${team.nurse}` },
      { text: `Dialysis technician :\n${team.tech}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );

  y += 14;
  y = drawSectionHeading(p1, MARGIN_X, y, 'A2. Baseline clinical and renal profile:', empA2);
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Primary renal diagnosis / CKD cause :\n${val(nf.primaryRenalDiagnosis || p.diagnosis)}` },
      { text: `CKD stage:\n${val(nf.ckdStage)}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Diabetes / hypertension / cardiovascular disease:\n${val(nf.comorbidities)}` },
      { text: `Other comorbidities / immunosuppression :\n${val(nf.otherComorbidities)}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Allergies / previous adverse reactions :\n${val(nf.allergies)}` },
      { text: `Residual urine output (mL/day):\n${val(nf.residualUrineOutput)}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Usual dry weight (kg):\n${val(nf.usualDryWeight || p.vitals?.dry)}` },
      { text: `Mobility / fall / frailty risk :\n${val(nf.mobilityFallRisk)}` },
    ],
    { fontSize: 7.8, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );
  y = p1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Pain : ${val(nf.painAssessment)}\n\nNutrition concerns : ${val(nf.nutritionConcerns)}` },
      { text: `Transplant history : ${val(nf.transplantHistory)}\n\nPD history : ${val(nf.pdHistory)}` },
    ],
    { fontSize: 7.8, minHeight: 42, padY: 4, border: BORDER_COLOR }
  );
  drawPageFooterNote(p1, uhid, 'Case Sheet Page 1 of 6');

  // ==================== PAGE 2 OF 6 ====================
  const p2 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    p2,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 2 of 6'
  );
  y += 2;
  y = drawSectionHeading(p2, MARGIN_X, y, 'Relevant clinical history, examination and treatment priorities:', empPriorities);
  if (nf.clinicalPriorities?.trim()) {
    y = p2.drawTableRow(
      MARGIN_X,
      y,
      [CONTENT_W],
      [{ text: nf.clinicalPriorities }],
      { fontSize: 7.6, minHeight: 22, padY: 3.5, border: BORDER_COLOR }
    );
  } else {
    y += 14;
  }

  y += 6;
  p2.text(MARGIN_X, y, 'A3-A5. Dialysis history, exposure and vascular access:', { size: 8.5, bold: true, color: DARK });
  y += 10;
  p2.text(
    MARGIN_X,
    y,
    'Maintain historical and interval updates. Patient-reported exposure and documentary confirmation must be distinguishable.',
    { size: 7.4, color: MUTED }
  );
  y += 12;

  y = drawSectionHeading(p2, MARGIN_X, y, 'A3. Outside dialysis and transfer history - Document proof annexured:', empA3);
  const a3Cols = [135, 115, 65, 95, 125]; // 535
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    a3Cols,
    [
      { text: 'Centre / location', bold: true, fill: HEAD_FILL },
      { text: 'From-to dates', bold: true, fill: HEAD_FILL },
      { text: 'Sessions', bold: true, fill: HEAD_FILL },
      { text: 'Access', bold: true, fill: HEAD_FILL },
      { text: 'Record available?', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.5, padY: 3.5, border: BORDER_COLOR }
  );
  const a3Rows = padRows(nf.outsideDialysis || [], 4, () => ({
    centre: '',
    dates: '',
    sessions: '',
    access: '',
    recordAvailable: '' as const,
  }));
  for (const r of a3Rows.slice(0, 5)) {
    y = p2.drawTableRow(
      MARGIN_X,
      y,
      a3Cols,
      [
        { text: val(r.centre) },
        { text: val(r.dates) },
        { text: val(r.sessions) },
        { text: val(r.access) },
        { text: val(r.recordAvailable) || 'Yes / No / Pending' },
      ],
      { fontSize: 7.4, minHeight: 20, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 10;
  y = drawSectionHeading(p2, MARGIN_X, y, 'A4. Blood-borne infection and healthcare exposure history - Annexure to be attached:', empA4);
  const a4Cols = [190, 185, 160]; // 535
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    a4Cols,
    [
      { text: 'Exposure Category', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Date & Facility details', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Source: Patient reports / Documents', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.5, padY: 3.5, border: BORDER_COLOR }
  );
  for (const r of nf.exposureHistory || []) {
    y = p2.drawTableRow(
      MARGIN_X,
      y,
      a4Cols,
      [
        { text: r.category },
        { text: val(r.dateFacility) },
        { text: val(r.source) },
      ],
      { fontSize: 7.4, minHeight: 22, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 10;
  y = drawSectionHeading(p2, MARGIN_X, y, 'A5. Vascular access master:', empA5);
  const a5TopCols = [68, 68, 88, 92, 68, 151]; // 535
  const at = (nf.accessType || p.access || '').toLowerCase();
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    a5TopCols,
    [
      { text: 'AVF', checkboxes: [{ label: '', checked: at === 'avf' || at.includes('fistula') }] },
      { text: 'AVG', checkboxes: [{ label: '', checked: at === 'avg' || at.includes('graft') }] },
      { text: 'Tunneled CVC', checkboxes: [{ label: '', checked: at.includes('tunneled') && !at.includes('non-tunneled') }] },
      { text: 'Non-Tunneled CVC', checkboxes: [{ label: '', checked: at.includes('non-tunneled') }] },
      { text: 'TDC', checkboxes: [{ label: '', checked: at === 'tdc' }] },
      { text: 'Permcath', checkboxes: [{ label: '', checked: at.includes('permcath') }] },
    ],
    { fontSize: 7.5, minHeight: 30, padY: 3.5, border: BORDER_COLOR }
  );
  const a5SideCols = [136, 75, 75, 249]; // 535
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    a5SideCols,
    [
      { text: 'Access side', bold: true, fill: HEAD_FILL },
      { text: 'Right', checkboxes: [{ label: '', checked: nf.accessSide === 'Right' }] },
      { text: 'Left', checkboxes: [{ label: '', checked: nf.accessSide === 'Left' }] },
      { text: `anatomical site: ${val(nf.anatomicalSite)}` },
    ],
    { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Creation / insertion date:\n${fmtDate(nf.accessCreationDate)}` },
      { text: `Last access assessment date:\n${fmtDate(nf.lastAccessAssessmentDate)}` },
    ],
    { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Thrill / bruit at AVF:\n${val(nf.accessThrillBruit)}` },
      { text: `Access location:\n${val(nf.accessLocation || p.accessLocation)}` },
    ],
    { fontSize: 7.5, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p2.drawTableRow(
    MARGIN_X,
    y,
    [CONTENT_W],
    [{ text: `Prior infections / Thrombosis / Interventions :\n${val(nf.priorAccessEvents)}` }],
    { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  drawPageFooterNote(p2, uhid, 'Case Sheet Page 2 of 6');

  // ==================== PAGE 3 OF 6 ====================
  const p3 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    p3,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 3 of 6'
  );
  y += 2;
  y = drawSectionHeading(p3, MARGIN_X, y, 'Date of Complication & Details:', empCompRecords);
  const compCols = [165, 195, 175]; // 535
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    compCols,
    [
      { text: 'Date of Complication & Details', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Access event / Complication / Intervention', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Treating Clinician / Outcome', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.6, padY: 3.5, border: BORDER_COLOR }
  );
  const compRows = padRows(df.complicationRecords || [], 3, () => ({
    dateAndDetails: '',
    accessEventIntervention: '',
    clinicianOutcome: '',
  }));
  for (const r of compRows.slice(0, 4)) {
    y = p3.drawTableRow(
      MARGIN_X,
      y,
      compCols,
      [
        { text: val(r.dateAndDetails) },
        { text: val(r.accessEventIntervention) },
        { text: val(r.clinicianOutcome) },
      ],
      { fontSize: 7.4, minHeight: 20, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 8;
  p3.text(
    MARGIN_X,
    y,
    `Patient-specific access precautions / planned intervention: ${val(nf.precautionsAdvisoryRef)}`,
    { size: 8, bold: true, color: DARK }
  );
  y += 11;
  p3.text(MARGIN_X, y, 'A6-A8. Standing dialysis prescription and infection baseline', { size: 8.2, bold: true, color: DARK });
  y += 11;
  y = drawSectionHeading(p3, MARGIN_X, y, 'A6. Physician-authorised standing dialysis prescription:', empA6);

  // Row 1 of A6: Prescription issued/reviewed | Frequency days | Assigned shift (M/A/E)
  const a6Row1Cols = [250, 120, 55, 55, 55]; // 535
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    a6Row1Cols,
    [
      { text: `Prescription first issued: ${fmtDate(df.prescriptionFirstIssued)}\nReviewed date : ${fmtDate(df.reviewedDate)}` },
      { text: `Frequency days:\n${val(df.frequencyDays)}` },
      {
        text: 'Assigned shift',
        colSpan: 3,
        align: 'center',
        bold: true,
        fill: HEAD_FILL,
        checkboxes: [
          { label: 'M', checked: (df.assignedShift || []).includes('M') },
          { label: 'A', checked: (df.assignedShift || []).includes('A') },
          { label: 'E', checked: (df.assignedShift || []).includes('E') },
        ],
      },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 3.5, border: BORDER_COLOR }
  );
  const a6Row2Cols = [85, 85, 165, 200]; // 535
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    a6Row2Cols,
    [
      { text: `Modality\n${val(df.modality)}` },
      { text: `Membrane\n${val(df.membrane)}` },
      { text: `Dialyser specification\n${val(df.dialyserSpecification)}` },
      { text: `Session duration (min): ${val(df.sessionDurationMin)}${df.nextHdDate ? '\nNext HD: ' + fmtDate(df.nextHdDate) : ''}` },
    ],
    { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Qb (mL/min) / Qd (mL/min)\n${val(df.qbQd)}` },
      { text: `Target dry weight / Usual UF plan\n${val(df.targetDryWeightUfPlan)}` },
    ],
    { fontSize: 7.5, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialysate Na / K / Ca / HCO3\n${val(df.dialysateComposition)}` },
      { text: `Dialysate Temperature\n${val(df.dialysateTemperature)}` },
    ],
    { fontSize: 7.5, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Anticoagulation Agent and dose\n${val(df.anticoagulationAgentDose)}` },
      { text: `Regular Medicines (ESA / iron / other) Dose and Frequency :\n${val(df.regularMedicinesDoseFrequency)}` },
    ],
    { fontSize: 7.5, minHeight: 30, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(p3, MARGIN_X, y, 'Prescription Change / Modification Records:', empPrescChange);
  const pcCols = [80, 95, 115, 110, 135]; // 535
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    pcCols,
    [
      { text: 'Change Date/time', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Parameter', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Indication', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'New order', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Authorized prescriber / reg no.', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.4, padY: 3, border: BORDER_COLOR }
  );
  const pcRows = padRows(df.prescriptionChanges || [], 3, () => ({
    changeDateTime: '',
    parameter: '',
    indication: '',
    newOrder: '',
    authorizedPrescriberRegNo: '',
  }));
  for (const r of pcRows.slice(0, 4)) {
    y = p3.drawTableRow(
      MARGIN_X,
      y,
      pcCols,
      [
        { text: val(r.changeDateTime) },
        { text: val(r.parameter) },
        { text: val(r.indication) },
        { text: val(r.newOrder) },
        { text: val(r.authorizedPrescriberRegNo) },
      ],
      { fontSize: 7.3, minHeight: 18, padY: 2.8, border: BORDER_COLOR }
    );
  }

  y += 10;
  y = drawSectionHeading(p3, MARGIN_X, y, 'HCV chronology - preserve the laboratory method and the entire result sequence:', empHcv);
  const hcvCols = [105, 115, 130, 65, 120]; // 535
  y = p3.drawTableRow(
    MARGIN_X,
    y,
    hcvCols,
    [
      { text: 'Specimen date', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Anti-HCV assay / result', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'RNA: result / IU/mL / LoD', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'ALT', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Lab report ID', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.4, padY: 3, border: BORDER_COLOR }
  );
  const hcvRows = padRows(df.hcvChronology || [], 5, () => ({
    id: '',
    specimenDate: '',
    antiHcvAssayResult: '',
    rnaResultIuMlLod: '',
    alt: '',
    labReportId: '',
    source: 'Doctor' as const,
  }));
  for (const r of hcvRows.slice(0, 6)) {
    y = p3.drawTableRow(
      MARGIN_X,
      y,
      hcvCols,
      [
        { text: fmtDate(r.specimenDate) },
        { text: val(r.antiHcvAssayResult) },
        { text: val(r.rnaResultIuMlLod) },
        { text: val(r.alt) },
        { text: val(r.labReportId) },
      ],
      { fontSize: 7.3, minHeight: 20, padY: 3, border: BORDER_COLOR }
    );
  }
  drawPageFooterNote(p3, uhid, 'Case Sheet Page 3 of 6');

  // ==================== PAGE 4 OF 6 ====================
  const p4 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    p4,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 4 of 6'
  );
  y += 2;
  y = drawSectionHeading(p4, MARGIN_X, y, 'HCV Acquisition Interval Assessment:', empAcq);
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Last confirmed anti-HCV negative date:\n${fmtDate(acq?.lastAntiHcvNegDate)}` },
      { text: `Last confirmed HCV RNA negative date:\n${fmtDate(acq?.lastRnaNegDate)}` },
    ],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `First antibody positive date:\n${fmtDate(acq?.firstAntibodyPosDate)}` },
      { text: `First confirmed RNA-detectable date:\n${fmtDate(acq?.firstRnaDetectableDate)}` },
    ],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Repeat sample / confirmation report:\n${val(acq?.repeatSampleReport)}` },
      { text: `Assessment of possible acquisition interval:\n${val(acq?.acquisitionIntervalAssessment)}` },
    ],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(p4, MARGIN_X, y, 'Referral for suspected newly detected infection:', empRef);
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Trigger date / result / clinician informed\n${val(ref?.triggerDateResultClinician)}` },
      { text: `Patient informed date / staff\n${val(ref?.patientInformedDateStaff)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `HICC referral ID / notification date\n${val(ref?.hiccReferralIdDate)}` },
      { text: `External exposure review date\n${fmtDate(ref?.externalExposureReviewDate)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Sequencing reference (if available)\n${val(ref?.sequencingRef)}` },
      { text: `Attribution assessment / reviewer / date\n${val(ref?.attributionAssessment)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(p4, MARGIN_X, y, 'A7a. Intervention Done for Viral Infections:', empA7);
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [{ text: 'HBV vaccine doses / dates / response', bold: true }, { text: val(a7?.hbvVaccineDoses) }],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [{ text: 'HIV treatment', bold: true }, { text: val(a7?.hivTreatment) }],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [{ text: 'Previous HCV treatment / SVR12 and date', bold: true }, { text: val(a7?.previousHcvTreatmentSvr12) }],
    { fontSize: 7.6, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(p4, MARGIN_X, y, 'A8. Special infection-control instruction (only if authorised):', empA8);
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Specialist advice date: ${fmtDate(a8?.specialistAdviceDate)}` },
      { text: `Patient placement: ${val(a8?.patientPlacement)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Reference: ${val(a8?.reference)}` },
      { text: `Machine allocation plan: ${val(a8?.machineAllocationPlan)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `HICC approval: ${val(a8?.hiccApproval)}` },
      { text: `Planned reassessment: ${val(a8?.plannedReassessment)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Date: ${fmtDate(a8?.approvalDate)}` },
      { text: `Review date: ${fmtDate(a8?.reviewDate)}` },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(p4, MARGIN_X, y, 'D3. Infectious disease / infection-control specialist advisory:', empD3);
  const d3Cols = [95, 155, 165, 120]; // 535
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    d3Cols,
    [
      { text: 'Review date', bold: true, fill: HEAD_FILL },
      { text: 'Findings / assessed infection status', bold: true, fill: HEAD_FILL },
      { text: 'Specific instruction and next due date', bold: true, fill: HEAD_FILL },
      { text: 'Specialist name / signature', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.4, padY: 3.2, border: BORDER_COLOR }
  );
  y = p4.drawTableRow(
    MARGIN_X,
    y,
    d3Cols,
    [
      { text: fmtDate(df.d3ReviewDate) },
      { text: val(df.d3FindingsInfectionStatus) },
      { text: val(df.d3SpecificInstructionNextDue) },
      { text: val(df.d3SpecialistNameSignature) },
    ],
    { fontSize: 7.4, minHeight: 32, padY: 3.5, border: BORDER_COLOR }
  );
  drawPageFooterNote(p4, uhid, 'Case Sheet Page 4 of 6');

  // ==================== PAGE 5 OF 6 ====================
  const p5 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    p5,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 5 of 6'
  );
  y += 2;
  y = drawSectionHeading(p5, MARGIN_X, y, 'E1. Patient care, attendance and counselling:', empE1);
  const e1Cols = [165, 80, 105, 95, 90]; // 535
  y = p5.drawTableRow(
    MARGIN_X,
    y,
    e1Cols,
    [
      { text: 'Parameters', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Performed date', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Responsible staff', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Outcome', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Signature of the Staff', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.4, padY: 3.2, border: BORDER_COLOR }
  );
  const e1Source = nf.e1Checks?.length
    ? nf.e1Checks
    : E1_COUNSELLING_ROWS.map(s => ({
        ...s,
        performedDate: '',
        responsibleStaffOutcome: E1_RESPONSIBLE_STAFF_BY_KEY[s.key] || '',
        outcome: '',
        signature: '',
      }));
  for (const row of e1Source) {
    y = p5.drawTableRow(
      MARGIN_X,
      y,
      e1Cols,
      [
        { text: row.label },
        { text: fmtDate(row.performedDate) },
        { text: val(row.responsibleStaffOutcome) },
        { text: val(row.outcome) },
        { text: val(row.signature) },
      ],
      { fontSize: 7.3, minHeight: 26, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 10;
  y = drawSectionHeading(
    p5,
    MARGIN_X,
    y,
    'E2. Missed dialysis and scheduled treatment deviations:',
    empE2,
    'even if nothing missed, table to be filled'
  );
  const e2Cols = [125, 135, 140, 135]; // 535
  y = p5.drawTableRow(
    MARGIN_X,
    y,
    e2Cols,
    [
      { text: 'Scheduled Date/Time', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Attendance / Actual Session', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Reason / Patient Contacted', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Medical Decision / New Date', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.4, padY: 3.2, border: BORDER_COLOR }
  );
  const e2Rows = padRows(nf.attendanceDeviations || [], 3, () => ({
    scheduledDateTime: '',
    attendanceSession: '',
    reasonContacted: '',
    medicalDecisionDate: '',
  }));
  for (const r of e2Rows.slice(0, 4)) {
    y = p5.drawTableRow(
      MARGIN_X,
      y,
      e2Cols,
      [
        { text: val(r.scheduledDateTime) },
        { text: val(r.attendanceSession) },
        { text: val(r.reasonContacted) },
        { text: val(r.medicalDecisionDate) },
      ],
      { fontSize: 7.3, minHeight: 22, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 10;
  y = drawSectionHeading(p5, MARGIN_X, y, 'E3. Patient-level CAPA linkage - confidential investigation remains separate:', empE3);
  const e3Cols = [120, 145, 120, 150]; // 535
  y = p5.drawTableRow(
    MARGIN_X,
    y,
    e3Cols,
    [
      { text: 'HICC / CAPA Reference', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Patient-Level Action / Due Date', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Owner', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Verified Closure Evidence', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.4, padY: 3.2, border: BORDER_COLOR }
  );
  const e3Rows = padRows(nf.capaLinkage || [], 3, () => ({
    reference: '',
    actionDueDate: '',
    owner: '',
    closureEvidence: '',
  }));
  // First 1 row on page 5, continuation on page 6 (matches printed form split)
  for (const r of e3Rows.slice(0, 1)) {
    y = p5.drawTableRow(
      MARGIN_X,
      y,
      e3Cols,
      [
        { text: val(r.reference) },
        { text: val(r.actionDueDate) },
        { text: val(r.owner) },
        { text: val(r.closureEvidence) },
      ],
      { fontSize: 7.3, minHeight: 24, padY: 3, border: BORDER_COLOR }
    );
  }
  drawPageFooterNote(p5, uhid, 'Case Sheet Page 5 of 6');

  // ==================== PAGE 6 OF 6 ====================
  const p6 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    p6,
    'UNIFIED LONGITUDINAL HAEMODIALYSIS PATIENT CASE SHEET',
    undefined,
    'Page 6 of 6'
  );
  y += 2;
  y = drawSectionHeading(p6, MARGIN_X, y, 'E3. Patient-level CAPA linkage (continued):', empE3);
  for (const r of e3Rows.slice(1, 3)) {
    y = p6.drawTableRow(
      MARGIN_X,
      y,
      e3Cols,
      [
        { text: val(r.reference) },
        { text: val(r.actionDueDate) },
        { text: val(r.owner) },
        { text: val(r.closureEvidence) },
      ],
      { fontSize: 7.4, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
    );
  }

  y += 14;
  y = drawSectionHeading(p6, MARGIN_X, y, 'Medical and infection-control sign-off:', empSignOff);
  const soCols = [180, 185, 170]; // 535
  y = p6.drawTableRow(
    MARGIN_X,
    y,
    soCols,
    [
      { text: 'Review Stage', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Name, Registration / Employee ID', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Date/Time/Signature', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.8, padY: 4, border: BORDER_COLOR }
  );
  for (const row of signOffRows) {
    y = p6.drawTableRow(
      MARGIN_X,
      y,
      soCols,
      [
        { text: row.stage },
        { text: row.staff },
        { text: row.stamp },
      ],
      { fontSize: 7.5, minHeight: 26, padY: 3.5, border: BORDER_COLOR }
    );
  }

  y += 14;
  for (const ln of wrapPdfText(
    'Continue on dated addendum sheets, each labelled with patient UHID, page number, author and date/time.',
    CONTENT_W,
    8.2
  )) {
    p6.text(MARGIN_X, y, ln, { size: 8.2, color: DARK });
    y += 11;
  }
  drawPageFooterNote(p6, uhid, 'Case Sheet Page 6 of 6');

  const safeName = p.name.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
  doc.download(`case-sheet-${uhid}-${safeName}.pdf`);
}

export interface DailyHdRecordPdfInput {
  patient: ClinicalRecord;
  nurseForm: NurseFormData;
  doctorForm: DoctorFormData;
  techForm: TechnicianFormData;
  machines: Machine[];
  bookings: Booking[];
  turnover: { label: string; value: string }[];
  dailySignOff: { label: string; value: string }[];
}

export function downloadDailyHdRecordPdf(input: DailyHdRecordPdfInput): void {
  const { patient: p, nurseForm: nf, doctorForm: df, techForm: tf, machines, bookings, turnover, dailySignOff } = input;
  const team = resolveTeam(p, machines, bookings);
  const uhid = p.uhid || INPATIENT_ADMISSIONS.find(a => a.id === p.id)?.uhid || p.id;
  const doc = new PdfDocumentBuilder();

  const shiftLabel = team.booking
    ? CLINICAL_SHIFTS.find(s => s.code === team.booking?.shift)?.name || team.booking.shift
    : p.assignedShift || 'Scheduled';
  const plannedWindow = team.booking
    ? CLINICAL_SHIFTS.find(s => s.code === team.booking?.shift)?.time || team.booking.shift
    : 'Scheduled shift';
  const machineAssetLabel = team.machine ? `HD-${String(team.machine.id).padStart(2, '0')} (${machinePoolName(team.machine.pool)})` : 'Pending assignment';
  const bayLabel = team.machine ? `Bay ${team.machine.bay}` : 'Pending';
  const sessionDisplay = p.sessionId || team.booking?.id || 'Not scheduled';

  const hasPre = Boolean(nf.preDialysisUpdatedBy || nf.senderName || nf.preDialysisAccessCheck || nf.symptoms || p.vitals);
  const empPre = nf.preDialysisUpdatedBy ? empIdOrPending(nf.preDialysisUpdatedBy) : hasPre ? empIdOrPending(nf.submittedBy, team.nurse) : 'Pending';
  const empHeader = empIdOrPending(nf.a1a2UpdatedBy, nf.preDialysisUpdatedBy, p.intakeAt ? 'OPD-014' : '', team.nurse);
  const empPersonnel = empIdOrPending(p.scheduledAt || team.booking ? 'ADM-001' : '', team.nurse);

  const hasEquip = Boolean(tf.equipmentUpdatedBy || tf.submittedBy || tf.dialysisNo || tf.dialyserId || tf.qb || tf.ufGoal);
  const empEquip = tf.equipmentUpdatedBy ? empIdOrPending(tf.equipmentUpdatedBy) : hasEquip ? empIdOrPending(tf.submittedBy, team.tech) : 'Pending';

  const hasPreUse = Boolean(tf.preUseUpdatedBy || (tf.preUseChecks || []).some(c => c.result));
  const empPreUse = tf.preUseUpdatedBy ? empIdOrPending(tf.preUseUpdatedBy) : hasPreUse ? empIdOrPending(tf.submittedBy, team.tech) : 'Pending';

  const hasIntraObs = Boolean(nf.intradialyticUpdatedBy || (nf.intradialyticRows || []).some(r => r.time || r.bp || r.pr));
  const empIntraObs = nf.intradialyticUpdatedBy ? empIdOrPending(nf.intradialyticUpdatedBy) : hasIntraObs ? empIdOrPending(tf.submittedBy, team.tech) : 'Pending';

  const hasMeds = Boolean(nf.medicationsUpdatedBy || (nf.medicationRows || []).some(r => r.time || r.medicineDose || r.administeredBy));
  const empMeds = nf.medicationsUpdatedBy ? empIdOrPending(nf.medicationsUpdatedBy) : hasMeds ? empIdOrPending(nf.intradialyticUpdatedBy, team.nurse) : 'Pending';

  const hasComps = Boolean(nf.complicationsUpdatedBy || (nf.complicationRows || []).some(r => r.eventTime || r.doctorInstructionOutcome));
  const empComps = nf.complicationsUpdatedBy
    ? empIdOrPending(nf.complicationsUpdatedBy)
    : hasComps
      ? empIdOrPending(nf.intradialyticUpdatedBy, team.nurse)
      : 'Pending';

  const hasPost = Boolean(nf.postDialysisUpdatedBy || nf.hdFinished || nf.postWeight || nf.postBp || nf.dischargeDecision);
  const empPost = nf.postDialysisUpdatedBy ? empIdOrPending(nf.postDialysisUpdatedBy) : hasPost ? empIdOrPending(nf.submittedBy, team.nurse) : 'Pending';

  const verifierVal = turnover.find(t => t.label.toLowerCase().includes('verifier'))?.value || '';
  const turnoverRelease = turnover.find(t => t.label.toLowerCase().includes('release'))?.value || '';
  const hasTurnover = Boolean(turnoverRelease && !turnoverRelease.toLowerCase().includes('pending'));
  const empTurnover = verifierVal
    ? empIdOrPending(verifierVal, team.tech)
    : hasTurnover
      ? empIdOrPending(team.tech)
      : empIdOrPending(team.tech);

  const hasDischarge = Boolean(nf.postDialysisUpdatedBy || (nf.dischargeCriteria || []).some(d => d.met || d.actuals) || nf.ufDifferenceOver15);
  const empDischarge = nf.postDialysisUpdatedBy
    ? empIdOrPending(nf.postDialysisUpdatedBy)
    : hasDischarge
      ? empIdOrPending(team.nurse)
      : 'Pending';

  // ==================== PAGE 1 OF 4 ====================
  const d1 = doc.addPage('portrait');
  let y = drawTsrmmchrcHeader(
    d1,
    'B1. DAILY HAEMODIALYSIS RECORD - PAGE 1 OF 4',
    'Repeat for dialysis treatment. Complete by the responsible nurse, technician and medical team. Not substitute for the master profile.',
    'Page 1 of 4'
  );
  y += 2;
  y = drawSectionHeading(d1, MARGIN_X, y, 'Session Identification & Shift:', empHeader);

  const hdr3Cols = [185, 195, 155]; // 535
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    hdr3Cols,
    [
      { text: 'PATIENT NAME / LABEL', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'SESSION ID / DATE', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Shift / bed / station', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.6, padY: 3.5, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    hdr3Cols,
    [
      { text: `${p.name} (${uhid})` },
      { text: `${sessionDisplay}\n${team.booking?.date ? fmtDate(team.booking.date) : fmtDate(p.scheduledAt) || 'Scheduled'}` },
      { text: `${shiftLabel} · ${bayLabel}` },
    ],
    { fontSize: 7.6, minHeight: 30, padY: 4, border: BORDER_COLOR }
  );

  y += 8;
  const hdr4Cols = [130, 145, 130, 130]; // 535
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    hdr4Cols,
    [
      { text: 'Machine ASSET ID', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Patient arrival / HD planned', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'HD start Time', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'HD Finish Time', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.6, padY: 3.5, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    hdr4Cols,
    [
      { text: machineAssetLabel },
      { text: plannedWindow },
      { text: fmtTime(p.dialysisStartedAt) || 'Pending' },
      { text: fmtTime(p.dialysisFinishedAt || p.completedAt) || nf.hdFinished || 'Pending' },
    ],
    { fontSize: 7.6, minHeight: 26, padY: 4, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(d1, MARGIN_X, y, 'Personnel assigned:', empPersonnel);
  const persCols = [195, 185, 155]; // 535
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    persCols,
    [
      { text: 'Personnel assigned', bold: true, fill: HEAD_FILL },
      { text: 'Name / reg. or employee ID', bold: true, fill: HEAD_FILL },
      { text: 'Duty / signature', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.6, padY: 3.5, border: BORDER_COLOR }
  );
  const personnelRows: [string, string, string][] = [
    ['Nurse', team.nurse, nf.preDialysisUpdatedBy ? 'Pre/Post HD Care' : 'Assigned'],
    ['Dialysis technician', team.tech, tf.submittedBy ? 'Setup & Monitoring' : 'Assigned'],
    ['Dialysis medical officer / JR or PG', team.mo, 'MO Supervision'],
    ['Consultant nephrologist (as applicable)', team.consultant, df.doctorUpdatedBy ? 'Verified' : 'Consultant'],
  ];
  for (const [roleTitle, staffName, duty] of personnelRows) {
    y = d1.drawTableRow(
      MARGIN_X,
      y,
      persCols,
      [{ text: roleTitle }, { text: staffName }, { text: duty }],
      { fontSize: 7.5, minHeight: 22, padY: 3.2, border: BORDER_COLOR }
    );
  }

  y += 12;
  y = drawSectionHeading(d1, MARGIN_X, y, 'Pre-dialysis nursing assessment:', empPre);
  const twoCols = [267, 268]; // 535
  const arrivalWt = parseFloat(p.vitals?.arrival || '');
  const dryWt = parseFloat(p.vitals?.dry || nf.usualDryWeight || '');
  const idwg = !Number.isNaN(arrivalWt) && !Number.isNaN(dryWt) ? (arrivalWt - dryWt).toFixed(1) : '';
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `By Sender Name : ${val(nf.senderName)}\nRelation : ${val(nf.senderRelation)}\nContact Number : ${val(nf.senderContact)}` },
      { text: `Access / pre-HD check notes:\n${val(nf.preDialysisAccessCheck) ? 'Verified before cannulation' : ''}` },
    ],
    { fontSize: 7.5, minHeight: 40, padY: 4, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Weight : ${val(p.vitals?.arrival)}${p.vitals?.arrival ? ' kg' : ''}\nInterdialytic gain (kg): ${idwg}` },
      { text: `Pain score / site / onset:\n${val(nf.painScoreSiteOnset)}` },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 4, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      {
        text: `Temperature : ${val(p.vitals?.temperature)}\nBP : ${val(p.vitals?.bp)}   Pulse : ${val(p.vitals?.pulse)}\nRR : ${val(p.vitals?.rr)}   SpO2 : ${val(p.vitals?.spo2)}`,
      },
      { text: `Fall Risk screening for adults:\n${val(nf.fallRiskScreening)}` },
    ],
    { fontSize: 7.5, minHeight: 44, padY: 4, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `AVF / AVG / CVC site, thrill / bruit, infection signs:\n${val(nf.preDialysisAccessCheck)}` },
      { text: `Symptoms : ${val(nf.symptoms)}\nAllergies : ${val(nf.allergies)}\nAbnormal labs : ${val(nf.abnormalLabs)}` },
    ],
    { fontSize: 7.5, minHeight: 42, padY: 4, border: BORDER_COLOR }
  );
  y = d1.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Current HCV : ${val(nf.currentHcv)}\nCurrent HBV : ${val(nf.currentHbv)}\nPrecautions advisory ref : ${val(nf.precautionsAdvisoryRef)}` },
      { text: `Pending infection screen : ${val(nf.pendingInfectionScreen)}\nNext due date : ${fmtDate(nf.nextDueDate)}` },
    ],
    { fontSize: 7.5, minHeight: 38, padY: 4, border: BORDER_COLOR }
  );
  drawPageFooterNote(d1, uhid, 'Daily HD Record Page 1 of 4');

  // ==================== PAGE 2 OF 4 ====================
  const d2 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    d2,
    'B1. DAILY HAEMODIALYSIS RECORD - PAGE 2 OF 4',
    undefined,
    'Page 2 of 4'
  );
  y += 2;
  y = drawSectionHeading(d2, MARGIN_X, y, 'Prescribed treatment and equipment by technician:', empEquip);
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialysis no.: ${val(tf.dialysisNo)}` },
      { text: `Dialyser single use: ${tf.dialyserSingleUse ? 'Yes' : 'No'}` },
    ],
    { fontSize: 7.5, minHeight: 22, padY: 3.5, border: BORDER_COLOR }
  );
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialyser ID: ${val(tf.dialyserId)}` },
      { text: `Dialysis duration: ${val(tf.dialysisDuration)}\nQb : ${val(tf.qb)}   Qd : ${val(tf.qd)}` },
    ],
    { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
  );
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Dialysate K: ${val(tf.dialysateK)}   Na : ${val(tf.dialysateNa)}   Bicarbonate : ${val(tf.dialysateBicarbonate)}` },
      { text: `Acid concentrate type : ${val(tf.acidConcentrateType)}\nTemp : ${val(tf.temp)}   Conductivity : ${val(tf.conductivity)}` },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 3.5, border: BORDER_COLOR }
  );
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `UF goal : ${val(tf.ufGoal)}\nHeparin agent : ${val(tf.heparinAgent)}\nOrder : ${val(tf.heparinOrder)}\nDose : ${val(tf.heparinDose)}` },
      { text: `Needle gauge : ${val(tf.needleGauge)}\nCatheter : ${val(tf.catheter)}` },
    ],
    { fontSize: 7.5, minHeight: 44, padY: 3.5, border: BORDER_COLOR }
  );

  y += 10;
  y = drawSectionHeading(d2, MARGIN_X, y, 'Technical and infection-control pre-use verification:', empPreUse);
  const puCols = [267, 268]; // 535 — matches 2-col layout of Image 8!
  const pu = tf.preUseChecks || [];
  const fmtPu = (idx: number) => {
    const item = pu[idx];
    if (!item) return '';
    const res = item.result ? `Result: ${item.result}` : 'Result: [ ]';
    const ex = item.timeException ? ` | ${item.timeException}` : '';
    return `${item.label}\n${res}${ex}`;
  };
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    puCols,
    [
      { text: 'CHECK BEFORE START', bold: true, fill: HEAD_FILL },
      { text: 'Result (Y/N/NA), time / exception', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.5, padY: 3.2, border: BORDER_COLOR }
  );
  for (let rowIdx = 0; rowIdx < 4; rowIdx += 1) {
    const rightCellText = rowIdx < 3 ? fmtPu(4 + rowIdx) : '';
    y = d2.drawTableRow(
      MARGIN_X,
      y,
      puCols,
      [{ text: fmtPu(rowIdx) }, { text: rightCellText }],
      { fontSize: 7.2, minHeight: 28, padY: 3, border: BORDER_COLOR }
    );
  }
  y += 5;
  for (const ln of wrapPdfText(
    'If cleaning, testing, correct identity or safety clearance cannot be confirmed: HOLD use, escalate and record corrective action.',
    CONTENT_W,
    7.6,
    true
  )) {
    d2.text(MARGIN_X, y + 4, ln, { size: 7.6, bold: true, color: MAROON });
    y += 10;
  }

  y += 8;
  y = drawSectionHeading(d2, MARGIN_X, y, 'Intradialytic observations and machine response:', empIntraObs);
  const intraCols = [95, 130, 105, 100, 105]; // 535
  y = d2.drawTableRow(
    MARGIN_X,
    y,
    intraCols,
    [
      { text: 'Time', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'BP', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'PR', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'RR', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'SpO2', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.5, padY: 3.2, border: BORDER_COLOR }
  );
  const intraRows = padRows(nf.intradialyticRows || [], 8, () => ({
    time: '',
    bp: '',
    pr: '',
    rr: '',
    spo2: '',
  }));
  for (const r of intraRows.slice(0, 8)) {
    y = d2.drawTableRow(
      MARGIN_X,
      y,
      intraCols,
      [{ text: val(r.time) }, { text: val(r.bp) }, { text: val(r.pr) }, { text: val(r.rr) }, { text: val(r.spo2) }],
      { fontSize: 7.4, minHeight: 20, padY: 3, border: BORDER_COLOR }
    );
  }
  drawPageFooterNote(d2, uhid, 'Daily HD Record Page 2 of 4');

  // ==================== PAGE 3 OF 4 ====================
  const d3 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    d3,
    'B1. DAILY HAEMODIALYSIS RECORD - PAGE 3 OF 4',
    undefined,
    'Page 3 of 4'
  );
  y += 2;
  // Top continuation rows matching top of Image 9 (and displaying any >8 intradialytic rows!)
  const extraIntra = intraRows.slice(8);
  const topContRows = padRows(extraIntra, 4, () => ({ time: '', bp: '', pr: '', rr: '', spo2: '' })).slice(0, 5);
  y = drawSectionHeading(d3, MARGIN_X, y, 'Intradialytic observations (continued):', empIntraObs);
  for (const r of topContRows) {
    y = d3.drawTableRow(
      MARGIN_X,
      y,
      intraCols,
      [{ text: val(r.time) }, { text: val(r.bp) }, { text: val(r.pr) }, { text: val(r.rr) }, { text: val(r.spo2) }],
      { fontSize: 7.4, minHeight: 20, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 12;
  y = drawSectionHeading(d3, MARGIN_X, y, 'Medication, IV fluid and blood component administration:', empMeds);
  const medCols = [75, 185, 145, 130]; // 535
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    medCols,
    [
      { text: 'Time', bold: true, fill: HEAD_FILL },
      { text: 'Medicine / fluid / blood product, dose', bold: true, fill: HEAD_FILL },
      { text: 'Route / rate / order ref', bold: true, fill: HEAD_FILL },
      { text: 'Administered by / sign', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.5, padY: 3.2, border: BORDER_COLOR }
  );
  const medRows = padRows(nf.medicationRows || [], 3, () => ({
    time: '',
    medicineDose: '',
    routeOrderRef: '',
    administeredBy: '',
  }));
  for (const r of medRows.slice(0, 5)) {
    y = d3.drawTableRow(
      MARGIN_X,
      y,
      medCols,
      [
        { text: val(r.time) },
        { text: val(r.medicineDose) },
        { text: val(r.routeOrderRef) },
        { text: val(r.administeredBy) },
      ],
      { fontSize: 7.4, minHeight: 21, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 12;
  y = drawSectionHeading(d3, MARGIN_X, y, 'Complication and escalation record:', empComps);
  const escCols = [135, 180, 220]; // 535
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    escCols,
    [
      { text: 'Event / time', bold: true, fill: HEAD_FILL },
      { text: 'Response / medical contact time', bold: true, fill: HEAD_FILL },
      { text: 'Doctor instruction and clinical outcome', bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.5, padY: 3.2, border: BORDER_COLOR }
  );
  const escRows = padRows(nf.complicationRows || [], 2, () => ({
    eventTime: '',
    responseContactTime: '',
    doctorInstructionOutcome: '',
  }));
  for (const r of escRows.slice(0, 4)) {
    y = d3.drawTableRow(
      MARGIN_X,
      y,
      escCols,
      [
        { text: val(r.eventTime) },
        { text: val(r.responseContactTime) },
        { text: val(r.doctorInstructionOutcome) },
      ],
      { fontSize: 7.4, minHeight: 22, padY: 3, border: BORDER_COLOR }
    );
  }

  y += 12;
  y = drawSectionHeading(d3, MARGIN_X, y, 'Post-dialysis assessment, disposition and follow-up:', empPost);
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `HD finished : ${val(nf.hdFinished || fmtTime(p.dialysisFinishedAt || p.completedAt))}\nActual duration : ${val(nf.actualDuration)}` },
      { text: `Post BP : ${val(nf.postBp)}   PR : ${val(nf.postPr)}\nTemp : ${val(nf.postTemp)}   RR : ${val(nf.postRr)}   SpO2 : ${val(nf.postSpo2)}` },
    ],
    { fontSize: 7.5, minHeight: 40, padY: 4, border: BORDER_COLOR }
  );
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Post weight : ${val(nf.postWeight)}\nUF target vs achieved : ${val(nf.ufTargetVsAchieved)}` },
      { text: `Access haemostasis / bleeding / site status:\n${val(nf.accessHaemostasis)}` },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 4, border: BORDER_COLOR }
  );
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Intradialytic complication resolved if any : ${val(nf.complicationResolved) || 'Y / N / NA'}` },
      { text: `Medical review required? ${val(nf.medicalReviewRequired) || 'Y / N'}` },
    ],
    { fontSize: 7.5, minHeight: 26, padY: 4, border: BORDER_COLOR }
  );
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Clinically stable : ${val(nf.clinicallyStable)}\nIndividualised discharge decision : ${val(nf.dischargeDecision)}` },
      { text: `Next HD date/time / transport instructions:\n${nf.nextHdDate ? fmtDate(nf.nextHdDate) + ' · ' : ''}${val(nf.nextHdInstructions)}` },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 4, border: BORDER_COLOR }
  );
  y = d3.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Pending tests : ${val(nf.postPendingTests)}` },
      { text: `Patient / caregiver advice and return precautions :\n${val(nf.patientAdvice)}` },
    ],
    { fontSize: 7.5, minHeight: 34, padY: 4, border: BORDER_COLOR }
  );
  drawPageFooterNote(d3, uhid, 'Daily HD Record Page 3 of 4');

  // ==================== PAGE 4 OF 4 ====================
  const d4 = doc.addPage('portrait');
  y = drawTsrmmchrcHeader(
    d4,
    'B1. DAILY HAEMODIALYSIS RECORD - PAGE 4 OF 4',
    undefined,
    'Page 4 of 4'
  );
  y += 2;
  y = drawSectionHeading(d4, MARGIN_X, y, 'Infection Follow-Up Continuation:', empPost);
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `HCV : ${val(nf.postHcv || nf.currentHcv)}\nHICC follow-up due : ${fmtDate(nf.hiccFollowUpDue)}` },
      { text: `Next HD scheduled date: ${fmtDate(nf.nextHdDate)}` },
    ],
    { fontSize: 7.5, minHeight: 32, padY: 4, border: BORDER_COLOR }
  );

  const tv = (needle: string) => turnover.find(item => item.label.toLowerCase().includes(needle))?.value || '';
  y += 12;
  y = drawSectionHeading(
    d4,
    MARGIN_X,
    y,
    'Machine turnover - linked technical record (not the full unit cleaning log):',
    empTurnover
  );
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Machine asset ID / station :\n${val(tv('asset'))}` },
      { text: `Completed treatment session ID :\n${val(tv('completed'))}` },
    ],
    { fontSize: 7.5, minHeight: 30, padY: 4, border: BORDER_COLOR }
  );
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `After-use CLEANING LOG ID :\n${val(tv('cleaning log'))}` },
      { text: `External disinfection time :\n${val(tv('external'))}` },
    ],
    { fontSize: 7.5, minHeight: 30, padY: 4, border: BORDER_COLOR }
  );
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      { text: `Internal disinfection cycle/log ID :\n${val(tv('internal'))}` },
      { text: `Scheduled deep-clean due date :\n${val(tv('deep-clean'))}` },
    ],
    { fontSize: 7.5, minHeight: 30, padY: 4, border: BORDER_COLOR }
  );
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    twoCols,
    [
      {
        text: `Release to next patient: Cleared / HOLD : ${val(tv('release'))}\nIf hold what reason : ${val(tf.turnover?.holdReason || team.machine?.lockReason)}`,
      },
      {
        text: `Verifier name / Sign : ${val(tv('verifier'))}\nClearance date/time : ${val(tv('clearance'))}`,
      },
    ],
    { fontSize: 7.5, minHeight: 42, padY: 4, border: BORDER_COLOR }
  );

  y += 10;
  for (const ln of wrapPdfText(
    'Clinical discharge must not rely on fixed BP / pulse cutoffs alone. Document clinical judgement, abnormalities, advice and physician authorization when indicated.',
    CONTENT_W,
    7.8
  )) {
    d4.text(MARGIN_X, y + 4, ln, { size: 7.8, color: DARK });
    y += 10;
  }

  y += 8;
  y = drawSectionHeading(d4, MARGIN_X, y, 'Discharge Criteria:', empDischarge);
  const dcCols = [355, 180]; // 535
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    dcCols,
    [
      { text: 'Discharge Criteria', bold: true, fill: HEAD_FILL, align: 'center' },
      { text: 'Actuals', bold: true, fill: HEAD_FILL, align: 'center' },
    ],
    { fontSize: 7.8, padY: 3.5, border: BORDER_COLOR }
  );
  for (const crit of nf.dischargeCriteria || []) {
    y = d4.drawTableRow(
      MARGIN_X,
      y,
      dcCols,
      [
        {
          text: crit.label,
          checkboxes: [
            { label: 'Yes', checked: crit.met === 'Yes' },
            { label: 'No', checked: crit.met === 'No' },
          ],
        },
        { text: val(crit.actuals) },
      ],
      { fontSize: 7.5, minHeight: 28, padY: 3.5, border: BORDER_COLOR }
    );
  }

  y += 10;
  d4.text(
    MARGIN_X,
    y + 7,
    'Difference between UF goal and achieved excluding intake and infusion is more than 15%',
    { size: 7.8, bold: true, color: DARK }
  );
  d4.checkbox(MARGIN_X + 435, y, nf.ufDifferenceOver15 === 'Yes', 7.5);
  d4.text(MARGIN_X + 446, y + 6.5, 'Yes', { size: 7.8 });
  d4.checkbox(MARGIN_X + 475, y, nf.ufDifferenceOver15 === 'No', 7.5);
  d4.text(MARGIN_X + 486, y + 6.5, 'No', { size: 7.8 });
  y += 20;

  const docSignEmp = empIdOrPending(df.doctorUpdatedBy, team.consultant);
  const nurseSignEmp = empIdOrPending(nf.postDialysisUpdatedBy, nf.preDialysisUpdatedBy, team.nurse);
  const techSignEmp = empIdOrPending(nf.intradialyticUpdatedBy, tf.submittedBy, team.tech);
  y = drawSectionHeading(d4, MARGIN_X, y, 'Session Sign-Off:', `${docSignEmp} / ${nurseSignEmp} / ${techSignEmp}`);
  const sfCols = [178, 178, 179]; // 535
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    sfCols,
    [
      { text: `Doctor Name / Sign / Reg No. / Date-Time (${docSignEmp})`, bold: true, fill: HEAD_FILL },
      { text: `Nurse: Name / Reg no. / Date-Time / Sign (${nurseSignEmp})`, bold: true, fill: HEAD_FILL },
      { text: `Technician: Name / ID / Date-Time / Sign (${techSignEmp})`, bold: true, fill: HEAD_FILL },
    ],
    { fontSize: 7.3, padY: 3.5, border: BORDER_COLOR }
  );
  y = d4.drawTableRow(
    MARGIN_X,
    y,
    sfCols,
    [
      { text: dailySignOff[0]?.value || team.consultant },
      { text: dailySignOff[1]?.value || team.nurse },
      { text: dailySignOff[2]?.value || team.tech },
    ],
    { fontSize: 7.4, minHeight: 36, padY: 4, border: BORDER_COLOR }
  );
  drawPageFooterNote(d4, uhid, 'Daily HD Record Page 4 of 4');

  const safeName = p.name.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
  doc.download(`daily-hd-record-B1-${uhid}-${safeName}.pdf`);
}
