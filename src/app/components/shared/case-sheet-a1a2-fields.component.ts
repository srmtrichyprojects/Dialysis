import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ClinicalRecord,
  DEFAULT_DISCHARGE_CRITERIA_SPECS,
  DEFAULT_EXPOSURE_CATEGORIES,
  E1_COUNSELLING_ROWS,
  E1_RESPONSIBLE_STAFF_BY_KEY,
  INPUT_CLS,
  NurseFormData,
  TechnicianItemCheckRow,
} from '../../models/dialysis.models';

export function createDefaultNurseForm(patient: ClinicalRecord): NurseFormData {
  const existing = patient.nurseForm;
  const e1Source = existing?.e1Checks?.length ? existing.e1Checks : patient.technicianForm?.itemChecks || [];
  const e1Checks: TechnicianItemCheckRow[] = E1_COUNSELLING_ROWS.map(spec => {
    const match = e1Source.find(r => r.key === spec.key);
    return {
      key: spec.key,
      label: spec.label,
      performedDate: match?.performedDate || '',
      responsibleStaffOutcome: match?.responsibleStaffOutcome || E1_RESPONSIBLE_STAFF_BY_KEY[spec.key] || '',
      outcome: match?.outcome || '',
      signature: match?.signature || '',
      performedDateAuto: spec.performedDateAuto,
    };
  });

  if (existing) {
    return {
      ...existing,
      nextScheduledReview: existing.nextScheduledReview || 'Every 3 months',
      outsideDialysis: existing.outsideDialysis?.length
        ? existing.outsideDialysis.map(r => ({ ...r }))
        : [{ centre: '', dates: '', sessions: '', access: '', recordAvailable: '' }],
      exposureHistory: existing.exposureHistory?.length
        ? existing.exposureHistory.map(r => ({ ...r }))
        : DEFAULT_EXPOSURE_CATEGORIES.map(category => ({ category, dateFacility: '', source: '' })),
      intradialyticRows: existing.intradialyticRows?.length
        ? existing.intradialyticRows.map(r => ({ ...r }))
        : [{ time: '', bp: '', pr: '', rr: '', spo2: '' }],
      medicationRows: existing.medicationRows?.length
        ? existing.medicationRows.map(r => ({ ...r }))
        : [{ time: '', medicineDose: '', routeOrderRef: '', administeredBy: '' }],
      complicationRows: existing.complicationRows?.length
        ? existing.complicationRows.map(r => ({ ...r }))
        : [{ eventTime: '', responseContactTime: '', doctorInstructionOutcome: '' }],
      dischargeCriteria: existing.dischargeCriteria?.length
        ? existing.dischargeCriteria.map(c => ({ ...c }))
        : DEFAULT_DISCHARGE_CRITERIA_SPECS.map(c => ({ ...c, met: '', actuals: '' })),
      attendanceDeviations: existing.attendanceDeviations?.length
        ? existing.attendanceDeviations.map(r => ({ ...r }))
        : [{ scheduledDateTime: '', attendanceSession: '', reasonContacted: '', medicalDecisionDate: '' }],
      capaLinkage: existing.capaLinkage?.length
        ? existing.capaLinkage.map(r => ({ ...r }))
        : [{ reference: '', actionDueDate: '', owner: 'Nurse', closureEvidence: '' }],
      e1Checks,
    };
  }

  return {
    status: 'draft',
    dialysisType: ['Completed', 'Scheduled', 'In Session'].includes(patient.status) ? 'Maintenance' : '',
    dialysisVintage: '',
    nextScheduledReview: 'Every 3 months',
    referringFacility: '',
    firstDialysisDate: '',
    primaryRenalDiagnosis: patient.diagnosis && patient.diagnosis !== 'Not recorded' ? patient.diagnosis : '',
    ckdStage: patient.diagnosis?.toLowerCase().includes('stage 5') ? 'Stage 5' : '',
    comorbidities: '',
    otherComorbidities: '',
    allergies: '',
    residualUrineOutput: '',
    usualDryWeight: patient.vitals?.dry || '',
    mobilityFallRisk: '',
    painAssessment: '',
    nutritionConcerns: '',
    transplantHistory: '',
    pdHistory: '',
    clinicalPriorities: '',
    outsideDialysis: [{ centre: '', dates: '', sessions: '', access: '', recordAvailable: '' }],
    exposureHistory: DEFAULT_EXPOSURE_CATEGORIES.map(category => ({ category, dateFacility: '', source: '' })),
    accessType: patient.access && patient.access !== 'Not recorded' ? patient.access : '',
    accessLocation: patient.accessLocation || '',
    accessSide: patient.access?.toLowerCase().includes('left') ? 'Left' : patient.access?.toLowerCase().includes('right') ? 'Right' : '',
    anatomicalSite: '',
    accessCreationDate: '',
    lastAccessAssessmentDate: '',
    accessThrillBruit: '',
    priorAccessEvents: '',
    senderName: patient.attenderName && patient.attenderName !== 'Not recorded' ? patient.attenderName : '',
    senderRelation: '',
    senderContact: patient.attender && patient.attender !== 'Not recorded' ? patient.attender : '',
    preDialysisAccessCheck: '',
    painScoreSiteOnset: '',
    fallRiskScreening: '',
    symptoms: '',
    abnormalLabs: '',
    currentHcv: patient.screening?.['Anti-HCV'] || '',
    currentHbv: patient.screening?.['HBsAg'] || '',
    precautionsAdvisoryRef: '',
    pendingInfectionScreen: '',
    nextDueDate: '',
    hiccFollowUpDue: '',
    intradialyticRows: [{ time: '', bp: '', pr: '', rr: '', spo2: '' }],
    medicationRows: [{ time: '', medicineDose: '', routeOrderRef: '', administeredBy: '' }],
    complicationRows: [{ eventTime: '', responseContactTime: '', doctorInstructionOutcome: '' }],
    hdFinished: '',
    actualDuration: '',
    postWeight: '',
    ufTargetVsAchieved: '',
    ufDifferenceOver15: '',
    postBp: '',
    postPr: '',
    postTemp: '',
    postRr: '',
    postSpo2: '',
    accessHaemostasis: '',
    complicationResolved: '',
    medicalReviewRequired: '',
    clinicallyStable: '',
    dischargeDecision: '',
    postPendingTests: '',
    postHcv: patient.screening?.['Anti-HCV'] || '',
    nextHdDate: '',
    nextHdInstructions: '',
    patientAdvice: '',
    dischargeCriteria: DEFAULT_DISCHARGE_CRITERIA_SPECS.map(c => ({ ...c, met: '', actuals: '' })),
    e1Checks,
    attendanceDeviations: [{ scheduledDateTime: '', attendanceSession: '', reasonContacted: '', medicalDecisionDate: '' }],
    capaLinkage: [{ reference: '', actionDueDate: '', owner: 'Nurse', closureEvidence: '' }],
  };
}

@Component({
  selector: 'app-case-sheet-a1a2-fields',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="space-y-4">
      <div class="space-y-4 rounded-xl border border-slate-200/90 bg-slate-50/50 p-4">
        <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A1. Identification &amp; Service Enrollment</h5>
        <div [class]="gridCls()">
          <label [class]="labelCls">
            Type: HD (Maintenance / Acute / Temporary)
            <select name="a1DialysisType" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().dialysisType" (ngModelChange)="emitPatch('dialysisType', $event)">
              <option value="">Select dialysis type</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Acute">Acute</option>
              <option value="Temporary">Temporary</option>
            </select>
          </label>
          <label [class]="labelCls">
            Dialysis vintage
            <input name="a1DialysisVintage" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().dialysisVintage || ''" (ngModelChange)="emitPatch('dialysisVintage', $event)" placeholder="e.g. 1 year 4 months" />
          </label>
          <label [class]="labelCls">
            Next Scheduled review
            <input name="a1NextScheduledReview" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().nextScheduledReview || ''" (ngModelChange)="emitPatch('nextScheduledReview', $event)" placeholder="Every 3 months" />
          </label>
          <label [class]="labelCls">
            First dialysis date (any centre)
            <input name="a1FirstDialysisDate" type="date" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().firstDialysisDate" (ngModelChange)="emitPatch('firstDialysisDate', $event)" />
          </label>
          <label [class]="labelCls + (compact() ? ' md:col-span-2' : ' md:col-span-2')">
            Referring facility and contact
            <input name="a1ReferringFacility" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().referringFacility" (ngModelChange)="emitPatch('referringFacility', $event)" placeholder="Hospital / clinic name and phone" />
          </label>
        </div>
      </div>

      <div class="space-y-4 rounded-xl border border-slate-200/90 bg-slate-50/50 p-4">
        <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A2. Baseline Clinical &amp; Renal Profile</h5>
        <div [class]="gridCls()">
          <label [class]="labelCls">
            Primary renal diagnosis / CKD cause
            <input name="a2PrimaryRenalDiagnosis" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().primaryRenalDiagnosis" (ngModelChange)="emitPatch('primaryRenalDiagnosis', $event)" />
          </label>
          <label [class]="labelCls">
            CKD stage
            <select name="a2CkdStage" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().ckdStage" (ngModelChange)="emitPatch('ckdStage', $event)">
              <option value="">Select stage</option>
              <option value="Stage 3">Stage 3</option>
              <option value="Stage 4">Stage 4</option>
              <option value="Stage 5">Stage 5 (CKD-5D)</option>
              <option value="AKI on CKD">AKI on CKD</option>
              <option value="AKI">Acute Kidney Injury (AKI)</option>
            </select>
          </label>
          <label [class]="labelCls">
            Diabetes / hypertension / CVD
            <input name="a2Comorbidities" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().comorbidities" (ngModelChange)="emitPatch('comorbidities', $event)" />
          </label>
          <label [class]="labelCls">
            Other comorbidities / immunosuppression
            <input name="a2OtherComorbidities" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().otherComorbidities" (ngModelChange)="emitPatch('otherComorbidities', $event)" />
          </label>
          <label [class]="labelCls">
            Allergies / previous adverse reactions
            <input name="a2Allergies" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().allergies" (ngModelChange)="emitPatch('allergies', $event)" />
          </label>
          <label [class]="labelCls">
            Residual urine output (mL/day)
            <input name="a2ResidualUrineOutput" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().residualUrineOutput" (ngModelChange)="emitPatch('residualUrineOutput', $event)" />
          </label>
          <label [class]="labelCls">
            Usual dry weight (kg)
            <input name="a2UsualDryWeight" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().usualDryWeight || ''" (ngModelChange)="emitPatch('usualDryWeight', $event)" />
          </label>
          <label [class]="labelCls">
            Mobility / fall / frailty risk
            <select name="a2MobilityFallRisk" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().mobilityFallRisk" (ngModelChange)="emitPatch('mobilityFallRisk', $event)">
              <option value="">Select risk level</option>
              <option value="Low risk · Independent ambulatory">Low risk · Independent ambulatory</option>
              <option value="Moderate risk · Assisted ambulation">Moderate risk · Assisted ambulation</option>
              <option value="High risk · Wheelchair / stretcher bound">High risk · Wheelchair / stretcher bound</option>
            </select>
          </label>
          <label [class]="labelCls">
            Pain
            <input name="a2PainAssessment" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().painAssessment || ''" (ngModelChange)="emitPatch('painAssessment', $event)" placeholder="Score / site / Nil" />
          </label>
          <label [class]="labelCls">
            Nutrition concerns
            <input name="a2NutritionConcerns" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().nutritionConcerns" (ngModelChange)="emitPatch('nutritionConcerns', $event)" />
          </label>
          <label [class]="labelCls">
            Transplant history
            <input name="a2TransplantHistory" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().transplantHistory" (ngModelChange)="emitPatch('transplantHistory', $event)" />
          </label>
          <label [class]="labelCls">
            PD history
            <input name="a2PdHistory" [disabled]="!editable()" [class]="fieldCls" [ngModel]="data().pdHistory" (ngModelChange)="emitPatch('pdHistory', $event)" />
          </label>
          <label [class]="labelCls + (compact() ? ' md:col-span-2' : ' md:col-span-2 lg:col-span-3')">
            Relevant clinical history, examination and treatment priorities
            <textarea name="a2ClinicalPriorities" rows="2" [disabled]="!editable()" [class]="areaCls" [ngModel]="data().clinicalPriorities || ''" (ngModelChange)="emitPatch('clinicalPriorities', $event)"></textarea>
          </label>
        </div>
      </div>
    </div>
  `,
})
export class CaseSheetA1A2FieldsComponent {
  readonly data = input.required<NurseFormData>();
  readonly editable = input<boolean>(true);
  readonly compact = input<boolean>(false);
  readonly patchChange = output<Partial<NurseFormData>>();

  readonly fieldCls = `${INPUT_CLS} h-11`;
  readonly areaCls = `${INPUT_CLS} min-h-20 py-2.5`;
  readonly labelCls = 'flex h-full min-w-0 flex-col justify-between gap-1.5 text-xs font-semibold text-slate-700';

  gridCls(): string {
    return this.compact()
      ? 'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2'
      : 'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3';
  }

  emitPatch<K extends keyof NurseFormData>(key: K, value: NurseFormData[K]): void {
    this.patchChange.emit({ [key]: value } as Partial<NurseFormData>);
  }
}
