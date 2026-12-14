import { Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Booking,
  BTN_CLS,
  formatDateTimeDDMMYYYY,
  ClinicalRecord,
  GREEN_CLS,
  INPUT_CLS,
  Machine,
  PANEL_CLS,
  PRIMARY_CLS,
  TechnicianAutoFetchSnapshot,
  TechnicianCheckResult,
  TechnicianFormData,
  TechnicianItemCheckRow,
  TechnicianPreUseCheckRow,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { DialogComponent } from '../shared/dialog.component';
import {
  FormStepBarComponent,
  INVALID_FIELD_CLS,
  focusFirstInvalidField,
  isBlankValue,
  scrollToStepTop,
} from '../shared/form-step-helpers';
import { IconComponent } from '../shared/icon.component';

const TECHNICIAN_SECTION_META = [
  { id: 'autofetch', num: 1, title: 'HIS & LIS Auto-Fetched Patient & Lab Details', badge: 'Locked' },
  { id: 'sectionA', num: 2, title: 'Section A · Item / Check Table', badge: 'Technician Entry' },
  { id: 'sectionB', num: 3, title: 'Section B · Prescribed treatment and equipment by technician', badge: 'Technician Entry' },
  { id: 'sectionC', num: 4, title: 'Section C · Technical and infection-control pre-use verification', badge: 'Technician Entry' },
  { id: 'sectionD', num: 5, title: 'Section D · Machine turnover — linked technical record', badge: 'AUTOFETCH · Locked' },
] as const;

type TechnicianSectionId = (typeof TECHNICIAN_SECTION_META)[number]['id'];

const DEFAULT_ITEM_CHECKS: Omit<TechnicianItemCheckRow, 'performedDate' | 'responsibleStaffOutcome'>[] = [
  { key: 'treatment_schedule', label: 'Dialysis treatment and expected schedule explained' },
  { key: 'avf_cvc_care', label: 'AVF / CVC care, infection-warning signs' },
  { key: 'hbv_counselling', label: 'HBV immunisation / results counselling', performedDateAuto: true },
  { key: 'hcv_disclosure', label: 'HCV result disclosure, referral and treatment (if applicable)' },
  { key: 'medication_adherence', label: 'Medication adherence / reconciliation' },
  { key: 'fluid_diet_nutrition', label: 'Fluid restriction / diet / nutrition' },
  { key: 'consent_understanding', label: 'Consent recorded; patient/attender understanding' },
  { key: 'missed_dialysis_transport', label: 'Missed dialysis / transport or mobility issues' },
];

const DEFAULT_PRE_USE_CHECKS: Omit<TechnicianPreUseCheckRow, 'result' | 'timeException'>[] = [
  { key: 'prev_cleaning_log', label: 'Machine previous CLEANING LOG ID / after-use clearance' },
  { key: 'internal_disinfection', label: 'Internal disinfection cycle completed; machine release valid' },
  { key: 'external_cleaning', label: 'External machine / station high-touch surface cleaning verified' },
  { key: 'self_test_alarms', label: 'Self-test / alarms / air detector / clamps / saline T-junction' },
  { key: 'circuit_assembly', label: 'Correct circuit assembly, priming and lines / connections' },
  { key: 'ro_water_dialysate', label: 'RO water/dialysate release, conductivity and temperature' },
  { key: 'access_asepsis', label: 'Access asepsis / cannulation operator competency verified' },
];

function cloneTechnicianForm(src: TechnicianFormData): TechnicianFormData {
  return {
    ...src,
    itemChecks: (src.itemChecks || []).map(r => ({ ...r })),
    preUseChecks: (src.preUseChecks || []).map(r => ({ ...r })),
    turnover: src.turnover ? { ...src.turnover } : undefined,
  };
}

function buildInitialTechnicianForm(
  patient: ClinicalRecord,
  auto: TechnicianAutoFetchSnapshot,
  defaultUhid: string
): TechnicianFormData {
  const existing = patient.technicianForm;
  if (existing) {
    const cloned = cloneTechnicianForm(existing);
    if (!cloned.uhidFetched) cloned.uhidFetched = defaultUhid;
    if (!cloned.itemChecks.length) {
      cloned.itemChecks = DEFAULT_ITEM_CHECKS.map(item => ({
        ...item,
        performedDate: item.performedDateAuto ? auto.hbvCounsellingPerformedDate : '',
        responsibleStaffOutcome: '',
      }));
    } else if (existing.status !== 'submitted') {
      cloned.itemChecks = DEFAULT_ITEM_CHECKS.map(def => {
        const match = cloned.itemChecks.find(r => r.key === def.key);
        return {
          ...def,
          performedDate: def.performedDateAuto ? auto.hbvCounsellingPerformedDate : match?.performedDate || '',
          responsibleStaffOutcome: match?.responsibleStaffOutcome || '',
        };
      });
    }
    if (!cloned.preUseChecks.length) {
      cloned.preUseChecks = DEFAULT_PRE_USE_CHECKS.map((item, idx) => ({
        ...item,
        result: '',
        timeException: idx === 0 ? auto.previousCleaningLogSummary : '',
      }));
    }
    if (existing.status !== 'submitted') {
      cloned.turnover = { ...auto.turnover };
    }
    return cloned;
  }

  return {
    status: 'draft',
    uhidFetched: defaultUhid,
    itemChecks: DEFAULT_ITEM_CHECKS.map(item => ({
      ...item,
      performedDate: item.performedDateAuto ? auto.hbvCounsellingPerformedDate : '',
      responsibleStaffOutcome: '',
    })),
    dialysisNo: '',
    dialyserId: '',
    dialysateK: '',
    dialysateNa: '',
    dialysateBicarbonate: '',
    ufGoal: '',
    heparinAgent: '',
    heparinOrder: '',
    heparinDose: '',
    dialyserSingleUse: false,
    dialysisDuration: '',
    qb: '',
    qd: '',
    acidConcentrateType: '',
    temp: '',
    conductivity: '',
    needleGauge: '',
    catheter: '',
    preUseChecks: DEFAULT_PRE_USE_CHECKS.map((item, idx) => ({
      ...item,
      result: '',
      timeException: idx === 0 ? auto.previousCleaningLogSummary : '',
    })),
    turnover: { ...auto.turnover },
  };
}

@Component({
  selector: 'app-technician-patient-form',
  standalone: true,
  imports: [FormsModule, IconComponent, DialogComponent, FormStepBarComponent],
  template: `
    <div class="space-y-4">
      <!-- Top Form Status & Section Selector -->
      <section data-step-top="true" [class]="panelCls + ' p-4 md:p-5'">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <h3 class="text-lg font-semibold text-slate-900">Technician Clinical Form</h3>
              @if (isFrozen()) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <app-icon name="lock" className="h-3.5 w-3.5" />Submitted
                </span>
              } @else if (patient().technicianForm?.lastSavedAt) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                  <app-icon name="clock" className="h-3.5 w-3.5" />Saved
                </span>
              } @else {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Not Started
                </span>
              }
            </div>

            @if (isFrozen() || patient().technicianForm?.lastSavedAt) {
              <p class="mt-1.5 text-sm text-slate-600">
                @if (isFrozen()) {
                  Submitted by {{ patient().technicianForm?.submittedBy || 'Technician' }}
                  @if (patient().technicianForm?.submittedAt) {
                    on {{ formatTime(patient().technicianForm!.submittedAt!) }}
                  }
                  · All fields are locked.
                } @else if (patient().technicianForm?.lastSavedAt) {
                  <span class="font-medium text-slate-700">Last saved {{ formatTime(patient().technicianForm!.lastSavedAt!) }}.</span>
                }
              </p>
            }
            @if (form().editRequest?.status === 'rejected') {
              <p class="mt-2 text-sm font-semibold text-red-800">
                Edit request rejected by {{ form().editRequest?.reviewedBy || 'Doctor / Admin' }}.
              </p>
            }
          </div>
          @if (isFrozen()) {
            <button
              type="button"
              [class]="btnCls"
              [disabled]="form().editRequest?.status === 'pending'"
              (click)="editRequestOpen.set(true)"
            >
              <app-icon name="log" className="h-4 w-4" />
              {{ form().editRequest?.status === 'pending' ? 'Edit Requested' : 'Request Edit' }}
            </button>
          }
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
        <div class="mt-4 border-t border-slate-100 pt-4">
          <label class="grid max-w-md gap-1.5 text-xs font-semibold text-slate-600">
            <span>Section (Step {{ activeStepIndex() + 1 }} of {{ sections.length }})</span>
            <select
              aria-label="Technician form section"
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
                  Patient UHID (Auto-Fetches HIS, LIS &amp; Linked Records)
                  <input
                    aria-label="Patient UHID for HIS and LIS auto-fetch"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="inputCls"
                    [ngModel]="uhidInput()"
                    (ngModelChange)="onUhidChange($event)"
                    placeholder="Enter UHID (e.g. 2563-3101)"
                  />
                </label>
                @if (!isFrozen() && uhidInput().trim() !== patientUhid()) {
                  <button type="button" [class]="btnCls" (click)="onUhidChange(patientUhid())">
                    Reset to Patient UHID ({{ patientUhid() }})
                  </button>
                }
              </div>
              <p class="mt-2 text-xs font-medium text-slate-700">
                @if (autoSnapshot().hisLis.found) {
                  HIS &amp; LIS records automatically fetched for UHID <span class="font-mono font-semibold">{{ autoSnapshot().hisLis.uhid }}</span>. All fetched values are read-only.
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

      <!-- SECTION A: ITEM / CHECK TABLE -->
      @if (showSection('sectionA')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">A</span>
              <h4 class="font-semibold text-slate-900">Item / Check Table</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Technician Entry' }}</span>
          </header>

          <div class="p-5">
            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[700px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">Item / check</th>
                    <th class="px-3 py-2.5">Performed / date</th>
                    <th class="px-3 py-2.5">Responsible staff / outcome</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().itemChecks; track row.key; let i = $index) {
                    @let autoPerf = !!row.performedDateAuto;
                    @let rowReq = row.key !== 'hcv_disclosure';
                    <tr class="border-t border-slate-100">
                      <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.label }}</td>
                      <td class="p-2 align-top">
                        @if (autoPerf) {
                          <div class="flex items-center gap-2">
                            <input
                              type="text"
                              [attr.aria-label]="row.label + ' Performed / date (Autofetch)'"
                              disabled
                              readonly
                              [value]="row.performedDate"
                              placeholder="Unavailable in LIS/HIS"
                              [class]="lockedCellCls"
                            />
                            <span class="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              <app-icon name="lock" className="h-3 w-3" />AUTOFETCH
                            </span>
                          </div>
                        } @else {
                          <input
                            type="text"
                            [attr.aria-label]="row.label + ' Performed / date'"
                            [disabled]="isFrozen()"
                            [readOnly]="isFrozen()"
                            [class]="rowReq ? cellFieldCls('sectionA', row.performedDate) : cellCls"
                            [attr.data-invalid]="rowReq && showError('sectionA', row.performedDate) ? 'true' : null"
                            [ngModel]="row.performedDate"
                            (ngModelChange)="updateItemCheck(i, 'performedDate', $event)"
                            placeholder="Performed / date"
                          />
                          @if (rowReq && showError('sectionA', row.performedDate)) {
                            <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                          }
                        }
                      </td>
                      <td class="p-2 align-top">
                        <input
                          type="text"
                          [attr.aria-label]="row.label + ' Responsible staff / outcome'"
                          [disabled]="isFrozen()"
                          [readOnly]="isFrozen()"
                          [class]="rowReq ? cellFieldCls('sectionA', row.responsibleStaffOutcome) : cellCls"
                          [attr.data-invalid]="rowReq && showError('sectionA', row.responsibleStaffOutcome) ? 'true' : null"
                          [ngModel]="row.responsibleStaffOutcome"
                          (ngModelChange)="updateItemCheck(i, 'responsibleStaffOutcome', $event)"
                          placeholder="Staff name / outcome"
                        />
                        @if (rowReq && showError('sectionA', row.responsibleStaffOutcome)) {
                          <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </section>
      }

      <!-- SECTION B: PRESCRIBED TREATMENT AND EQUIPMENT BY TECHNICIAN -->
      @if (showSection('sectionB')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">B</span>
              <h4 class="font-semibold text-slate-900">Prescribed treatment and equipment by technician</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Technician Entry' }}</span>
          </header>

          <div class="grid gap-6 p-5 lg:grid-cols-2">
            <!-- LEFT COLUMN -->
            <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
              <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                Dialysis no.
                <input
                  type="text"
                  [disabled]="isFrozen()"
                  [readOnly]="isFrozen()"
                  [class]="fieldCls('sectionB', form().dialysisNo)"
                  [attr.data-invalid]="showError('sectionB', form().dialysisNo) ? 'true' : null"
                  [ngModel]="form().dialysisNo"
                  (ngModelChange)="setField('dialysisNo', $event)"
                  placeholder="Enter dialysis no."
                />
                @if (showError('sectionB', form().dialysisNo)) {
                  <span class="text-xs font-medium text-red-600">Required</span>
                }
              </label>

              <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                Dialyser ID
                <input
                  type="text"
                  [disabled]="isFrozen()"
                  [readOnly]="isFrozen()"
                  [class]="fieldCls('sectionB', form().dialyserId)"
                  [attr.data-invalid]="showError('sectionB', form().dialyserId) ? 'true' : null"
                  [ngModel]="form().dialyserId"
                  (ngModelChange)="setField('dialyserId', $event)"
                  placeholder="Enter dialyser ID"
                />
                @if (showError('sectionB', form().dialyserId)) {
                  <span class="text-xs font-medium text-red-600">Required</span>
                }
              </label>

              <!-- Dialysate K / Na / bicarbonate on one row -->
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysate K
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().dialysateK)"
                    [attr.data-invalid]="showError('sectionB', form().dialysateK) ? 'true' : null"
                    [ngModel]="form().dialysateK"
                    (ngModelChange)="setField('dialysateK', $event)"
                    placeholder="mEq/L"
                  />
                  @if (showError('sectionB', form().dialysateK)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysate Na
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().dialysateNa)"
                    [attr.data-invalid]="showError('sectionB', form().dialysateNa) ? 'true' : null"
                    [ngModel]="form().dialysateNa"
                    (ngModelChange)="setField('dialysateNa', $event)"
                    placeholder="mEq/L"
                  />
                  @if (showError('sectionB', form().dialysateNa)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysate bicarbonate
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().dialysateBicarbonate)"
                    [attr.data-invalid]="showError('sectionB', form().dialysateBicarbonate) ? 'true' : null"
                    [ngModel]="form().dialysateBicarbonate"
                    (ngModelChange)="setField('dialysateBicarbonate', $event)"
                    placeholder="mEq/L"
                  />
                  @if (showError('sectionB', form().dialysateBicarbonate)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>

              <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                UF goal
                <input
                  type="text"
                  [disabled]="isFrozen()"
                  [readOnly]="isFrozen()"
                  [class]="fieldCls('sectionB', form().ufGoal)"
                  [attr.data-invalid]="showError('sectionB', form().ufGoal) ? 'true' : null"
                  [ngModel]="form().ufGoal"
                  (ngModelChange)="setField('ufGoal', $event)"
                  placeholder="e.g. 2.5 L"
                />
                @if (showError('sectionB', form().ufGoal)) {
                  <span class="text-xs font-medium text-red-600">Required</span>
                }
              </label>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Heparin agent
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().heparinAgent)"
                    [attr.data-invalid]="showError('sectionB', form().heparinAgent) ? 'true' : null"
                    [ngModel]="form().heparinAgent"
                    (ngModelChange)="setField('heparinAgent', $event)"
                    placeholder="Agent"
                  />
                  @if (showError('sectionB', form().heparinAgent)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Heparin order
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().heparinOrder)"
                    [attr.data-invalid]="showError('sectionB', form().heparinOrder) ? 'true' : null"
                    [ngModel]="form().heparinOrder"
                    (ngModelChange)="setField('heparinOrder', $event)"
                    placeholder="Order"
                  />
                  @if (showError('sectionB', form().heparinOrder)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Heparin dose
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().heparinDose)"
                    [attr.data-invalid]="showError('sectionB', form().heparinDose) ? 'true' : null"
                    [ngModel]="form().heparinDose"
                    (ngModelChange)="setField('heparinDose', $event)"
                    placeholder="Dose"
                  />
                  @if (showError('sectionB', form().heparinDose)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>
            </div>

            <!-- RIGHT COLUMN -->
            <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
              <div class="pt-1">
                <label
                  [class]="
                    'flex min-h-11 items-center gap-3 rounded-xl border px-3.5 text-sm font-medium cursor-pointer ' +
                    (form().dialyserSingleUse ? 'border-[#6B1D2F] bg-[#fbf5f7] text-[#6B1D2F]' : 'border-slate-200 bg-white text-slate-700')
                  "
                >
                  <input
                    type="checkbox"
                    [disabled]="isFrozen()"
                    [checked]="form().dialyserSingleUse"
                    (change)="setField('dialyserSingleUse', $any($event.target).checked)"
                    class="h-4 w-4 accent-[#6B1D2F]"
                  />
                  <span>Dialyser single use</span>
                </label>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Dialysis duration
                  <input
                    type="number"
                    min="1"
                    step="1"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().dialysisDuration)"
                    [attr.data-invalid]="showError('sectionB', form().dialysisDuration) ? 'true' : null"
                    [ngModel]="form().dialysisDuration"
                    (ngModelChange)="setDuration($event)"
                    placeholder="min"
                  />
                  @if (showError('sectionB', form().dialysisDuration)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Qb
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().qb)"
                    [attr.data-invalid]="showError('sectionB', form().qb) ? 'true' : null"
                    [ngModel]="form().qb"
                    (ngModelChange)="setField('qb', $event)"
                    placeholder="mL/min"
                  />
                  @if (showError('sectionB', form().qb)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Qd
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().qd)"
                    [attr.data-invalid]="showError('sectionB', form().qd) ? 'true' : null"
                    [ngModel]="form().qd"
                    (ngModelChange)="setField('qd', $event)"
                    placeholder="mL/min"
                  />
                  @if (showError('sectionB', form().qd)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Acid concentrate type
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().acidConcentrateType)"
                    [attr.data-invalid]="showError('sectionB', form().acidConcentrateType) ? 'true' : null"
                    [ngModel]="form().acidConcentrateType"
                    (ngModelChange)="setField('acidConcentrateType', $event)"
                    placeholder="Type"
                  />
                  @if (showError('sectionB', form().acidConcentrateType)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Temp
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().temp)"
                    [attr.data-invalid]="showError('sectionB', form().temp) ? 'true' : null"
                    [ngModel]="form().temp"
                    (ngModelChange)="setField('temp', $event)"
                    placeholder="°C"
                  />
                  @if (showError('sectionB', form().temp)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Conductivity
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().conductivity)"
                    [attr.data-invalid]="showError('sectionB', form().conductivity) ? 'true' : null"
                    [ngModel]="form().conductivity"
                    (ngModelChange)="setField('conductivity', $event)"
                    placeholder="mS/cm"
                  />
                  @if (showError('sectionB', form().conductivity)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Needle gauge
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().needleGauge)"
                    [attr.data-invalid]="showError('sectionB', form().needleGauge) ? 'true' : null"
                    [ngModel]="form().needleGauge"
                    (ngModelChange)="setField('needleGauge', $event)"
                    placeholder="e.g. 16G"
                  />
                  @if (showError('sectionB', form().needleGauge)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>

                <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
                  Catheter
                  <input
                    type="text"
                    [disabled]="isFrozen()"
                    [readOnly]="isFrozen()"
                    [class]="fieldCls('sectionB', form().catheter)"
                    [attr.data-invalid]="showError('sectionB', form().catheter) ? 'true' : null"
                    [ngModel]="form().catheter"
                    (ngModelChange)="setField('catheter', $event)"
                    placeholder="Catheter details"
                  />
                  @if (showError('sectionB', form().catheter)) {
                    <span class="text-xs font-medium text-red-600">Required</span>
                  }
                </label>
              </div>
            </div>
          </div>
        </section>
      }

      <!-- SECTION C: TECHNICAL AND INFECTION-CONTROL PRE-USE VERIFICATION -->
      @if (showSection('sectionC')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">C</span>
              <h4 class="font-semibold text-slate-900">Technical and infection-control pre-use verification</h4>
            </div>
            <span class="text-xs font-medium text-slate-600">{{ isFrozen() ? 'Locked' : 'Technician Entry' }}</span>
          </header>

          <div class="space-y-4 p-5">
            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full min-w-[700px] text-left text-sm">
                <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">CHECK BEFORE START</th>
                    <th class="px-3 py-2.5">Result (Y/N/NA), time / exception</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of form().preUseChecks; track row.key; let i = $index) {
                    <tr class="border-t border-slate-100">
                      <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.label }}</td>
                      <td class="p-2 align-top">
                        <div class="flex flex-wrap items-start gap-3">
                          <div class="space-y-1">
                            <div
                              tabindex="-1"
                              [attr.data-invalid]="showPreUseResultError(row) ? 'true' : null"
                              [class]="
                                'flex shrink-0 items-center gap-2 rounded-lg ' +
                                (showPreUseResultError(row) ? 'ring-2 ring-red-500 bg-red-50/60 p-0.5' : '')
                              "
                              role="group"
                              [attr.aria-label]="row.label + ' Result'"
                            >
                              @for (opt of preUseOptions; track opt) {
                                <label
                                  [class]="
                                    'flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ' +
                                    (row.result === opt
                                      ? 'border-[#6B1D2F] bg-[#fbf5f7] text-[#6B1D2F]'
                                      : showPreUseResultError(row)
                                        ? 'border-red-400 bg-red-50 text-red-900'
                                        : 'border-slate-200 bg-white text-slate-700')
                                  "
                                >
                                  <input
                                    type="checkbox"
                                    [disabled]="isFrozen()"
                                    [checked]="row.result === opt"
                                    (change)="togglePreUseResult(i, opt, $any($event.target).checked)"
                                    class="h-3.5 w-3.5 accent-[#6B1D2F]"
                                  />
                                  {{ opt }}
                                </label>
                              }
                            </div>
                            @if (showPreUseResultError(row)) {
                              <span class="block text-[11px] font-medium text-red-600">Required</span>
                            }
                          </div>
                          <div class="min-w-44 flex-1">
                            <input
                              type="text"
                              [attr.aria-label]="row.label + ' time / exception'"
                              [disabled]="isFrozen()"
                              [readOnly]="isFrozen()"
                              [class]="cellFieldCls('sectionC', row.timeException)"
                              [attr.data-invalid]="showError('sectionC', row.timeException) ? 'true' : null"
                              [ngModel]="row.timeException"
                              (ngModelChange)="updatePreUseTimeException(i, $event)"
                              placeholder="Time / exception"
                            />
                            @if (showError('sectionC', row.timeException)) {
                              <span class="mt-0.5 block text-[11px] font-medium text-red-600">Required</span>
                            }
                          </div>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <p class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
              If cleaning, testing, correct identity or safety clearance cannot be confirmed: HOLD use, escalate and record corrective action.
            </p>
          </div>
        </section>
      }

      <!-- SECTION D: MACHINE TURNOVER — LINKED TECHNICAL RECORD (AUTOFETCH) -->
      @if (showSection('sectionD')) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f9f6f8] px-5 py-3.5">
            <div class="flex items-center gap-2.5">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">D</span>
              <h4 class="font-semibold text-slate-900">Machine turnover — linked technical record (not the full unit cleaning log)</h4>
            </div>
            <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
              <app-icon name="lock" className="h-3.5 w-3.5 text-[#6B1D2F]" />AUTOFETCH · Locked
            </span>
          </header>

          @let t = activeTurnover();
          <div class="grid gap-6 p-5 lg:grid-cols-2">
            <!-- LEFT COLUMN -->
            <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>Machine asset ID / station</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.machineAssetStation" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>After-use CLEANING LOG ID</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.afterUseCleaningLogId" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>Internal disinfection cycle / log ID</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.internalDisinfectionCycleLogId" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <fieldset class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <legend class="flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
                  <span>Release to next patient: Cleared / HOLD</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </legend>
                <div class="flex gap-2">
                  @for (opt of ['Cleared', 'HOLD']; track opt) {
                    <label
                      [class]="
                        'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm cursor-not-allowed ' +
                        (t.releaseStatus === opt ? 'border-[#6B1D2F] bg-[#fbf5f7] font-semibold text-[#6B1D2F]' : 'border-slate-200 bg-slate-50 text-slate-500')
                      "
                    >
                      <input
                        type="checkbox"
                        disabled
                        [checked]="t.releaseStatus === opt"
                        class="h-4 w-4 accent-[#6B1D2F]"
                      />
                      {{ opt }}
                    </label>
                  }
                </div>
              </fieldset>

              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>If hold, what reason</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.holdReason" placeholder="—" [class]="lockedInputCls" />
              </label>
            </div>

            <!-- RIGHT COLUMN -->
            <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>Completed treatment session ID</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.completedSessionId" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>External disinfection time</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.externalDisinfectionTime" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                <span class="flex items-center justify-between gap-2">
                  <span>Scheduled deep-clean due date</span>
                  <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
                <input disabled readonly [value]="t.scheduledDeepCleanDueDate" placeholder="Unavailable in linked record" [class]="lockedInputCls" />
              </label>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                  <span class="flex items-center justify-between gap-2">
                    <span>Verifier name</span>
                    <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                  </span>
                  <input disabled readonly [value]="t.verifierName" placeholder="Unavailable" [class]="lockedInputCls" />
                </label>

                <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                  <span class="flex items-center justify-between gap-2">
                    <span>Sign</span>
                    <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                  </span>
                  <input disabled readonly [value]="t.verifierSign" placeholder="Unavailable" [class]="lockedInputCls" />
                </label>

                <label class="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                  <span class="flex items-center justify-between gap-2">
                    <span>Clearance date/time</span>
                    <app-icon name="lock" className="h-3 w-3 shrink-0 text-slate-400" />
                  </span>
                  <input disabled readonly [value]="t.clearanceDateTime" placeholder="Unavailable" [class]="lockedInputCls" />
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
        <app-dialog title="Submit Technician Form" (close)="confirmSubmitOpen.set(false)">
          <div class="space-y-4">
            <p class="text-sm leading-6 text-slate-700">
              Are you sure you want to submit the Technician Clinical Form for <strong>{{ patient().name }}</strong>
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

      @if (editRequestOpen() && isFrozen()) {
        <app-dialog title="Request form edit" (close)="editRequestOpen.set(false)">
          <form class="space-y-4" (submit)="submitEditRequest($event)">
            <p class="text-sm leading-6 text-slate-700">
              Explain why this submitted Technician Clinical Form needs to be reopened. The request will be sent to the Doctor and Admin for review.
            </p>
            <label class="grid gap-2 text-sm font-medium text-slate-700">
              Reason for edit *
              <textarea
                required
                maxlength="500"
                [ngModel]="editRequestReason()"
                (ngModelChange)="editRequestReason.set($event)"
                name="technicianEditReason"
                [class]="inputCls + ' min-h-28 py-3'"
              ></textarea>
            </label>
            <div class="flex justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="editRequestOpen.set(false)">Cancel</button>
              <button type="submit" [class]="primaryCls" [disabled]="!editRequestReason().trim()">Send Request</button>
            </div>
          </form>
        </app-dialog>
      }
    </div>
  `,
})
export class TechnicianPatientFormComponent {
  private readonly state = inject(DialysisStateService);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  readonly patient = input.required<ClinicalRecord>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();

  readonly saveForm = output<TechnicianFormData>();

  readonly activeSection = signal<TechnicianSectionId>('autofetch');
  readonly validationTriggered = signal<Partial<Record<TechnicianSectionId, boolean>>>({});
  readonly confirmSubmitOpen = signal(false);
  readonly editRequestOpen = signal(false);
  readonly editRequestReason = signal('');
  readonly statusMessage = signal('');
  readonly statusError = signal(false);
  readonly uhidInput = signal('');
  readonly form = signal<TechnicianFormData>(this.emptyForm());

  readonly sections = TECHNICIAN_SECTION_META;
  readonly preUseOptions: ('Y' | 'N' | 'NA')[] = ['Y', 'N', 'NA'];
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly lockedInputCls =
    'min-h-11 w-full min-w-0 rounded-xl border border-slate-400 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 placeholder:text-slate-400/50 disabled:cursor-not-allowed disabled:opacity-100';
  readonly cellCls =
    'min-h-10 w-full min-w-0 rounded-lg border border-slate-400 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400/50 focus:border-[#8a4057] focus:ring-2 focus:ring-[#6B1D2F]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600';
  readonly lockedCellCls =
    'min-h-10 w-full min-w-0 rounded-lg border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-700 placeholder:text-slate-400/50 disabled:cursor-not-allowed disabled:opacity-100';

  readonly activeStepIndex = computed(() => Math.max(0, this.sections.findIndex(s => s.id === this.activeSection())));
  readonly isFirstStep = computed(() => this.activeStepIndex() === 0);
  readonly isLastStep = computed(() => this.activeStepIndex() === this.sections.length - 1);
  readonly maxUnlockedStep = computed(() => {
    const idx = this.firstIncompleteIndex();
    return idx === -1 ? this.sections.length - 1 : idx;
  });

  readonly patientUhid = computed(() => this.patient().uhid || this.patient().id);

  readonly isFrozen = computed(
    () => this.patient().technicianForm?.status === 'submitted' || this.form().status === 'submitted'
  );

  readonly autoSnapshot = computed<TechnicianAutoFetchSnapshot>(() => {
    const u = this.uhidInput().trim() || this.patientUhid();
    return this.state.fetchTechnicianAutoData(u, this.patient());
  });

  readonly activeTurnover = computed(() => {
    if (this.isFrozen() && this.form().turnover) {
      return this.form().turnover!;
    }
    return this.autoSnapshot().turnover;
  });

  readonly lockedFieldGroups = computed(() => {
    const snap = this.autoSnapshot().hisLis;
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
      const tf = p.technicianForm;
      const marker = `${p.id}|${tf?.status || ''}|${tf?.lastSavedAt || ''}|${tf?.submittedAt || ''}`;
      if (this.lastPatientId !== p.id || this.lastSavedMarker !== marker) {
        const isPatientSwitch = this.lastPatientId !== p.id;
        this.lastPatientId = p.id;
        this.lastSavedMarker = marker;
        const defaultUhid = tf?.uhidFetched || p.uhid || p.id;
        this.uhidInput.set(defaultUhid);
        const snap = this.state.fetchTechnicianAutoData(defaultUhid, p);
        const loaded = buildInitialTechnicianForm(p, snap, defaultUhid);
        this.form.set(loaded);
        if (isPatientSwitch) {
          this.validationTriggered.set({});
          if (tf?.status === 'submitted') {
            this.activeSection.set(this.sections[0].id);
          } else if (tf?.lastSavedAt) {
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

  private emptyForm(): TechnicianFormData {
    return {
      status: 'draft',
      uhidFetched: '',
      itemChecks: [],
      dialysisNo: '',
      dialyserId: '',
      dialysateK: '',
      dialysateNa: '',
      dialysateBicarbonate: '',
      ufGoal: '',
      heparinAgent: '',
      heparinOrder: '',
      heparinDose: '',
      dialyserSingleUse: false,
      dialysisDuration: '',
      qb: '',
      qd: '',
      acidConcentrateType: '',
      temp: '',
      conductivity: '',
      needleGauge: '',
      catheter: '',
      preUseChecks: [],
    };
  }

  showSection(id: TechnicianSectionId): boolean {
    return this.activeSection() === id;
  }

  onSectionSelect(id: TechnicianSectionId): void {
    const idx = this.sections.findIndex(s => s.id === id);
    if (idx < 0) return;
    if (!this.isFrozen() && idx > this.maxUnlockedStep()) return;
    this.activeSection.set(id);
    this.statusMessage.set('');
    this.statusError.set(false);
    scrollToStepTop(this.hostRef.nativeElement);
  }

  showError(section: TechnicianSectionId, value: unknown): boolean {
    return !this.isFrozen() && !!this.validationTriggered()[section] && isBlankValue(value);
  }

  showPreUseResultError(row: TechnicianPreUseCheckRow): boolean {
    return !this.isFrozen() && !!this.validationTriggered()['sectionC'] && !row.result;
  }

  fieldCls(section: TechnicianSectionId, value: unknown): string {
    return this.showError(section, value) ? this.inputCls + INVALID_FIELD_CLS : this.inputCls;
  }

  cellFieldCls(section: TechnicianSectionId, value: unknown): string {
    return this.showError(section, value) ? this.cellCls + INVALID_FIELD_CLS : this.cellCls;
  }

  isStepValid(id: TechnicianSectionId, data: TechnicianFormData = this.form()): boolean {
    switch (id) {
      case 'autofetch':
        return true;
      case 'sectionA':
        return data.itemChecks
          .filter(r => r.key !== 'hcv_disclosure')
          .every(r => (r.performedDateAuto || !isBlankValue(r.performedDate)) && !isBlankValue(r.responsibleStaffOutcome));
      case 'sectionB':
        return (
          !isBlankValue(data.dialysisNo) &&
          !isBlankValue(data.dialyserId) &&
          !isBlankValue(data.dialysateK) &&
          !isBlankValue(data.dialysateNa) &&
          !isBlankValue(data.dialysateBicarbonate) &&
          !isBlankValue(data.ufGoal) &&
          !isBlankValue(data.heparinAgent) &&
          !isBlankValue(data.heparinOrder) &&
          !isBlankValue(data.heparinDose) &&
          !isBlankValue(data.dialysisDuration) &&
          !isBlankValue(data.qb) &&
          !isBlankValue(data.qd) &&
          !isBlankValue(data.acidConcentrateType) &&
          !isBlankValue(data.temp) &&
          !isBlankValue(data.conductivity) &&
          !isBlankValue(data.needleGauge) &&
          !isBlankValue(data.catheter)
        );
      case 'sectionC':
        return data.preUseChecks.every(r => !!r.result && !isBlankValue(r.timeException));
      case 'sectionD':
        return true;
    }
  }

  private findFirstIncompleteIndex(data: TechnicianFormData): number {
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
    const snap = this.state.fetchTechnicianAutoData(nextUhid, this.patient());
    this.form.update(curr => ({
      ...curr,
      uhidFetched: nextUhid.trim(),
      itemChecks: curr.itemChecks.map(row =>
        row.key === 'hbv_counselling' || row.performedDateAuto
          ? { ...row, performedDate: snap.hbvCounsellingPerformedDate, performedDateAuto: true }
          : row
      ),
      turnover: { ...snap.turnover },
    }));
  }

  setField<K extends keyof TechnicianFormData>(key: K, value: TechnicianFormData[K]): void {
    if (this.isFrozen()) return;
    this.form.update(curr => ({ ...curr, [key]: value }));
  }

  setDuration(value: unknown): void {
    const str = value === null || value === undefined ? '' : String(value);
    this.setField('dialysisDuration', str);
  }

  updateItemCheck(index: number, field: 'performedDate' | 'responsibleStaffOutcome', value: string): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneTechnicianForm(curr);
      const target = next.itemChecks[index];
      if (!target) return curr;
      if (field === 'performedDate' && (target.performedDateAuto || target.key === 'hbv_counselling')) {
        return curr;
      }
      next.itemChecks[index] = { ...target, [field]: value };
      return next;
    });
  }

  togglePreUseResult(index: number, opt: 'Y' | 'N' | 'NA', checked: boolean): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneTechnicianForm(curr);
      const target = next.preUseChecks[index];
      if (!target) return curr;
      const result: TechnicianCheckResult = checked ? opt : '';
      next.preUseChecks[index] = { ...target, result };
      return next;
    });
  }

  updatePreUseTimeException(index: number, value: string): void {
    if (this.isFrozen()) return;
    this.form.update(curr => {
      const next = cloneTechnicianForm(curr);
      const target = next.preUseChecks[index];
      if (!target) return curr;
      next.preUseChecks[index] = { ...target, timeException: value };
      return next;
    });
  }

  saveDraft(silent = false): boolean {
    if (this.isFrozen()) return false;
    const payload: TechnicianFormData = {
      ...cloneTechnicianForm(this.form()),
      uhidFetched: this.uhidInput().trim() || this.patientUhid(),
      status: 'draft',
    };
    const result = this.state.saveTechnicianForm(this.patient(), payload);
    if (!result.ok || !result.record?.technicianForm) {
      this.statusError.set(true);
      this.statusMessage.set(result.message);
      return false;
    }
    const saved = result.record.technicianForm;
    this.lastSavedMarker = `${this.patient().id}|${saved.status}|${saved.lastSavedAt || ''}|${saved.submittedAt || ''}`;
    this.form.set(cloneTechnicianForm(saved));
    this.saveForm.emit(saved);
    if (!silent) {
      this.statusError.set(false);
      this.statusMessage.set('Saved. You can continue editing before submitting.');
    }
    return true;
  }

  submitAndFreeze(): void {
    if (this.isFrozen()) return;
    const payload: TechnicianFormData = {
      ...cloneTechnicianForm(this.form()),
      uhidFetched: this.uhidInput().trim() || this.patientUhid(),
      status: 'submitted',
    };
    const result = this.state.saveTechnicianForm(this.patient(), payload);
    this.confirmSubmitOpen.set(false);
    if (!result.ok || !result.record?.technicianForm) {
      this.statusError.set(true);
      this.statusMessage.set(result.message);
      return;
    }
    const saved = result.record.technicianForm;
    this.lastSavedMarker = `${this.patient().id}|${saved.status}|${saved.lastSavedAt || ''}|${saved.submittedAt || ''}`;
    this.form.set(cloneTechnicianForm(saved));
    this.saveForm.emit(saved);
    this.statusError.set(false);
    this.statusMessage.set('Form submitted and permanently locked.');
  }

  submitEditRequest(event: Event): void {
    event.preventDefault();
    const reason = this.editRequestReason().trim();
    if (!this.isFrozen() || !reason) return;
    const current = this.form();
    const payload: TechnicianFormData = {
      ...cloneTechnicianForm(current),
      editRequest: {
        status: 'pending',
        reason,
        requestedBy: current.submittedBy || 'Technician',
        requestedAt: new Date().toISOString(),
      },
    };
    this.form.set(payload);
    this.saveForm.emit(payload);
    this.editRequestOpen.set(false);
    this.editRequestReason.set('');
    this.statusError.set(false);
    this.statusMessage.set('Edit request sent to the Doctor and Admin.');
  }
}
