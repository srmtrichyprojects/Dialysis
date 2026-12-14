import { Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Booking,
  BTN_CLS,
  CapaLinkageRow,
  ClinicalRecord,
  DoctorComplicationRecordRow,
  DoctorFormData,
  DoctorHcvChronologyRow,
  DoctorHisLisSnapshot,
  DoctorPrescriptionChangeRow,
  DoctorShiftCode,
  GREEN_CLS,
  INPUT_CLS,
  Machine,
  PANEL_CLS,
  PRIMARY_CLS,
  formatDateTimeDDMMYYYY,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { DialogComponent } from '../shared/dialog.component';
import {
  focusFirstInvalidField,
  FormStepBarComponent,
  ICON_ADD_BTN_CLS,
  ICON_REMOVE_BTN_CLS,
  INVALID_FIELD_CLS,
  isBlankValue,
  scrollToStepTop,
} from '../shared/form-step-helpers';
import { IconComponent } from '../shared/icon.component';

const DOCTOR_SECTION_META = [
  { id: 'autofetch', num: 1, title: 'HIS & LIS Auto-Fetched Patient & Lab Details', badge: 'Locked' },
  { id: 'capa', num: 2, title: 'Section A · Patient-Level CAPA Linkage', badge: 'Doctor Entry' },
  { id: 'complications', num: 3, title: 'Section B · Date of Complication & Details', badge: 'Doctor Entry' },
  { id: 'precautions', num: 4, title: 'Section C · Patient-specific access precautions / planned intervention', badge: 'Doctor Entry' },
  { id: 'changes', num: 5, title: 'Section D · Prescription Change / Modification Records', badge: 'Doctor Entry' },
  { id: 'hcv', num: 6, title: 'Section E · HCV Chronology & D3 Specialist Advisory', badge: 'LIS + Chronology' },
] as const;

type DoctorSectionId = (typeof DOCTOR_SECTION_META)[number]['id'];

function cloneDoctorForm(src: DoctorFormData): DoctorFormData {
  return {
    ...src,
    assignedShift: [...(src.assignedShift || [])],
    capaLinkage: (src.capaLinkage || []).map(r => ({ ...r })),
    complicationRecords: (src.complicationRecords || []).map(r => ({ ...r })),
    prescriptionChanges: (src.prescriptionChanges || []).map(r => ({ ...r })),
    hcvChronology: (src.hcvChronology || []).map(r => ({ ...r })),
    d3ReviewDate: src.d3ReviewDate ?? '',
    d3FindingsInfectionStatus: src.d3FindingsInfectionStatus ?? '',
    d3SpecificInstructionNextDue: src.d3SpecificInstructionNextDue ?? '',
    d3SpecialistNameSignature: src.d3SpecialistNameSignature ?? '',
  };
}

function mergeHcvRows(
  existingRows: DoctorHcvChronologyRow[],
  lisRows: DoctorHcvChronologyRow[]
): DoctorHcvChronologyRow[] {
  const merged = existingRows.map(r => ({ ...r }));
  const seen = new Set(
    merged.map(r =>
      (
        r.id ||
        `${r.source}|${r.specimenDate}|${r.antiHcvAssayResult}|${r.rnaResultIuMlLod}|${r.labReportId}`
      ).toLowerCase()
    )
  );
  for (const row of lisRows) {
    const key = (
      row.id ||
      `${row.source}|${row.specimenDate}|${row.antiHcvAssayResult}|${row.rnaResultIuMlLod}|${row.labReportId}`
    ).toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({ ...row });
    }
  }
  return merged.sort((a, b) => {
    if (a.specimenDate && b.specimenDate) return a.specimenDate.localeCompare(b.specimenDate);
    if (a.specimenDate) return -1;
    if (b.specimenDate) return 1;
    return 0;
  });
}

function buildInitialDoctorForm(
  patient: ClinicalRecord,
  lisRows: DoctorHcvChronologyRow[],
  defaultUhid: string
): DoctorFormData {
  const existing = patient.doctorForm;
  if (existing) {
    const cloned = cloneDoctorForm(existing);
    if (!cloned.uhidFetched) cloned.uhidFetched = defaultUhid;
    if (!cloned.capaLinkage.length) {
      cloned.capaLinkage = [{ reference: '', actionDueDate: '', owner: '', closureEvidence: '' }];
    }
    if (!cloned.complicationRecords.length) {
      cloned.complicationRecords = [{ dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' }];
    }
    if (!cloned.prescriptionChanges.length) {
      cloned.prescriptionChanges = [{ changeDateTime: '', parameter: '', indication: '', newOrder: '', authorizedPrescriberRegNo: '' }];
    }
    if (existing.status !== 'submitted') {
      cloned.hcvChronology = mergeHcvRows(cloned.hcvChronology, lisRows);
      if (!cloned.d3SpecialistNameSignature) {
        cloned.d3SpecialistNameSignature = patient.doctor || 'Dr. Meera Raman';
      }
    }
    return cloned;
  }

  return {
    status: 'draft',
    uhidFetched: defaultUhid,
    capaLinkage: [{ reference: '', actionDueDate: '', owner: '', closureEvidence: '' }],
    complicationRecords: [{ dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' }],
    prescriptionFirstIssued: '',
    reviewedDate: '',
    frequencyDays: '',
    nextHdDate: '',
    assignedShift: [],
    modality: '',
    membrane: '',
    dialyserSpecification: '',
    sessionDurationMin: '',
    qbQd: '',
    targetDryWeightUfPlan: '',
    dialysateComposition: '',
    dialysateTemperature: '',
    anticoagulationAgentDose: '',
    regularMedicinesDoseFrequency: '',
    prescriptionChanges: [{ changeDateTime: '', parameter: '', indication: '', newOrder: '', authorizedPrescriberRegNo: '' }],
    hcvChronology: mergeHcvRows([], lisRows),
    d3ReviewDate: '',
    d3FindingsInfectionStatus: '',
    d3SpecificInstructionNextDue: '',
    d3SpecialistNameSignature: patient.doctor || 'Dr. Meera Raman',
  };
}

@Component({
  selector: 'app-doctor-patient-form',
  standalone: true,
  imports: [FormsModule, IconComponent, DialogComponent, FormStepBarComponent],
  template: `
    <div class="space-y-4">
      <!-- Top Form Status & Section Selector -->
      <section data-step-top="true" [class]="panelCls + ' p-4 md:p-5'">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <h3 class="text-lg font-semibold text-slate-900">Doctor Clinical Form</h3>
              @if (isFrozen()) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <app-icon name="lock" className="h-3.5 w-3.5" />Submitted
                </span>
              } @else if (patient().doctorForm?.lastSavedAt) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                  <app-icon name="clock" className="h-3.5 w-3.5" />Saved
                </span>
              } @else {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Not Started
                </span>
              }
            </div>

            @if (isFrozen() || patient().doctorForm?.lastSavedAt) {
              <p class="mt-1.5 text-sm text-slate-600">
                @if (isFrozen()) {
                  Submitted by {{ patient().doctorForm?.submittedBy || 'Doctor' }}
                  @if (patient().doctorForm?.submittedAt) {
                    on {{ formatTime(patient().doctorForm!.submittedAt!) }}
                  }
                  · All fields are locked.
                } @else if (patient().doctorForm?.lastSavedAt) {
                  <span class="font-medium text-slate-700">Last saved {{ formatTime(patient().doctorForm!.lastSavedAt!) }}.</span>
                }
              </p>
            }
          </div>
        </div>

        @if (statusMessage()) {
          <p
            role="status"
            [class]="
              'mt-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium ' +
              (statusError() ? 'border-red-200 bg-red-50 text-red-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900')
            "
          >
            {{ statusMessage() }}
          </p>
        }

        <!-- Section Step Selector -->
        <div class="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4">
          <label class="grid min-w-0 flex-1 max-w-md gap-1.5 text-xs font-semibold text-slate-600">
            Section
            <select
              aria-label="Doctor form section"
              [class]="inputCls"
              [ngModel]="activeSection()"
              (ngModelChange)="onSectionSelect($event)"
            >
              @for (sec of sections; track sec.id; let idx = $index) {
                <option [value]="sec.id" [disabled]="!isFrozen() && idx > maxUnlockedStep()">
                  {{ sec.num }}. {{ sec.title }}
                </option>
              }
            </select>
          </label>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
            Step {{ activeStepIndex() + 1 }} of {{ sections.length }}
          </span>
        </div>
      </section>

      <!-- SECTION 1: HIS & LIS AUTO-FETCHED DETAILS (ALWAYS LOCKED) -->
      @if (showSection('autofetch')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f9f6f8] px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">1</span>
              <h4 class="font-semibold text-slate-900">HIS &amp; LIS Auto-Fetched Patient &amp; Lab Details</h4>
            </div>
            <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
              <app-icon name="lock" className="h-3.5 w-3.5 text-[#6B1D2F]" />Locked
            </span>
          </header>

          <div class="space-y-5 p-5">
            <!-- UHID Auto-Fetch Lookup Bar -->
            <div class="rounded-xl border border-[#e6cdd5] bg-[#fbf5f7] p-4">
              <div class="flex flex-wrap items-end gap-3">
                <label class="grid min-w-60 flex-1 gap-1.5 text-xs font-semibold text-slate-700">
                  Patient UHID (Auto-Fetches HIS &amp; LIS)
                  <input
                    aria-label="Patient UHID for HIS and LIS auto-fetch"
                    [disabled]="isFrozen()"
                    [class]="inputCls"
                    [ngModel]="uhidInput()"
                    (ngModelChange)="onUhidChange($event)"
                    placeholder="Enter UHID (e.g. 2563-1024)"
                  />
                </label>
                @if (!isFrozen() && uhidInput().trim() !== patientUhid()) {
                  <button type="button" [class]="btnCls" (click)="onUhidChange(patientUhid())">
                    Reset to Patient UHID ({{ patientUhid() }})
                  </button>
                }
              </div>
              <p class="mt-2 text-xs font-medium text-slate-700">
                @if (hisLisSnapshot().found) {
                  HIS &amp; LIS records automatically fetched for UHID <span class="font-mono font-semibold">{{ hisLisSnapshot().uhid }}</span>. All fetched values are read-only.
                } @else {
                  No HIS/LIS record found for UHID <span class="font-mono font-semibold">{{ uhidInput().trim() || '—' }}</span>. Unavailable fields remain blank without fabricated values.
                }
              </p>
            </div>

            @for (group of lockedFieldGroups(); track group.heading) {
              <div [class]="group.divider ? 'border-t border-slate-100 pt-4' : ''">
                <h5 class="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">{{ group.heading }}</h5>
                <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  @for (item of group.fields; track item.label) {
                    <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                      <span class="flex items-center justify-between gap-2">
                        <span>{{ item.label }}</span>
                        <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                      </span>
                      <input
                        disabled
                        readonly
                        [value]="item.value"
                        placeholder="Unavailable in HIS/LIS"
                        [class]="lockedInputCls"
                      />
                    </label>
                  }
                </div>
              </div>
            }
          </div>
        </section>
      }

      <!-- SECTION 2 (SECTION A): PATIENT-LEVEL CAPA LINKAGE -->
      @if (showSection('capa')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">A</span>
              <h4 class="font-semibold text-slate-900">Patient-Level CAPA Linkage</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Doctor Entry' }}</span>
          </header>

          <div class="space-y-3 p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-slate-600">Record HICC / CAPA linkage actions, ownership, and verified closure evidence.</p>
              @if (!isFrozen()) {
                <button
                  type="button"
                  [class]="iconAddBtnCls"
                  title="Add row"
                  aria-label="Add row"
                  (click)="addCapaRow()"
                >
                  <app-icon name="plus" className="h-4 w-4" />
                </button>
              }
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[700px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">HICC / CAPA Reference</th>
                    <th class="px-3 py-2.5">Patient-Level Action / Due Date</th>
                    <th class="px-3 py-2.5">Owner</th>
                    <th class="px-3 py-2.5">Verified Closure Evidence</th>
                    @if (!isFrozen()) {
                      <th class="w-16 px-3 py-2.5 text-center">Action</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().capaLinkage; track $index; let i = $index) {
                    @let errDocCapaRef = showError('capa', row.reference);
                    @let errDocCapaAct = showError('capa', row.actionDueDate);
                    @let errDocCapaOwn = showError('capa', row.owner);
                    @let errDocCapaEv = showError('capa', row.closureEvidence);
                    <tr class="border-t border-slate-100 align-top">
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="HICC / CAPA Reference"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errDocCapaRef ? 'true' : null"
                          [class]="cellAreaFieldCls('capa', row.reference)"
                          [ngModel]="row.reference"
                          (ngModelChange)="updateRow('capaLinkage', i, 'reference', $event)"
                          placeholder="CAPA reference"
                        ></textarea>
                        @if (errDocCapaRef) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Patient-Level Action / Due Date"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errDocCapaAct ? 'true' : null"
                          [class]="cellAreaFieldCls('capa', row.actionDueDate)"
                          [ngModel]="row.actionDueDate"
                          (ngModelChange)="updateRow('capaLinkage', i, 'actionDueDate', $event)"
                          placeholder="Action & due date"
                        ></textarea>
                        @if (errDocCapaAct) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Owner"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errDocCapaOwn ? 'true' : null"
                          [class]="cellAreaFieldCls('capa', row.owner)"
                          [ngModel]="row.owner"
                          (ngModelChange)="updateRow('capaLinkage', i, 'owner', $event)"
                          placeholder="Doctor / assigned owner"
                        ></textarea>
                        @if (errDocCapaOwn) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Verified Closure Evidence"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errDocCapaEv ? 'true' : null"
                          [class]="cellAreaFieldCls('capa', row.closureEvidence)"
                          [ngModel]="row.closureEvidence"
                          (ngModelChange)="updateRow('capaLinkage', i, 'closureEvidence', $event)"
                          placeholder="Verification summary"
                        ></textarea>
                        @if (errDocCapaEv) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      @if (!isFrozen()) {
                        <td class="p-2 text-center align-middle">
                          <button
                            type="button"
                            [disabled]="form().capaLinkage.length <= 1"
                            [class]="iconRemoveBtnCls + ' disabled:cursor-not-allowed disabled:opacity-40'"
                            title="Remove row"
                            aria-label="Remove row"
                            (click)="removeRow('capaLinkage', i)"
                          >
                            <app-icon name="minus" className="h-4 w-4" />
                          </button>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </section>
      }

      <!-- SECTION 3 (SECTION B): DATE OF COMPLICATION & DETAILS -->
      @if (showSection('complications')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">B</span>
              <h4 class="font-semibold text-slate-900">Date of Complication &amp; Details</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Doctor Entry' }}</span>
          </header>

          <div class="space-y-3 p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-slate-600">Document access events, complications, interventions, and clinical outcomes.</p>
              @if (!isFrozen()) {
                <button
                  type="button"
                  [class]="iconAddBtnCls"
                  title="Add row"
                  aria-label="Add row"
                  (click)="addComplicationRecordRow()"
                >
                  <app-icon name="plus" className="h-4 w-4" />
                </button>
              }
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[660px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">Date of Complication &amp; Details</th>
                    <th class="px-3 py-2.5">Access Event / Complication / Intervention</th>
                    <th class="px-3 py-2.5">Treating Clinician / Outcome</th>
                    @if (!isFrozen()) {
                      <th class="w-16 px-3 py-2.5 text-center">Action</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().complicationRecords; track $index; let i = $index) {
                    @let errCompDate = showError('complications', row.dateAndDetails);
                    @let errCompAcc = showError('complications', row.accessEventIntervention);
                    @let errCompClin = showError('complications', row.clinicianOutcome);
                    <tr class="border-t border-slate-100 align-top">
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Date of Complication & Details"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errCompDate ? 'true' : null"
                          [class]="cellAreaFieldCls('complications', row.dateAndDetails)"
                          [ngModel]="row.dateAndDetails"
                          (ngModelChange)="updateRow('complicationRecords', i, 'dateAndDetails', $event)"
                          placeholder="Date & clinical details"
                        ></textarea>
                        @if (errCompDate) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Access Event / Complication / Intervention"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errCompAcc ? 'true' : null"
                          [class]="cellAreaFieldCls('complications', row.accessEventIntervention)"
                          [ngModel]="row.accessEventIntervention"
                          (ngModelChange)="updateRow('complicationRecords', i, 'accessEventIntervention', $event)"
                          placeholder="Event, complication & intervention"
                        ></textarea>
                        @if (errCompAcc) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      <td class="p-2">
                        <textarea
                          rows="2"
                          aria-label="Treating Clinician / Outcome"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [attr.data-invalid]="errCompClin ? 'true' : null"
                          [class]="cellAreaFieldCls('complications', row.clinicianOutcome)"
                          [ngModel]="row.clinicianOutcome"
                          (ngModelChange)="updateRow('complicationRecords', i, 'clinicianOutcome', $event)"
                          placeholder="Clinician & outcome"
                        ></textarea>
                        @if (errCompClin) { <p class="mt-1 text-xs font-medium text-red-700">Required</p> }
                      </td>
                      @if (!isFrozen()) {
                        <td class="p-2 text-center align-middle">
                          <button
                            type="button"
                            [disabled]="form().complicationRecords.length <= 1"
                            [class]="iconRemoveBtnCls + ' disabled:cursor-not-allowed disabled:opacity-40'"
                            title="Remove row"
                            aria-label="Remove row"
                            (click)="removeRow('complicationRecords', i)"
                          >
                            <app-icon name="minus" className="h-4 w-4" />
                          </button>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </section>
      }

      <!-- SECTION 4 (SECTION C): PATIENT-SPECIFIC ACCESS PRECAUTIONS / PLANNED INTERVENTION -->
      @if (showSection('precautions')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">C</span>
              <h4 class="font-semibold text-slate-900">Patient-specific access precautions / planned intervention</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Doctor Entry' }}</span>
          </header>

          <div class="space-y-6 p-5">
            <div class="border-b border-slate-100 pb-3">
              <h5 class="text-sm font-semibold text-slate-900">A6–A8. Standing dialysis prescription and infection baseline</h5>
              <p class="mt-0.5 text-xs font-medium text-slate-600">A6. Physician-authorised standing dialysis prescription</p>
            </div>

            <!-- A. PRESCRIPTION DETAILS -->
            <div class="space-y-3">
              <h6 class="text-xs font-bold uppercase tracking-wider text-[#6B1D2F]">A. Prescription Details</h6>
              <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Prescription first issued
                  <input
                    type="date"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().prescriptionFirstIssued)"
                    [attr.data-invalid]="showError('precautions', form().prescriptionFirstIssued) ? 'true' : null"
                    [ngModel]="form().prescriptionFirstIssued"
                    (ngModelChange)="setField('prescriptionFirstIssued', $event)"
                  />
                  @if (showError('precautions', form().prescriptionFirstIssued)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Reviewed date
                  <input
                    type="date"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().reviewedDate)"
                    [attr.data-invalid]="showError('precautions', form().reviewedDate) ? 'true' : null"
                    [ngModel]="form().reviewedDate"
                    (ngModelChange)="setField('reviewedDate', $event)"
                  />
                  @if (showError('precautions', form().reviewedDate)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Frequency days
                  <input
                    type="text"
                    list="doctor-frequency-options"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().frequencyDays)"
                    [attr.data-invalid]="showError('precautions', form().frequencyDays) ? 'true' : null"
                    [ngModel]="form().frequencyDays"
                    (ngModelChange)="setField('frequencyDays', $event)"
                    placeholder="e.g. Alternate days (Mon/Wed/Fri) or 3 days/week"
                  />
                  <datalist id="doctor-frequency-options">
                    <option value="Alternate days (Mon / Wed / Fri)"></option>
                    <option value="Alternate days (Tue / Thu / Sat)"></option>
                    <option value="Every 2 days"></option>
                    <option value="3 days/week"></option>
                    <option value="2 days/week"></option>
                    <option value="Daily"></option>
                    <option value="Weekly"></option>
                  </datalist>
                  @if (showError('precautions', form().frequencyDays)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Next scheduled dialysis date
                  <input
                    type="date"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="inputCls"
                    [ngModel]="form().nextHdDate || ''"
                    (ngModelChange)="setField('nextHdDate', $event)"
                  />
                </label>

                <fieldset class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  <legend class="text-sm font-medium text-slate-700">Assigned shift</legend>
                  <div
                    tabindex="-1"
                    [attr.data-invalid]="showShiftError() ? 'true' : null"
                    [class]="'flex gap-2 rounded-xl ' + (showShiftError() ? 'ring-2 ring-red-500 bg-red-50/60 p-0.5' : '')"
                  >
                    @for (shift of shiftOptions; track shift) {
                      <label
                        [class]="
                          'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm cursor-pointer ' +
                          (hasShift(shift)
                            ? 'border-[#6B1D2F] bg-[#fbf5f7] font-semibold text-[#6B1D2F]'
                            : showShiftError()
                              ? 'border-red-400 bg-red-50'
                              : 'border-slate-200 bg-white')
                        "
                      >
                        <input
                          type="checkbox"
                          [disabled]="isFrozen()"
                          [checked]="hasShift(shift)"
                          (change)="toggleShift(shift, $any($event.target).checked)"
                          class="h-4 w-4 accent-[#6B1D2F]"
                        />
                        {{ shift }}
                      </label>
                    }
                  </div>
                  @if (showShiftError()) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </fieldset>
              </div>
            </div>

            <!-- B. DIALYSIS PRESCRIPTION PARAMETERS -->
            <div class="space-y-3 border-t border-slate-100 pt-5">
              <h6 class="text-xs font-bold uppercase tracking-wider text-[#6B1D2F]">B. Dialysis Prescription Parameters</h6>
              <div class="grid gap-4 md:grid-cols-2">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Modality
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().modality)"
                    [attr.data-invalid]="showError('precautions', form().modality) ? 'true' : null"
                    [ngModel]="form().modality"
                    (ngModelChange)="setField('modality', $event)"
                    placeholder="e.g. Conventional HD / HDF"
                  />
                  @if (showError('precautions', form().modality)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Membrane
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().membrane)"
                    [attr.data-invalid]="showError('precautions', form().membrane) ? 'true' : null"
                    [ngModel]="form().membrane"
                    (ngModelChange)="setField('membrane', $event)"
                    placeholder="e.g. High-flux Polysulfone"
                  />
                  @if (showError('precautions', form().membrane)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialyser specification
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().dialyserSpecification)"
                    [attr.data-invalid]="showError('precautions', form().dialyserSpecification) ? 'true' : null"
                    [ngModel]="form().dialyserSpecification"
                    (ngModelChange)="setField('dialyserSpecification', $event)"
                    placeholder="e.g. F60S / FX80"
                  />
                  @if (showError('precautions', form().dialyserSpecification)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Session duration (min)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().sessionDurationMin)"
                    [attr.data-invalid]="showError('precautions', form().sessionDurationMin) ? 'true' : null"
                    [ngModel]="form().sessionDurationMin"
                    (ngModelChange)="setSessionDuration($event)"
                    placeholder="e.g. 240"
                  />
                  @if (showError('precautions', form().sessionDurationMin)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Qb (mL/min) / Qd (mL/min)
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().qbQd)"
                    [attr.data-invalid]="showError('precautions', form().qbQd) ? 'true' : null"
                    [ngModel]="form().qbQd"
                    (ngModelChange)="setField('qbQd', $event)"
                    placeholder="e.g. 300 / 500"
                  />
                  @if (showError('precautions', form().qbQd)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Target dry weight / Usual UF plan
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().targetDryWeightUfPlan)"
                    [attr.data-invalid]="showError('precautions', form().targetDryWeightUfPlan) ? 'true' : null"
                    [ngModel]="form().targetDryWeightUfPlan"
                    (ngModelChange)="setField('targetDryWeightUfPlan', $event)"
                    placeholder="e.g. 64.5 kg / Max 10 mL/kg/hr"
                  />
                  @if (showError('precautions', form().targetDryWeightUfPlan)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysate Na / K / Ca / HCO3
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().dialysateComposition)"
                    [attr.data-invalid]="showError('precautions', form().dialysateComposition) ? 'true' : null"
                    [ngModel]="form().dialysateComposition"
                    (ngModelChange)="setField('dialysateComposition', $event)"
                    placeholder="e.g. Na 138 / K 2.0 / Ca 1.5 / HCO3 35"
                  />
                  @if (showError('precautions', form().dialysateComposition)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysate Temperature
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().dialysateTemperature)"
                    [attr.data-invalid]="showError('precautions', form().dialysateTemperature) ? 'true' : null"
                    [ngModel]="form().dialysateTemperature"
                    (ngModelChange)="setField('dialysateTemperature', $event)"
                    placeholder="e.g. 36.5 °C"
                  />
                  @if (showError('precautions', form().dialysateTemperature)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Anticoagulation Agent and dose
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().anticoagulationAgentDose)"
                    [attr.data-invalid]="showError('precautions', form().anticoagulationAgentDose) ? 'true' : null"
                    [ngModel]="form().anticoagulationAgentDose"
                    (ngModelChange)="setField('anticoagulationAgentDose', $event)"
                    placeholder="e.g. Unfractionated Heparin 2500 IU bolus + 1000 IU/hr"
                  />
                  @if (showError('precautions', form().anticoagulationAgentDose)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Regular Medicines (ESA / iron / other) Dose and Frequency
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('precautions', form().regularMedicinesDoseFrequency)"
                    [attr.data-invalid]="showError('precautions', form().regularMedicinesDoseFrequency) ? 'true' : null"
                    [ngModel]="form().regularMedicinesDoseFrequency"
                    (ngModelChange)="setField('regularMedicinesDoseFrequency', $event)"
                    placeholder="e.g. Erythropoietin 4000 IU SC weekly, Iron sucrose 100 mg"
                  />
                  @if (showError('precautions', form().regularMedicinesDoseFrequency)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>
            </div>
          </div>
        </section>
      }

      <!-- SECTION 5 (SECTION D): PRESCRIPTION CHANGE / MODIFICATION RECORDS -->
      @if (showSection('changes')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">D</span>
              <h4 class="font-semibold text-slate-900">Prescription Change / Modification Records</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Doctor Entry' }}</span>
          </header>

          <div class="space-y-3 p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-slate-600">Record every prescription modification with indication, new order, and prescriber registration.</p>
              @if (!isFrozen()) {
                <button
                  type="button"
                  [class]="iconAddBtnCls"
                  title="Add row"
                  aria-label="Add row"
                  (click)="addPrescriptionChangeRow()"
                >
                  <app-icon name="plus" className="h-4 w-4" />
                </button>
              }
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[780px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">Change Date/Time</th>
                    <th class="px-3 py-2.5">Parameter</th>
                    <th class="px-3 py-2.5">Indication</th>
                    <th class="px-3 py-2.5">New Order</th>
                    <th class="px-3 py-2.5">Authorized Prescriber / Registration No.</th>
                    @if (!isFrozen()) {
                      <th class="w-16 px-3 py-2.5 text-center">Action</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().prescriptionChanges; track $index; let i = $index) {
                    <tr class="border-t border-slate-100">
                      <td class="p-2 align-top">
                        <input
                          type="datetime-local"
                          aria-label="Change Date/Time"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="cellFieldCls('changes', row.changeDateTime)"
                          [attr.data-invalid]="showError('changes', row.changeDateTime) ? 'true' : null"
                          [ngModel]="row.changeDateTime"
                          (ngModelChange)="updateRow('prescriptionChanges', i, 'changeDateTime', $event)"
                        />
                        @if (showError('changes', row.changeDateTime)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="Parameter"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="cellFieldCls('changes', row.parameter)"
                          [attr.data-invalid]="showError('changes', row.parameter) ? 'true' : null"
                          [ngModel]="row.parameter"
                          (ngModelChange)="updateRow('prescriptionChanges', i, 'parameter', $event)"
                          placeholder="Parameter"
                        />
                        @if (showError('changes', row.parameter)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="Indication"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="cellFieldCls('changes', row.indication)"
                          [attr.data-invalid]="showError('changes', row.indication) ? 'true' : null"
                          [ngModel]="row.indication"
                          (ngModelChange)="updateRow('prescriptionChanges', i, 'indication', $event)"
                          placeholder="Clinical indication"
                        />
                        @if (showError('changes', row.indication)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="New Order"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="cellFieldCls('changes', row.newOrder)"
                          [attr.data-invalid]="showError('changes', row.newOrder) ? 'true' : null"
                          [ngModel]="row.newOrder"
                          (ngModelChange)="updateRow('prescriptionChanges', i, 'newOrder', $event)"
                          placeholder="Updated order"
                        />
                        @if (showError('changes', row.newOrder)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="Authorized Prescriber / Registration No."
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="cellFieldCls('changes', row.authorizedPrescriberRegNo)"
                          [attr.data-invalid]="showError('changes', row.authorizedPrescriberRegNo) ? 'true' : null"
                          [ngModel]="row.authorizedPrescriberRegNo"
                          (ngModelChange)="updateRow('prescriptionChanges', i, 'authorizedPrescriberRegNo', $event)"
                          placeholder="Dr. Name / Reg. No."
                        />
                        @if (showError('changes', row.authorizedPrescriberRegNo)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      @if (!isFrozen()) {
                        <td class="p-2 text-center align-top">
                          <button
                            type="button"
                            [class]="iconRemoveBtnCls"
                            title="Remove row"
                            aria-label="Remove row"
                            (click)="removeRow('prescriptionChanges', i)"
                          >
                            <app-icon name="minus" className="h-4 w-4" />
                          </button>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </section>
      }

      <!-- SECTION 6 (SECTION E): HCV CHRONOLOGY -->
      @if (showSection('hcv')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">E</span>
              <h4 class="font-semibold text-slate-900">HCV chronology – preserve the laboratory method and the entire result sequence</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'LIS Auto-Fetch · Chronological' }}</span>
          </header>

          <div class="space-y-3 p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-slate-600">
                LIS laboratory entries are automatically fetched in chronological order, locked against modification, and preserved without overwriting or duplicating historical results.
              </p>
              @if (!isFrozen()) {
                <button
                  type="button"
                  [class]="iconAddBtnCls"
                  title="Add row"
                  aria-label="Add row"
                  (click)="addHcvRow()"
                >
                  <app-icon name="plus" className="h-4 w-4" />
                </button>
              }
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[780px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">Specimen date</th>
                    <th class="px-3 py-2.5">Anti-HCV assay / result</th>
                    <th class="px-3 py-2.5">RNA: result / IU/mL / LoD</th>
                    <th class="px-3 py-2.5">ALT</th>
                    <th class="px-3 py-2.5">Lab report ID</th>
                    <th class="w-28 px-3 py-2.5 text-center">Source</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().hcvChronology; track row.id; let i = $index) {
                    @let rowLocked = isFrozen() || row.source === 'LIS';
                    <tr class="border-t border-slate-100">
                      <td class="p-2 align-top">
                        <input
                          type="date"
                          aria-label="Specimen date"
                          [disabled]="rowLocked"
                          [readOnly]="rowLocked"
                          [class]="rowLocked ? lockedCellCls : cellFieldCls('hcv', row.specimenDate)"
                          [attr.data-invalid]="!rowLocked && showError('hcv', row.specimenDate) ? 'true' : null"
                          [ngModel]="row.specimenDate"
                          (ngModelChange)="updateHcvRow(i, 'specimenDate', $event)"
                        />
                        @if (!rowLocked && showError('hcv', row.specimenDate)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="Anti-HCV assay / result"
                          [disabled]="rowLocked"
                          [readOnly]="rowLocked"
                          [class]="rowLocked ? lockedCellCls : cellFieldCls('hcv', row.antiHcvAssayResult)"
                          [attr.data-invalid]="!rowLocked && showError('hcv', row.antiHcvAssayResult) ? 'true' : null"
                          [ngModel]="row.antiHcvAssayResult"
                          (ngModelChange)="updateHcvRow(i, 'antiHcvAssayResult', $event)"
                          placeholder="Assay & result"
                        />
                        @if (!rowLocked && showError('hcv', row.antiHcvAssayResult)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="RNA: result / IU/mL / LoD"
                          [disabled]="rowLocked"
                          [readOnly]="rowLocked"
                          [class]="rowLocked ? lockedCellCls : cellFieldCls('hcv', row.rnaResultIuMlLod)"
                          [attr.data-invalid]="!rowLocked && showError('hcv', row.rnaResultIuMlLod) ? 'true' : null"
                          [ngModel]="row.rnaResultIuMlLod"
                          (ngModelChange)="updateHcvRow(i, 'rnaResultIuMlLod', $event)"
                          [placeholder]="row.source === 'LIS' ? 'Unavailable in LIS' : 'Result / IU/mL / LoD'"
                        />
                        @if (!rowLocked && showError('hcv', row.rnaResultIuMlLod)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="ALT"
                          [disabled]="rowLocked"
                          [readOnly]="rowLocked"
                          [class]="rowLocked ? lockedCellCls : cellFieldCls('hcv', row.alt)"
                          [attr.data-invalid]="!rowLocked && showError('hcv', row.alt) ? 'true' : null"
                          [ngModel]="row.alt"
                          (ngModelChange)="updateHcvRow(i, 'alt', $event)"
                          [placeholder]="row.source === 'LIS' ? 'Unavailable in LIS' : 'ALT (U/L)'"
                        />
                        @if (!rowLocked && showError('hcv', row.alt)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          aria-label="Lab report ID"
                          [disabled]="rowLocked"
                          [readOnly]="rowLocked"
                          [class]="rowLocked ? lockedCellCls : cellFieldCls('hcv', row.labReportId)"
                          [attr.data-invalid]="!rowLocked && showError('hcv', row.labReportId) ? 'true' : null"
                          [ngModel]="row.labReportId"
                          (ngModelChange)="updateHcvRow(i, 'labReportId', $event)"
                          placeholder="Lab report ID"
                        />
                        @if (!rowLocked && showError('hcv', row.labReportId)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                      <td class="p-2 text-center align-top">
                        @if (row.source === 'LIS') {
                          <span class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            <app-icon name="lock" className="h-3 w-3" />LIS
                          </span>
                        } @else if (!isFrozen()) {
                          <button
                            type="button"
                            [class]="iconRemoveBtnCls"
                            title="Remove row"
                            aria-label="Remove row"
                            (click)="removeHcvRow(i)"
                          >
                            <app-icon name="minus" className="h-4 w-4" />
                          </button>
                        } @else {
                          <span class="text-xs text-slate-600">Doctor</span>
                        }
                      </td>
                    </tr>
                  }
                  @if (!form().hcvChronology.length) {
                    <tr class="border-t border-slate-100">
                      <td colspan="6" class="px-4 py-4 text-center text-xs text-slate-600">
                        No HCV laboratory records currently available in LIS for this UHID.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- D3. Infectious disease / infection-control specialist advisory -->
            <div class="space-y-4 border-t border-slate-200 pt-5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h5 class="text-sm font-semibold text-slate-900">D3. Infectious disease / infection-control specialist advisory:</h5>
                <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Doctor Entry' }}</span>
              </div>

              <div class="grid gap-4">
                <label class="grid min-w-0 max-w-xs gap-1.5 text-sm font-medium text-slate-700">
                  Review date
                  <input
                    type="date"
                    aria-label="D3 Review date"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('hcv', form().d3ReviewDate)"
                    [attr.data-invalid]="showError('hcv', form().d3ReviewDate) ? 'true' : null"
                    [ngModel]="form().d3ReviewDate"
                    (ngModelChange)="setField('d3ReviewDate', $event)"
                  />
                  @if (showError('hcv', form().d3ReviewDate)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Findings / assessed infection status
                  <textarea
                    rows="3"
                    aria-label="Findings / assessed infection status"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="areaFieldCls('hcv', form().d3FindingsInfectionStatus)"
                    [attr.data-invalid]="showError('hcv', form().d3FindingsInfectionStatus) ? 'true' : null"
                    [ngModel]="form().d3FindingsInfectionStatus"
                    (ngModelChange)="setField('d3FindingsInfectionStatus', $event)"
                    placeholder="Document infectious disease / infection-control findings and assessed infection status"
                  ></textarea>
                  @if (showError('hcv', form().d3FindingsInfectionStatus)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Specific instruction and next due date
                  <textarea
                    rows="3"
                    aria-label="Specific instruction and next due date"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="areaFieldCls('hcv', form().d3SpecificInstructionNextDue)"
                    [attr.data-invalid]="showError('hcv', form().d3SpecificInstructionNextDue) ? 'true' : null"
                    [ngModel]="form().d3SpecificInstructionNextDue"
                    (ngModelChange)="setField('d3SpecificInstructionNextDue', $event)"
                    placeholder="Enter specific infection-control instructions, isolation precautions, and next review due date"
                  ></textarea>
                  @if (showError('hcv', form().d3SpecificInstructionNextDue)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 max-w-xl gap-1.5 text-sm font-medium text-slate-700">
                  <span class="flex flex-wrap items-center justify-between gap-2">
                    <span>Specialist name / signature</span>
                    @if (!isFrozen()) {
                      <button
                        type="button"
                        class="text-xs font-semibold text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] cursor-pointer"
                        (click)="applySpecialistSignature()"
                      >
                        Sign as {{ activeDoctorName() }}
                      </button>
                    }
                  </span>
                  <input
                    type="text"
                    aria-label="Specialist name / signature"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('hcv', form().d3SpecialistNameSignature) + ' font-medium'"
                    [attr.data-invalid]="showError('hcv', form().d3SpecialistNameSignature) ? 'true' : null"
                    [ngModel]="form().d3SpecialistNameSignature"
                    (ngModelChange)="setField('d3SpecialistNameSignature', $event)"
                    placeholder="Enter specialist name and signature / registration"
                  />
                  @if (showError('hcv', form().d3SpecialistNameSignature)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>
            </div>
          </div>
        </section>
      }

      <app-form-step-bar
        [isFirst]="isFirstStep()"
        [isLast]="isLastStep()"
        [frozen]="isFrozen()"
        (previous)="previousStep()"
        (nextFrozen)="nextFrozenStep()"
        (saveDraft)="saveDraft()"
        (saveAndProceed)="saveAndProceed()"
        (submitForm)="requestSubmit()"
      />

      <!-- Submit Confirmation Dialog -->
      @if (confirmSubmitOpen() && !isFrozen()) {
        <app-dialog title="Submit Doctor Form" (close)="confirmSubmitOpen.set(false)">
          <div class="space-y-4">
            <p class="text-sm leading-6 text-slate-700">
              Are you sure you want to submit the Doctor Clinical Form for <strong>{{ patient().name }}</strong>
              (<span class="font-mono">{{ patientUhid() }}</span>)?
            </p>
            <p class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Once submitted, the entire form will be frozen and cannot be modified. Use <strong>Save</strong> if you still need to edit fields later.
            </p>
            <div class="flex flex-wrap justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="confirmSubmitOpen.set(false)">Cancel</button>
              <button type="button" [class]="greenCls" (click)="submitAndFreeze()">
                <app-icon name="lock" className="h-4 w-4" />Confirm Submit
              </button>
            </div>
          </div>
        </app-dialog>
      }
    </div>
  `,
})
export class DoctorPatientFormComponent {
  private readonly state = inject(DialysisStateService);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  readonly patient = input.required<ClinicalRecord>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();

  readonly saveForm = output<DoctorFormData>();

  readonly activeSection = signal<DoctorSectionId>('autofetch');
  readonly validationTriggered = signal<Partial<Record<DoctorSectionId, boolean>>>({});
  readonly confirmSubmitOpen = signal(false);
  readonly statusMessage = signal('');
  readonly statusError = signal(false);
  readonly uhidInput = signal('');
  readonly form = signal<DoctorFormData>(this.emptyForm());

  readonly sections = DOCTOR_SECTION_META;
  readonly shiftOptions: DoctorShiftCode[] = ['M', 'A', 'E'];
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly iconAddBtnCls = ICON_ADD_BTN_CLS;
  readonly iconRemoveBtnCls = ICON_REMOVE_BTN_CLS;
  readonly lockedInputCls =
    'min-h-11 w-full min-w-0 rounded-xl border border-slate-400 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 placeholder:text-slate-400/50 disabled:cursor-not-allowed disabled:opacity-100';
  readonly cellCls =
    'min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-[#9c5a6e] focus:ring-2 focus:ring-[#6B1D2F]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600';
  readonly lockedCellCls =
    'min-h-10 w-full min-w-0 rounded-lg border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-700 placeholder:text-slate-400/50 disabled:cursor-not-allowed disabled:opacity-100';
  readonly cellAreaCls =
    'min-h-16 w-full min-w-0 resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-[#9c5a6e] focus:ring-2 focus:ring-[#6B1D2F]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600';

  readonly activeStepIndex = computed(() => Math.max(0, this.sections.findIndex(s => s.id === this.activeSection())));
  readonly isFirstStep = computed(() => this.activeStepIndex() === 0);
  readonly isLastStep = computed(() => this.activeStepIndex() === this.sections.length - 1);
  readonly maxUnlockedStep = computed(() => {
    const idx = this.firstIncompleteIndex();
    return idx === -1 ? this.sections.length - 1 : idx;
  });

  readonly patientUhid = computed(() => this.patient().uhid || this.patient().id);

  readonly activeDoctorName = computed(() => {
    const doctorId = this.state.queryIdentity().Doctor || 'DOC-003';
    return this.state.queryPeople().find(p => p.id === doctorId)?.name || this.patient().doctor || 'Dr. Meera Raman';
  });

  readonly isFrozen = computed(
    () => this.patient().doctorForm?.status === 'submitted' || this.form().status === 'submitted'
  );

  readonly hisLisSnapshot = computed<DoctorHisLisSnapshot>(() => {
    const u = this.uhidInput().trim() || this.patientUhid();
    return this.state.fetchHisLisByUhid(u, this.patient());
  });

  readonly lockedFieldGroups = computed(() => {
    const snap = this.hisLisSnapshot();
    return [
      { heading: 'HIS — Patient Details', divider: false, fields: snap.hisFields },
      { heading: 'HIS — Session, Machine & Clinical Details', divider: true, fields: snap.sessionFields },
      { heading: 'LIS — Laboratory & Viral Screening Details', divider: true, fields: snap.lisFields },
    ];
  });

  private lastPatientId = '';
  private lastSavedMarker = '';

  constructor() {
    effect(() => {
      const p = this.patient();
      const df = p.doctorForm;
      const marker = `${p.id}|${df?.status || ''}|${df?.lastSavedAt || ''}|${df?.submittedAt || ''}`;
      if (this.lastPatientId !== p.id || this.lastSavedMarker !== marker) {
        const isPatientSwitch = this.lastPatientId !== p.id;
        this.lastPatientId = p.id;
        this.lastSavedMarker = marker;
        const defaultUhid = df?.uhidFetched || p.uhid || p.id;
        this.uhidInput.set(defaultUhid);
        const snap = this.state.fetchHisLisByUhid(defaultUhid, p);
        const loaded = buildInitialDoctorForm(p, snap.hcvRecords, defaultUhid);
        this.form.set(loaded);
        if (isPatientSwitch) {
          this.validationTriggered.set({});
          if (df?.status === 'submitted') {
            this.activeSection.set(this.sections[0].id);
          } else if (df?.lastSavedAt) {
            const resumeIdx = this.findFirstIncompleteIndex(loaded);
            this.activeSection.set(this.sections[resumeIdx === -1 ? this.sections.length - 1 : resumeIdx].id);
          } else {
            this.activeSection.set(this.sections[0].id);
          }
        }
        this.statusMessage.set('');
        this.statusError.set(false);
      }
    });
  }

  private emptyForm(): DoctorFormData {
    return {
      status: 'draft',
      uhidFetched: '',
      capaLinkage: [],
      complicationRecords: [],
      prescriptionFirstIssued: '',
      reviewedDate: '',
      frequencyDays: '',
      nextHdDate: '',
      assignedShift: [],
      modality: '',
      membrane: '',
      dialyserSpecification: '',
      sessionDurationMin: '',
      qbQd: '',
      targetDryWeightUfPlan: '',
      dialysateComposition: '',
      dialysateTemperature: '',
      anticoagulationAgentDose: '',
      regularMedicinesDoseFrequency: '',
      prescriptionChanges: [],
      hcvChronology: [],
      d3ReviewDate: '',
      d3FindingsInfectionStatus: '',
      d3SpecificInstructionNextDue: '',
      d3SpecialistNameSignature: '',
    };
  }

  showSection(id: DoctorSectionId): boolean {
    return this.activeSection() === id;
  }

  onSectionSelect(id: DoctorSectionId): void {
    const idx = this.sections.findIndex(s => s.id === id);
    if (idx < 0) return;
    if (!this.isFrozen() && idx > this.maxUnlockedStep()) return;
    this.activeSection.set(id);
    this.statusMessage.set('');
    this.statusError.set(false);
    scrollToStepTop(this.hostRef.nativeElement);
  }

  isBlank(val: unknown): boolean {
    return isBlankValue(val);
  }

  showError(section: DoctorSectionId, value: unknown): boolean {
    return !this.isFrozen() && !!this.validationTriggered()[section] && this.isBlank(value);
  }

  showShiftError(): boolean {
    return !this.isFrozen() && !!this.validationTriggered()['precautions'] && this.form().assignedShift.length === 0;
  }

  fieldCls(section: DoctorSectionId, value: unknown): string {
    return this.showError(section, value) ? this.inputCls + INVALID_FIELD_CLS : this.inputCls;
  }

  areaFieldCls(section: DoctorSectionId, value: unknown): string {
    return (this.inputCls + ' min-h-24 py-2.5') + (this.showError(section, value) ? INVALID_FIELD_CLS : '');
  }

  cellFieldCls(section: DoctorSectionId, value: unknown): string {
    return this.showError(section, value) ? this.cellCls + INVALID_FIELD_CLS : this.cellCls;
  }

  cellAreaFieldCls(section: DoctorSectionId, value: unknown): string {
    return this.showError(section, value) ? this.cellAreaCls + INVALID_FIELD_CLS : this.cellAreaCls;
  }

  isStepValid(id: DoctorSectionId, data: DoctorFormData = this.form()): boolean {
    switch (id) {
      case 'autofetch':
        return true;
      case 'capa':
        return (
          data.capaLinkage.length > 0 &&
          data.capaLinkage.every(
            r => !isBlankValue(r.reference) && !isBlankValue(r.actionDueDate) && !isBlankValue(r.owner) && !isBlankValue(r.closureEvidence)
          )
        );
      case 'complications':
        return (
          data.complicationRecords.length > 0 &&
          data.complicationRecords.every(
            r => !isBlankValue(r.dateAndDetails) && !isBlankValue(r.accessEventIntervention) && !isBlankValue(r.clinicianOutcome)
          )
        );
      case 'precautions':
        return (
          !isBlankValue(data.prescriptionFirstIssued) &&
          !isBlankValue(data.reviewedDate) &&
          !isBlankValue(data.frequencyDays) &&
          data.assignedShift.length > 0 &&
          !isBlankValue(data.modality) &&
          !isBlankValue(data.membrane) &&
          !isBlankValue(data.dialyserSpecification) &&
          !isBlankValue(data.sessionDurationMin) &&
          !isBlankValue(data.qbQd) &&
          !isBlankValue(data.targetDryWeightUfPlan) &&
          !isBlankValue(data.dialysateComposition) &&
          !isBlankValue(data.dialysateTemperature) &&
          !isBlankValue(data.anticoagulationAgentDose) &&
          !isBlankValue(data.regularMedicinesDoseFrequency)
        );
      case 'changes':
        return (
          data.prescriptionChanges.length > 0 &&
          data.prescriptionChanges.every(
            r =>
              !isBlankValue(r.changeDateTime) &&
              !isBlankValue(r.parameter) &&
              !isBlankValue(r.indication) &&
              !isBlankValue(r.newOrder) &&
              !isBlankValue(r.authorizedPrescriberRegNo)
          )
        );
      case 'hcv': {
        const docRowsOk = data.hcvChronology
          .filter(r => r.source !== 'LIS')
          .every(
            r =>
              !isBlankValue(r.specimenDate) &&
              !isBlankValue(r.antiHcvAssayResult) &&
              !isBlankValue(r.rnaResultIuMlLod) &&
              !isBlankValue(r.alt) &&
              !isBlankValue(r.labReportId)
          );
        return (
          docRowsOk &&
          !isBlankValue(data.d3ReviewDate) &&
          !isBlankValue(data.d3FindingsInfectionStatus) &&
          !isBlankValue(data.d3SpecificInstructionNextDue) &&
          !isBlankValue(data.d3SpecialistNameSignature)
        );
      }
    }
  }

  private findFirstIncompleteIndex(data: DoctorFormData): number {
    return this.sections.findIndex(s => !this.isStepValid(s.id, data));
  }

  firstIncompleteIndex(): number {
    return this.findFirstIncompleteIndex(this.form());
  }

  previousStep(): void {
    const idx = this.activeStepIndex();
    if (idx <= 0) return;
    this.activeSection.set(this.sections[idx - 1].id);
    this.statusMessage.set('');
    this.statusError.set(false);
    scrollToStepTop(this.hostRef.nativeElement);
  }

  nextFrozenStep(): void {
    if (!this.isFrozen()) return;
    const idx = this.activeStepIndex();
    if (idx >= this.sections.length - 1) return;
    this.activeSection.set(this.sections[idx + 1].id);
    scrollToStepTop(this.hostRef.nativeElement);
  }

  saveAndProceed(): void {
    if (this.isFrozen()) return;
    const current = this.activeSection();
    this.validationTriggered.update(curr => ({ ...curr, [current]: true }));
    if (!this.isStepValid(current)) {
      this.statusError.set(true);
      this.statusMessage.set('Please complete all required fields in this step before proceeding.');
      focusFirstInvalidField(this.hostRef.nativeElement);
      return;
    }
    if (!this.saveDraft(true)) return;
    const idx = this.activeStepIndex();
    if (idx < this.sections.length - 1) {
      this.activeSection.set(this.sections[idx + 1].id);
      this.statusError.set(false);
      this.statusMessage.set('Step saved.');
      scrollToStepTop(this.hostRef.nativeElement);
    }
  }

  requestSubmit(): void {
    if (this.isFrozen()) return;
    const current = this.activeSection();
    this.validationTriggered.update(curr => ({ ...curr, [current]: true }));
    if (!this.isStepValid(current)) {
      this.statusError.set(true);
      this.statusMessage.set('Please complete all required fields in this step before submitting.');
      focusFirstInvalidField(this.hostRef.nativeElement);
      return;
    }
    const incompleteIdx = this.firstIncompleteIndex();
    if (incompleteIdx !== -1) {
      const target = this.sections[incompleteIdx];
      this.activeSection.set(target.id);
      this.validationTriggered.update(curr => ({ ...curr, [target.id]: true }));
      this.statusError.set(true);
      this.statusMessage.set(`Please complete "${target.title}" before submitting.`);
      focusFirstInvalidField(this.hostRef.nativeElement);
      return;
    }
    if (!this.saveDraft(true)) return;
    this.statusError.set(false);
    this.statusMessage.set('');
    this.confirmSubmitOpen.set(true);
  }

  formatTime(iso: string): string {
    return formatDateTimeDDMMYYYY(iso);
  }

  onUhidChange(nextUhid: string): void {
    if (this.isFrozen()) return;
    this.uhidInput.set(nextUhid);
    const snap = this.state.fetchHisLisByUhid(nextUhid, this.patient());
    this.form.update(curr => ({
      ...curr,
      uhidFetched: nextUhid.trim(),
      hcvChronology: mergeHcvRows(curr.hcvChronology, snap.hcvRecords),
    }));
  }

  setField<K extends keyof DoctorFormData>(key: K, value: DoctorFormData[K]): void {
    if (this.isFrozen()) return;
    this.form.update(curr => ({ ...curr, [key]: value }));
  }

  setSessionDuration(value: unknown): void {
    const str = value === null || value === undefined ? '' : String(value);
    this.setField('sessionDurationMin', str);
  }

  applySpecialistSignature(): void {
    if (this.isFrozen()) return;
    const stamp = new Date().toLocaleDateString('en-GB');
    this.setField('d3SpecialistNameSignature', `${this.activeDoctorName()} · Signed ${stamp}`);
  }

  hasShift(code: DoctorShiftCode): boolean {
    return this.form().assignedShift.includes(code);
  }

  toggleShift(code: DoctorShiftCode, checked: boolean): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = checked
        ? [...new Set([...curr.assignedShift, code])]
        : curr.assignedShift.filter(s => s !== code);
      return { ...curr, assignedShift: next };
    });
  }

  updateRow(
    table: 'capaLinkage' | 'complicationRecords' | 'prescriptionChanges',
    index: number,
    field: string,
    value: string
  ): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneDoctorForm(curr);
      const rows = next[table] as unknown as Record<string, string>[];
      if (rows[index]) {
        rows[index] = { ...rows[index], [field]: value };
      }
      return next;
    });
  }

  removeRow(
    table: 'capaLinkage' | 'complicationRecords' | 'prescriptionChanges',
    index: number
  ): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneDoctorForm(curr);
      const rows = next[table] as unknown[];
      if (rows.length > 1) {
        rows.splice(index, 1);
      }
      return next;
    });
  }

  addCapaRow(): void {
    if (this.isFrozen()) return;
    const row: CapaLinkageRow = { reference: '', actionDueDate: '', owner: '', closureEvidence: '' };
    this.form.update(curr => ({ ...curr, capaLinkage: [...curr.capaLinkage, row] }));
  }

  addComplicationRecordRow(): void {
    if (this.isFrozen()) return;
    const row: DoctorComplicationRecordRow = { dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' };
    this.form.update(curr => ({ ...curr, complicationRecords: [...curr.complicationRecords, row] }));
  }

  addPrescriptionChangeRow(): void {
    if (this.isFrozen()) return;
    const row: DoctorPrescriptionChangeRow = {
      changeDateTime: '',
      parameter: '',
      indication: '',
      newOrder: '',
      authorizedPrescriberRegNo: '',
    };
    this.form.update(curr => ({ ...curr, prescriptionChanges: [...curr.prescriptionChanges, row] }));
  }

  addHcvRow(): void {
    if (this.isFrozen()) return;
    const row: DoctorHcvChronologyRow = {
      id: `doc-${crypto.randomUUID()}`,
      specimenDate: '',
      antiHcvAssayResult: '',
      rnaResultIuMlLod: '',
      alt: '',
      labReportId: '',
      source: 'Doctor',
    };
    this.form.update(curr => ({ ...curr, hcvChronology: [...curr.hcvChronology, row] }));
  }

  updateHcvRow(
    index: number,
    field: 'specimenDate' | 'antiHcvAssayResult' | 'rnaResultIuMlLod' | 'alt' | 'labReportId',
    value: string
  ): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneDoctorForm(curr);
      const target = next.hcvChronology[index];
      if (!target || target.source === 'LIS') return curr;
      next.hcvChronology[index] = { ...target, [field]: value };
      return next;
    });
  }

  removeHcvRow(index: number): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const target = curr.hcvChronology[index];
      if (!target || target.source === 'LIS') return curr;
      const next = cloneDoctorForm(curr);
      next.hcvChronology.splice(index, 1);
      return next;
    });
  }

  saveDraft(silent = false): boolean {
    if (this.isFrozen()) return false;
    const payload: DoctorFormData = {
      ...cloneDoctorForm(this.form()),
      uhidFetched: this.uhidInput().trim() || this.patientUhid(),
      status: 'draft',
    };
    const result = this.state.saveDoctorForm(this.patient(), payload);
    if (!result.ok || !result.record?.doctorForm) {
      this.statusError.set(true);
      this.statusMessage.set(result.message);
      return false;
    }
    const saved = result.record.doctorForm;
    this.lastSavedMarker = `${this.patient().id}|${saved.status}|${saved.lastSavedAt || ''}|${saved.submittedAt || ''}`;
    this.form.set(cloneDoctorForm(saved));
    this.saveForm.emit(saved);
    if (!silent) {
      this.statusError.set(false);
      this.statusMessage.set('Saved. You can continue editing before submitting.');
    }
    return true;
  }

  submitAndFreeze(): void {
    if (this.isFrozen()) return;
    const payload: DoctorFormData = {
      ...cloneDoctorForm(this.form()),
      uhidFetched: this.uhidInput().trim() || this.patientUhid(),
      status: 'submitted',
    };
    const result = this.state.saveDoctorForm(this.patient(), payload);
    this.confirmSubmitOpen.set(false);
    if (!result.ok || !result.record?.doctorForm) {
      this.statusError.set(true);
      this.statusMessage.set(result.message);
      return;
    }
    const saved = result.record.doctorForm;
    this.lastSavedMarker = `${this.patient().id}|${saved.status}|${saved.lastSavedAt || ''}|${saved.submittedAt || ''}`;
    this.form.set(cloneDoctorForm(saved));
    this.saveForm.emit(saved);
    this.statusError.set(false);
    this.statusMessage.set('Form submitted and permanently locked.');
  }
}
