import { Component, ElementRef, computed, effect, input, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  CLINICAL_POOLS,
  CLINICAL_SEEDS,
  ClinicalRecord,
  DoctorFormData,
  FormEditRequest,
  GREEN_CLS,
  INPUT_CLS,
  INVESTIGATION_TESTS,
  MANDATORY_TESTS,
  NurseFormData,
  PANEL_CLS,
  PRIMARY_CLS,
  PrescribedMedication,
  TechnicianFormData,
  Booking as BookingType,
  isInpatientRecord,
  isIntradialyticSectionOpen,
  isPostDialyticSectionOpen,
  machinePoolName,
  machinePoolText,
  normalizePrescribedMedications,
  patientCriticalAlert,
  patientNextSchedules,
  pendingClinical,
  prescribedClinical,
  requiredClinicalReports,
  submittedClinicalReports,
  validDemographics,
  validOrderId,
  validVitals,
  Machine,
  formatDateTimeDDMMYYYY,
} from '../../models/dialysis.models';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';
import { ClinicalStatusComponent } from '../shared/badge.component';
import { ClinicalSchedulingModalComponent } from '../shared/clean-scheduling-calendar.component';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';
import { PatientQrDialogComponent } from '../shared/patient-qr-dialog.component';
import { PatientFormsWorkspaceComponent, WorkspaceSectionId } from './patient-forms-workspace.component';

@Component({
  selector: 'app-clinical-patient-detail',
  standalone: true,
  imports: [
    FormsModule,
    IconComponent,
    ClinicalStatusComponent,
    DialogComponent,
    ClinicalSchedulingModalComponent,
    PatientFormsWorkspaceComponent,
    PatientQrDialogComponent,
    SafeUrlPipe,
  ],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Back to Patient List"
          title="Back to Patient List"
          [class]="btnCls + ' w-11 px-0!'"
          (click)="back.emit()"
        >
          <app-icon name="chevron" />
        </button>
        <div class="flex flex-wrap items-center gap-2">
          @if (showIntradialyticFormBtn()) {
            <button type="button" [class]="primaryCls" (click)="openSpecificFormSection('daily_intradialytic')">
              <app-icon name="heart" className="h-4 w-4" />Intradialytic form
            </button>
          }
          @if (showPostDialyticFormBtn()) {
            <button type="button" [class]="greenCls" (click)="openSpecificFormSection('daily_post')">
              <app-icon name="check" className="h-4 w-4" />Post dialytic form
            </button>
          }
          @if (isOPD() || isNurse() || isDoctor() || isTechnician()) {
            <button type="button" [class]="btnCls" (click)="qrOpen.set(true)">
              <app-icon name="grid" className="h-4 w-4" />Show QR
            </button>
          }
          @if (tab() !== 5) {
            <button type="button" [class]="primaryCls" (click)="tab.set(5)">
              Open Form<app-icon name="arrow" className="h-4 w-4" />
            </button>
          }
        </div>
      </div>

      @if (!isDemographicsValid()) {
        <section class="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <h3 class="text-sm font-semibold text-amber-900">Complete patient demographics</h3>
          <p class="mt-2 text-sm text-amber-900">
            Age and sex are required before intake, clearance, scheduling or treatment. Existing unknown values are not guessed.
          </p>
          @if (isDoctor()) {
            <form class="mt-4 flex flex-wrap items-end gap-3" (submit)="saveDemographics($event)">
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Age *
                <input
                  required
                  name="correctedAge"
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  [ngModel]="correctedAge()"
                  (ngModelChange)="correctedAge.set($event)"
                  [class]="inputCls + ' max-w-32'"
                />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Sex *
                <select
                  required
                  name="correctedSex"
                  [ngModel]="correctedSex()"
                  (ngModelChange)="correctedSex.set($event)"
                  [class]="inputCls"
                >
                  <option value="">Select sex</option>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="O">Other</option>
                </select>
              </label>
              <button type="submit" [class]="primaryCls">Save Demographics</button>
            </form>
          }
        </section>
      }

      <header class="rounded-xl bg-[#6B1D2F] p-4 text-white shadow-sm md:p-5">
        <div class="flex flex-wrap items-center gap-3">
          <h2 class="text-2xl font-semibold outline-none">{{ patient().name }}</h2>
          <span class="rounded-lg bg-white px-3 py-1 font-mono text-sm text-[#6B1D2F]">{{ patient().id }}</span>
          <app-clinical-status [status]="patient().status" />
        </div>
        @if (nextSchedules().length) {
          <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-white/20 pt-3">
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-white/85">
              <app-icon name="calendar" className="h-3.5 w-3.5" />
              Next Schedule{{ nextSchedules().length > 1 ? 's' : '' }}
            </span>
            @for (ns of nextSchedules(); track ns.isoDate + '-' + (ns.machineId || 'none') + '-' + ns.source) {
              <span class="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-white">
                <span class="font-semibold">{{ ns.dateLabel }}</span>
                <span>· {{ ns.shiftLabel }}</span>
                @if (ns.machineId) {
                  <span class="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#6B1D2F]">
                    HD-{{ pad2(ns.machineId) }}{{ ns.bay ? ' · ' + ns.bay : '' }}
                  </span>
                }
                <span class="text-[11px] text-white/80">({{ ns.source }})</span>
              </span>
            }
          </div>
        }
      </header>

      @if (criticalAlertText() || patient().complication) {
        <section
          aria-label="Highlighted critical alert and complications"
          class="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-red-700 bg-red-100 px-3 py-2.5 text-red-950 shadow-sm"
        >
          <div class="flex min-w-0 flex-1 items-start gap-2">
            <app-icon name="shield" className="mt-0.5 h-4 w-4" />
            <div class="min-w-0">
              <h3 class="text-xs font-bold uppercase tracking-wide">Critical alert</h3>
              @if (criticalAlertText()) {
                <p class="mt-0.5 whitespace-pre-wrap break-words text-sm leading-5">
                  {{ criticalAlertText() }}
                </p>
              }
              @if (patient().complication) {
                <p class="mt-0.5 whitespace-pre-wrap break-words text-xs leading-5">
                  <strong>Complications:</strong> {{ patient().complication }}
                </p>
              }
            </div>
          </div>
          <button type="button" [class]="btnCls + ' min-h-9 px-3 text-xs'" (click)="tab.set(4)">{{ isDoctor() ? 'Edit' : 'View' }}</button>
        </section>
      }

      @if ((isDoctor() || role() === 'Admin') && pendingEditRequests().length) {
        <section class="rounded-xl border-2 border-amber-500 bg-amber-50 p-4">
          <h3 class="font-semibold text-amber-950">Form edit requests</h3>
          <div class="mt-3 space-y-3">
            @for (request of pendingEditRequests(); track request.kind) {
              <article class="rounded-xl border border-amber-300 bg-white p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p class="font-semibold">{{ request.label }}</p>
                    <p class="mt-1 text-sm text-slate-700">{{ request.data.reason }}</p>
                    <p class="mt-2 text-xs text-slate-600">
                      Requested by {{ request.data.requestedBy }} · {{ formatDate(request.data.requestedAt) }}
                    </p>
                  </div>
                  <div class="flex gap-2">
                    <button type="button" [class]="btnCls" (click)="reviewEditRequest(request.kind, false)">Reject</button>
                    <button type="button" [class]="greenCls" (click)="reviewEditRequest(request.kind, true)">Approve</button>
                  </div>
                </div>
              </article>
            }
          </div>
        </section>
      }

      @if (message()) {
        <p role="status" class="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{{ message() }}</p>
      }

      <div role="tablist" aria-label="Patient clinical sections" class="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)]">
        @for (label of tabs; track label; let i = $index) {
          @if (!(patient().pathway === 'Emergency' && i === 2)) {
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="tab() === i"
              (click)="tab.set(i)"
              [class]="
                'min-h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer ' +
                (tab() === i
                  ? 'bg-white text-[#6B1D2F] shadow-[0_1px_3px_rgba(15,23,42,0.10),0_0_0_1px_rgba(107,29,47,0.08)]'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900')
              "
            >
              {{ label }}
            </button>
          }
        }
      </div>

      <!-- Tab 0: Overview & Actions -->
      @if (tab() === 0) {
        <section [class]="cardCls">
          <h3 class="mb-4 text-lg font-semibold">Patient Profile Summary</h3>
          <dl class="grid gap-4 md:grid-cols-3">
            @for (item of profileSummaryEntries(); track item.label) {
              <div>
                <dt class="text-sm text-slate-600">{{ item.label }}</dt>
                <dd class="mt-1 whitespace-pre-wrap text-sm font-medium leading-6">{{ item.value }}</dd>
              </div>
            }
          </dl>
          <div class="mt-5 border-t border-slate-200 pt-4">
            <h4 class="text-sm font-semibold text-slate-800">Viral status</h4>
            <dl class="mt-3 grid gap-2 sm:grid-cols-3">
              @for (viral of viralStatuses(); track viral.label) {
                <div class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <dt class="text-sm font-medium text-slate-700">{{ viral.label }}</dt>
                  <dd [class]="viralStatusCls(viral.value)">{{ viral.value }}</dd>
                </div>
              }
            </dl>
          </div>
        </section>

        @if (isDoctor()) {
          <form [class]="cardCls + ' space-y-3'" (submit)="saveDiagnosis($event)">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Diagnosis *
              <input
                required
                name="diagnosis"
                [ngModel]="diagnosis()"
                (ngModelChange)="diagnosis.set($event)"
                [class]="inputCls + ' max-w-xl'"
              />
            </label>
            <button type="submit" [class]="primaryCls">Save Diagnosis</button>
          </form>
        }

        @if (isDoctor() || role() === 'OPD') {
          <section [class]="cardCls + ' border-[#e6cdd5] bg-[#fbf5f7]'">
            <h3 class="mb-3 text-lg font-semibold">Next Clinical Action</h3>
            @if (isDoctor()) {
              @if (patient().status === 'New Consultation') {
                <p class="text-sm text-slate-700">New Consultation Intake. Prescribe the required reports in the Reports &amp; Documents tab.</p>
                <button type="button" [class]="primaryCls + ' mt-4'" (click)="tab.set(2)">
                  <app-icon name="plus" />Prescribe Reports
                </button>
              } @else if (patient().status === 'Reports Uploaded') {
                <p class="text-sm text-slate-700">All reports uploaded. Click below to verify and clear:</p>
                <button type="button" [class]="primaryCls + ' mt-4'" (click)="tab.set(3)">Review &amp; Assign Pool</button>
              } @else {
                <p class="text-sm text-slate-700">
                  {{
                    patient().status === 'Awaiting Reports'
                      ? 'Prescribed investigations are awaiting submission.'
                      : poolText(patient().schedule || '') || 'Clinical clearance complete. Awaiting OPD slot reservation.'
                  }}
                </p>
                <button type="button" [class]="btnCls + ' mt-4'" (click)="tab.set(patient().status === 'Awaiting Reports' ? 2 : 3)">
                  View {{ patient().status === 'Awaiting Reports' ? 'Reports & Documents' : 'Clearance & Schedule' }}
                </button>
              }
            } @else {
              @if (patient().status === 'Pending Schedule') {
                <app-clinical-status [status]="patient().pool" />
                <p class="mt-3 text-sm leading-6 text-slate-700">{{ poolText(patient().note) }}</p>
                <button type="button" [class]="primaryCls + ' mt-4'" (click)="scheduling.set(true)">
                  <app-icon name="calendar" />Schedule Dialysis Slot
                </button>
              } @else if (patient().schedule) {
                <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                  <p class="font-semibold">{{ patient().status === 'Completed' ? 'Completed' : 'Scheduled' }}</p>
                  <p>{{ poolText(patient().schedule || '') }}</p>
                  @if (patient().sessionId) {
                    <p class="mt-2 font-mono text-xs">Session ID · {{ patient().sessionId }}</p>
                  }
                </div>
              } @else {
                <p class="text-sm text-slate-700">
                  Doctor has prescribed {{ prescribed().length }} investigations. Upload each document in Reports &amp; Documents.
                </p>
                <button type="button" [class]="primaryCls + ' mt-4'" (click)="tab.set(2)">Open Reports &amp; Documents</button>
              }
            }
          </section>
        }

        <!-- Patient Timeline -->
        <section [class]="panelCls + ' overflow-hidden p-4 md:p-5'">
          <div class="mb-6 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-lg font-semibold">Patient Timeline</h3>
            <span class="text-sm text-slate-600">Consultation to treatment completion</span>
          </div>
          <div role="region" aria-label="Patient timeline" tabindex="0" class="overflow-x-auto rounded-lg pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]">
            <ol class="grid min-w-[960px] grid-cols-6 py-1">
              @for (st of timelineStages(); track st.label; let idx = $index) {
                <li [attr.aria-current]="st.current ? 'step' : null" class="relative min-w-0 px-3 text-center">
                  @if (idx < timelineStages().length - 1) {
                    <span aria-hidden="true" [class]="'absolute left-1/2 top-5 h-0.5 w-full ' + (st.done && timelineStages()[idx + 1].done ? 'bg-emerald-600' : 'bg-slate-200')"></span>
                  }
                  <span
                    [class]="
                      'relative z-10 mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 ring-4 ring-white ' +
                      (st.done ? 'border-emerald-700 bg-emerald-700 text-white' : st.current ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white' : 'border-slate-300 bg-white text-slate-600')
                    "
                  >
                    @if (st.done) {
                      <app-icon name="check" className="h-5 w-5" />
                    } @else if (st.current) {
                      <app-icon name="clock" className="h-5 w-5" />
                    } @else {
                      <span class="text-sm font-semibold">{{ idx + 1 }}</span>
                    }
                  </span>
                  <h4 [class]="'mt-4 text-sm font-semibold ' + (st.current ? 'text-[#6B1D2F]' : 'text-slate-800')">{{ st.label }}</h4>
                  <p [class]="'mt-1 text-xs font-medium ' + (st.done ? 'text-emerald-800' : st.current ? 'text-[#6B1D2F]' : 'text-slate-600')">
                    {{ st.done ? 'Complete' : st.current ? (patient().status === 'In Session' && idx === 5 ? 'In progress' : 'Next step') : 'Upcoming' }}
                  </p>
                  <p class="mt-3 break-words text-sm leading-5 text-slate-600">{{ st.detail }}</p>
                </li>
              }
            </ol>
          </div>
          <p class="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">Based on this patient’s local record. Recorded times use this device.</p>
        </section>
      }

      <!-- Tab 1: Vitals & Vascular Access -->
      @if (tab() === 1) {
        <section>
          <h3 class="mb-3 text-lg font-semibold">Vitals &amp; Vascular Access</h3>
          <p class="mb-3 text-sm font-medium text-slate-600">
            {{
              patient().vitalsSource === 'Nurse'
                ? 'Vitals entered by Nurse' + (patient().vitalsRecordedAt ? ' · ' + formatDate(patient().vitalsRecordedAt!) : '') + '.'
                : patient().vitalsSource === 'Doctor'
                  ? 'Vitals entered by Doctor' + (patient().vitalsRecordedAt ? ' · ' + formatDate(patient().vitalsRecordedAt!) : '') + '.'
                  : patient().vitalsSource === 'Demo'
                    ? (isNurse() ? 'Illustrative baseline vitals. Enter or update current vitals below.' : 'Illustrative vitals for this scheduled demonstration record.')
                    : patient().vitals
                      ? 'Previously recorded vitals.'
                      : isNurse()
                        ? 'Enter pre-dialysis vitals and save.'
                        : 'Vitals must be entered and saved by the Doctor or Nurse.'
            }}
          </p>
          <div class="grid gap-3 lg:grid-cols-3">
            <div [class]="cardCls">
              <h4 class="mb-3 font-semibold">Hemodynamics</h4>
              <div class="space-y-3">
                @for (item of hemoFields; track item.key) {
                  <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                    {{ item.label }}
                    @if (canEditVitals()) {
                      <input
                        [attr.aria-label]="item.label"
                        [name]="item.key"
                        [class]="inputCls"
                        [placeholder]="item.placeholder"
                        [ngModel]="vitals()[item.key] || ''"
                        (ngModelChange)="updateVital(item.key, $event)"
                      />
                    } @else {
                      <p class="py-2 text-sm font-medium">{{ patient().vitals?.[item.key] || 'Pending' }}</p>
                    }
                  </label>
                }
              </div>
            </div>

            <div [class]="cardCls">
              <h4 class="mb-3 font-semibold">Weights &amp; IDWG</h4>
              <div class="space-y-3">
                @for (item of weightFields; track item.key) {
                  <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                    {{ item.label }}
                    @if (canEditVitals()) {
                      <input
                        [attr.aria-label]="item.label"
                        [name]="item.key"
                        type="number"
                        min="1"
                        step="0.1"
                        [class]="inputCls"
                        [ngModel]="vitals()[item.key]"
                        (ngModelChange)="updateVital(item.key, $event)"
                      />
                    } @else {
                      <p class="py-2 text-sm font-medium">{{ patient().vitals?.[item.key] || 'Pending' }}</p>
                    }
                  </label>
                }
                @if (vitals().dry && vitals().arrival) {
                  <span class="inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900">
                    {{ idwg() >= 0 ? '+' : '' }}{{ idwg().toFixed(1) }} kg IDWG
                  </span>
                }
              </div>
            </div>

            <div [class]="cardCls">
              <h4 class="mb-3 font-semibold">Vascular Access</h4>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Access Type
                <select
                  [disabled]="!canEditAccess()"
                  [class]="inputCls"
                  [ngModel]="access()"
                  (ngModelChange)="access.set($event)"
                >
                  @for (opt of accessTypes; track opt) {
                    <option [value]="opt">{{ opt }}</option>
                  }
                </select>
              </label>
              <label class="mt-3 grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Access Location
                <textarea
                  rows="2"
                  maxlength="300"
                  [disabled]="!canEditAccess()"
                  [class]="inputCls + ' min-h-20 py-2.5'"
                  [ngModel]="accessLocation()"
                  (ngModelChange)="accessLocation.set($event)"
                  placeholder="Enter access location details (e.g. Left forearm radiocephalic AVF)..."
                ></textarea>
              </label>
              <div class="mt-4 flex flex-wrap gap-2">
                @if (canEditAccess()) {
                  <button
                    type="button"
                    [class]="btnCls"
                    (click)="save({ access: access(), accessLocation: accessLocation().trim() }, 'Vascular access updated.')"
                  >
                    Update Access
                  </button>
                }
                @if (canEditVitals()) {
                  <button
                    type="button"
                    [class]="primaryCls"
                    [disabled]="!canSaveVitals()"
                    (click)="saveClinicalVitals()"
                  >
                    Save Vitals
                  </button>
                }
              </div>
            </div>
          </div>
        </section>
      }

      <!-- Tab 2: Prescribe Reports & Documents -->
      @if (tab() === 2 && patient().pathway !== 'Emergency') {
        <section [class]="cardCls">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-lg font-semibold">Reports &amp; Documents</h3>
              <p class="mt-1 text-sm text-slate-600">
                {{
                  prescribed().length
                    ? submittedCount() + ' of ' + prescribed().length + ' reports submitted'
                    : 'Select and submit the reports required for this patient.'
                }}
              </p>
            </div>
            @if (canPrescribe()) {
              <button type="button" [class]="btnCls" (click)="selectAllMandatory()">Select All * (4)</button>
            }
            @if (isDoctor() && uploadedTests().length > 0) {
              <button type="button" [class]="btnCls" (click)="galleryIndex.set(0); imageError.set(false); viewAllReports.set(true)">
                View All
              </button>
            }
          </div>

          @if (canPrescribe()) {
            <div class="overflow-x-auto rounded-lg border border-slate-200">
              <table class="w-full min-w-[560px] text-center text-sm">
                <thead class="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th class="px-2 py-3 text-center font-medium">SELECT</th>
                    <th class="px-2 py-3 text-center font-medium">REPORT</th>
                  </tr>
                </thead>
                <tbody>
                  @for (test of investigationTests; track test) {
                    <tr class="border-t border-slate-100">
                      <td class="px-4 py-3">
                        <input
                          [attr.aria-label]="'Prescribe ' + test"
                          type="checkbox"
                          [checked]="tests().includes(test)"
                          (change)="toggleTest(test, $any($event.target).checked)"
                          class="h-4 w-4 accent-[#6B1D2F]"
                        />
                      </td>
                      <td class="px-2 py-3 text-center font-medium">{{ test }}</td>
                    </tr>
                  }
                  @for (test of customReports(); track test) {
                    <tr class="border-t border-slate-100">
                      <td class="px-4 py-3">
                        <input
                          [attr.aria-label]="'Prescribe ' + test"
                          type="checkbox"
                          [checked]="tests().includes(test)"
                          (change)="toggleTest(test, $any($event.target).checked)"
                          class="h-4 w-4 accent-[#6B1D2F]"
                        />
                      </td>
                      <td class="px-2 py-3 text-center font-medium">
                        <span>{{ test }}</span>
                        <button
                          type="button"
                          [attr.aria-label]="'Remove ' + test"
                          class="ml-4 min-h-11 text-sm font-medium text-red-800 underline cursor-pointer"
                          (click)="removeCustomReport(test)"
                        >
                          Remove custom report
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div class="mt-4 space-y-2 border-t border-slate-200 pt-4">
              <div class="flex flex-col items-stretch gap-2 md:flex-row md:items-end">
                <div class="min-w-0 flex-1">
                  <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                    Add a required report
                    <input
                      aria-label="New required report name"
                      maxlength="120"
                      [ngModel]="newReport()"
                      (ngModelChange)="newReport.set($event); reportError.set('')"
                      (keydown.enter)="$event.preventDefault(); addCustomReport()"
                      placeholder="Enter report name"
                      [class]="inputCls"
                    />
                  </label>
                </div>
                <button type="button" [class]="btnCls" (click)="addCustomReport()">
                  <app-icon name="plus" className="h-4 w-4" />Add
                </button>
              </div>
              @if (reportError()) {
                <p role="alert" class="text-sm text-red-800">{{ reportError() }}</p>
              }
            </div>
          }

          @if (patient().prescriptionNote) {
            <div class="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 class="text-sm font-semibold">Prescription note</h4>
              <p class="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{{ patient().prescriptionNote }}</p>
            </div>
          }

          @if (canPrescribe()) {
            <button type="button" [class]="primaryCls + ' mt-4'" [disabled]="!tests().length" (click)="requestingReports.set(true)">
              Submit
            </button>
          }

          @if (!canPrescribe() && !prescribed().length) {
            <p class="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Reports have not yet been prescribed.</p>
          }

          @if (prescribed().length > 0) {
            <div class="mt-4 overflow-x-auto rounded-lg border border-slate-200">
              <table class="w-full min-w-[760px] text-center text-sm">
                <thead class="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    @for (h of ['REPORT', 'ORDER ID', 'STATUS', 'DOCUMENT']; track h) {
                      <th class="px-2 py-3 text-center font-medium">{{ h }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (test of prescribed(); track test) {
                    <tr class="border-t border-slate-100">
                      <td class="px-2 py-3 font-medium">{{ test }}</td>
                      <td class="px-2 py-3">
                        @if (patient().uploads[test]?.orderId) {
                          <span>{{ patient().uploads[test].orderId }}</span>
                        } @else if (role() === 'OPD' || isNurse()) {
                          <input
                            [attr.aria-label]="test + ' Order ID'"
                            inputmode="numeric"
                            maxlength="2"
                            pattern="[0-9]{1,2}"
                            [ngModel]="orderIds()[test] || ''"
                            (ngModelChange)="setOrderIdInput(test, $event)"
                            (blur)="blurOrderId(test)"
                            [class]="inputCls + ' max-w-40'"
                          />
                        } @else {
                          <span>Awaiting entry</span>
                        }
                      </td>
                      <td class="px-2 py-3">
                        <span
                          [class]="
                            'rounded-full px-2.5 py-1 text-xs font-semibold ' +
                            (patient().uploads[test]?.data ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900')
                          "
                        >
                          {{ patient().uploads[test]?.data ? 'Uploaded' : 'Awaiting upload' }}
                        </span>
                      </td>
                      <td class="px-2 py-3">
                        @if (patient().uploads[test]?.data) {
                          <button type="button" [class]="btnCls" (click)="imageError.set(false); preview.set(test)">
                            <app-icon name="eye" />View
                          </button>
                        } @else if (canUpload()) {
                          <label [class]="btnCls + ' cursor-pointer'">
                            <app-icon name="upload" />Upload
                            <input
                              [attr.aria-label]="'Upload ' + test"
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              class="sr-only"
                              (change)="onUploadFile(test, $event)"
                            />
                          </label>
                        } @else {
                          <span class="text-slate-600">Not submitted</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (canUpload() && prescribed().length > 0) {
            <button
              type="button"
              [class]="primaryCls + ' mt-4'"
              [disabled]="!canSubmitUploads()"
              (click)="submitUploadedReports()"
            >
              Submit Uploaded Reports
            </button>
            <p class="mt-3 text-sm text-slate-600">PDF or image, up to 2 MB per file. Files stay in this browser; browser storage limits apply.</p>
          }
        </section>

        <section [class]="cardCls" aria-labelledby="prescribed-medications-heading">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="prescribed-medications-heading" class="text-lg font-semibold">Prescribed Medications</h3>
              <p class="mt-1 text-sm text-slate-600">
                {{ selectedMedicationsCount() }} of {{ medications().length }} medications prescribed
              </p>
            </div>
            @if (!isDoctor()) {
              <span class="rounded-full border border-[#e5dfe2] bg-[#faf6f7] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
                Read-only
              </span>
            }
          </div>

          <div class="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            @for (med of medications(); track med.name) {
              <label
                [class]="
                  'flex min-h-11 items-center gap-3 px-4 py-2.5 text-sm transition-colors ' +
                  (isDoctor() ? 'cursor-pointer hover:bg-[#faf6f7]' : 'cursor-default bg-slate-50/40')
                "
              >
                <input
                  type="checkbox"
                  [attr.aria-label]="med.name"
                  [checked]="med.checked"
                  [disabled]="!isDoctor()"
                  (change)="toggleMedication(med.name, $any($event.target).checked)"
                  class="h-4 w-4 shrink-0 accent-[#6B1D2F] disabled:cursor-not-allowed disabled:opacity-70"
                />
                <span [class]="'min-w-0 flex-1 break-words font-medium ' + (med.checked ? 'text-[#6B1D2F]' : 'text-slate-800')">
                  {{ med.name }}
                </span>
              </label>
            }
          </div>

          @if (isDoctor()) {
            <div class="mt-4 space-y-2 border-t border-slate-200 pt-4">
              @if (!addingMedication()) {
                <button type="button" [class]="btnCls" (click)="openAddMedication()">
                  <app-icon name="plus" className="h-4 w-4" />Add Medication
                </button>
              } @else {
                <div class="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                  <div class="min-w-0 flex-1">
                    <input
                      #newMedicationInput
                      type="text"
                      aria-label="Custom medication name"
                      maxlength="120"
                      [ngModel]="newMedication()"
                      (ngModelChange)="newMedication.set($event); medicationError.set('')"
                      (keydown.enter)="$event.preventDefault(); addCustomMedication()"
                      (keydown.escape)="closeAddMedication()"
                      placeholder="Type custom medication name and press Enter"
                      [class]="inputCls"
                    />
                  </div>
                  <button type="button" [class]="btnCls" (click)="closeAddMedication()">Done</button>
                </div>
                @if (medicationError()) {
                  <p role="alert" class="text-sm text-red-800">{{ medicationError() }}</p>
                }
              }
            </div>
          }
        </section>
      }

      <!-- Tab 3: Clearance & Schedule -->
      @if (tab() === 3) {
        <section [class]="cardCls">
          <h3 class="mb-4 text-lg font-semibold">Machine Pool Assignment &amp; Doctor Clearance</h3>
          <div class="mb-4 rounded-xl border border-slate-300 bg-slate-50 p-4">
            <h4 class="text-sm font-semibold text-slate-900">Important viral status</h4>
            <dl class="mt-3 space-y-2">
              @for (viral of viralStatuses(); track viral.label) {
                <div class="flex items-center justify-between gap-4 border-b border-slate-200 pb-2 last:border-0 last:pb-0">
                  <dt class="text-sm font-medium text-slate-700">{{ viral.label }}</dt>
                  <dd [class]="viralStatusCls(viral.value)">{{ viral.value }}</dd>
                </div>
              }
            </dl>
          </div>
          @if (canClear()) {
            <form class="space-y-4" (submit)="submitClearance($event)">
              <div class="grid gap-4 lg:grid-cols-3">
                @for (test of screeningKeys; track test) {
                  <fieldset class="rounded-lg border border-slate-200 p-3">
                    <legend class="px-1 text-sm font-semibold">{{ test }}</legend>
                    @for (val of ['Negative', 'Positive']; track val) {
                      <label class="flex min-h-11 items-center gap-2 text-sm cursor-pointer">
                        <input
                          required
                          type="radio"
                          [name]="'scr-' + test"
                          [checked]="screening()[test] === val"
                          (change)="setScreeningVal(test, val)"
                          class="accent-[#6B1D2F]"
                        />
                        {{ inpatient() ? (val === 'Positive' ? 'Yes (Positive)' : 'No (Negative)') : val }}
                      </label>
                    }
                  </fieldset>
                }
              </div>

              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Assigned Pool (determined by screening)
                <select aria-label="Screening-assigned machine pool" [class]="inputCls" [ngModel]="computedPool()" name="pool" disabled>
                  <option value="">
                    {{ screening()['HIV'] === 'Positive' ? 'HIV-positive isolation routing requires clinical guidance' : 'Select all screening results first' }}
                  </option>
                  @for (cp of clinicalPools; track cp; let idx = $index) {
                    <option [value]="cp">
                      {{ poolNameFn(cp) }} · {{ ['Machines 01–14', 'Machines 15–18, 20', 'Machine 19'][idx] }}
                    </option>
                  }
                </select>
              </label>

              @if (screening()['HIV'] === 'Positive') {
                <p role="alert" class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  No HIV-positive machine pool is configured. Obtain clinical isolation guidance before approval; the patient will not be assigned to the negative pool automatically.
                </p>
              }

              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Clinical verification / justification note *
                <textarea
                  required
                  minlength="20"
                  name="clearNote"
                  [ngModel]="note()"
                  (ngModelChange)="note.set($event)"
                  [class]="inputCls + ' min-h-24 py-3'"
                  [placeholder]="
                    patient().status === 'Awaiting Reports'
                      ? 'Explain why clearance is appropriate despite pending uploads, and record the verified results or paper reports reviewed in clinic.'
                      : 'Record the clinical report verification and rationale for clearance.'
                  "
                ></textarea>
              </label>

              <button type="submit" [disabled]="!canApproveClearance()" [class]="greenCls">Approve</button>
              @if (!isVitalsValid()) {
                <p class="text-sm text-amber-900">Save the patient’s vitals before clearance.</p>
              }
            </form>
          } @else {
            <div class="space-y-3">
              @if (patient().pool) {
                <app-clinical-status [status]="patient().pool" />
                <p class="text-sm leading-6 text-slate-700">{{ poolText(patient().note) }}</p>
              } @else {
                <p class="text-sm text-slate-600">Awaiting Doctor verification and pool assignment.</p>
              }
            </div>
          }
        </section>

        <section [class]="cardCls">
          <h3 class="mb-4 text-lg font-semibold">Dialysis Schedule Status</h3>
          <div
            [class]="
              'rounded-lg border p-4 ' +
              (patient().schedule ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900')
            "
          >
            <p class="font-semibold">
              Status: {{ patient().status === 'Completed' ? 'Completed' : patient().schedule ? 'Scheduled' : 'Not yet scheduled' }}
            </p>
            <p class="mt-2 text-sm leading-6">
              {{
                poolText(patient().schedule || '') ||
                  (patient().pool
                    ? 'Patient eligibility cleared for ' + poolNameFn(patient().pool) + '. Use Schedule Dialysis Slot to reserve a session.'
                    : 'Awaiting clinical eligibility clearance before slot reservation.')
              }}
            </p>
            @if (patient().sessionId) {
              <p class="mt-2 font-mono text-xs">Session ID · {{ patient().sessionId }}</p>
            }
            @if (role() === 'OPD' && patient().status === 'Pending Schedule') {
              <button type="button" [class]="primaryCls + ' mt-4'" (click)="scheduling.set(true)">
                <app-icon name="calendar" />Schedule Dialysis Slot
              </button>
            }
          </div>
        </section>
      }

      @if (hasNextSection()) {
        <div class="flex justify-end">
          <button type="button" [class]="primaryCls" (click)="openNextSection()">
            Next<app-icon name="arrow" className="h-4 w-4" />
          </button>
        </div>
      }

      <!-- Tab 4: Critical alert and complications -->
      @if (tab() === 4) {
        <section [class]="panelCls + ' space-y-4 p-4 md:p-5'" aria-label="Critical alert and complications">
          <h3 class="flex items-center gap-2 text-lg font-semibold">
            <app-icon name="shield" className="h-5 w-5 text-red-800" />Critical alert and complications
          </h3>
          @if (isDoctor()) {
            <form class="space-y-4" (submit)="saveCriticalAlert($event)">
              <fieldset>
                <legend class="sr-only">Does a critical alert apply?</legend>
                <div class="flex flex-wrap gap-3">
                  @for (opt of [{ v: true, l: 'Applicable' }, { v: false, l: 'Not Applicable' }]; track opt.l) {
                    <label
                      [class]="
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 text-sm ' +
                        (alertApplicable() === opt.v ? 'border-[#6B1D2F] bg-[#fbf5f7]' : 'border-slate-200')
                      "
                    >
                      <input
                        type="radio"
                        name="critical-alert-radio"
                        [checked]="alertApplicable() === opt.v"
                        (change)="alertApplicable.set(opt.v)"
                        class="h-4 w-4 accent-[#6B1D2F]"
                      />
                      {{ opt.l }}
                    </label>
                  }
                </div>
              </fieldset>

              @if (alertApplicable()) {
                <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                  Critical alert notes *
                  <textarea
                    required
                    maxlength="3000"
                    name="alertNotes"
                    [ngModel]="alertNotes()"
                    (ngModelChange)="alertNotes.set($event)"
                    [class]="inputCls + ' min-h-28 py-3'"
                    placeholder="Enter the critical alerts that the care team must know."
                  ></textarea>
                </label>
              } @else {
                <p class="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">No critical alerts.</p>
              }

              <fieldset>
                <legend class="mb-2 text-sm font-semibold">Complications?</legend>
                <div class="flex gap-3">
                  @for (val of [true, false]; track val) {
                    <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 text-sm">
                      <input
                        type="radio"
                        name="complications-radio"
                        [checked]="hasComplications() === val"
                        (change)="hasComplications.set(val)"
                        class="accent-[#6B1D2F]"
                      />
                      {{ val ? 'Yes' : 'No' }}
                    </label>
                  }
                </div>
              </fieldset>

              @if (hasComplications()) {
                <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                  Complications *
                  <textarea
                    required
                    maxlength="3000"
                    name="compText"
                    [ngModel]="complicationText()"
                    (ngModelChange)="complicationText.set($event)"
                    [class]="inputCls + ' min-h-28 py-3'"
                    placeholder="Enter patient complications."
                  ></textarea>
                </label>
              } @else {
                <p class="text-sm text-slate-600">No complications.</p>
              }

              <button type="submit" [disabled]="alertApplicable() && !alertNotes().trim()" [class]="primaryCls">
                Update Alert &amp; Complications
              </button>
            </form>
          } @else {
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <h4 class="mb-2 text-sm font-semibold">Critical alert</h4>
                @if (criticalAlertText()) {
                  <p class="whitespace-pre-wrap rounded-lg border-2 border-red-700 bg-red-100 p-4 text-sm font-semibold leading-6 text-red-950 shadow-sm">
                    {{ criticalAlertText() }}
                  </p>
                } @else {
                  <p class="text-sm text-slate-600">No critical alerts.</p>
                }
              </div>
              <div>
                <h4 class="mb-2 text-sm font-semibold">Complications</h4>
                <p class="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                  {{ patient().complication || 'No complications recorded.' }}
                </p>
              </div>
            </div>
          }
          @if (patient().criticalAlertUpdatedAt) {
            <p class="text-xs text-slate-600">Updated {{ formatDate(patient().criticalAlertUpdatedAt!) }}</p>
          }
        </section>
      }

      <!-- Tab 5: Unified All-Forms Workspace (Visible to all roles; editable by role & Doctor override) -->
      @if (tab() === 5) {
        <app-patient-forms-workspace
          [patient]="patient()"
          [role]="role()"
          [machines]="machines()"
          [bookings]="bookings()"
          [requestedJump]="requestedFormJump()"
        />
      }

      <!-- Scheduling Dialog -->
      @if (scheduling()) {
        <app-clinical-scheduling-modal
          [patient]="patient()"
          [machines]="machines()"
          [bookings]="bookings()"
          (close)="scheduling.set(false)"
          (reserve)="onReserveSlot($event)"
        />
      }

      <!-- Request Report Confirmation Dialog -->
      @if (requestingReports() && canPrescribe()) {
        <app-dialog title="Request Report" (close)="requestingReports.set(false)">
          <form class="space-y-4" (submit)="confirmPrescription($event)">
            <div class="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p class="text-sm font-semibold">{{ patient().name }}</p>
              <p class="mt-1 font-mono text-sm text-slate-600">{{ patient().id }}</p>
              <ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
                @for (t of tests(); track t) {
                  <li>{{ t }}</li>
                }
              </ul>
            </div>
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Prescription note (optional)
              <textarea
                aria-label="Optional prescription note"
                maxlength="2000"
                name="prescNote"
                [ngModel]="prescriptionNote()"
                (ngModelChange)="prescriptionNote.set($event)"
                [class]="inputCls + ' min-h-28 py-3'"
                placeholder="Add any instructions for the requested reports"
              ></textarea>
            </label>
            <div class="flex flex-wrap justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="requestingReports.set(false)">Cancel</button>
              <button type="submit" [class]="primaryCls">Submit</button>
            </div>
          </form>
        </app-dialog>
      }

      <!-- Single Report Preview Dialog -->
      @if (previewReport(); as rep) {
        <app-dialog [title]="preview() + ' · Laboratory report'" [wide]="true" (close)="preview.set(null)">
          <p class="mb-3 text-sm text-slate-600">{{ patient().name }} · {{ patient().id }} · {{ rep.name }}</p>
          @if (rep.mime === 'application/pdf') {
            <object [data]="rep.data | safeUrl" type="application/pdf" class="h-[65vh] w-full">
              <a [href]="rep.data | safeUrl" [attr.download]="rep.name" [class]="btnCls">Download PDF to view</a>
            </object>
          } @else if (imageError()) {
            <div class="rounded-lg bg-slate-50 p-8 text-center">
              <app-icon name="log" className="mx-auto h-10 w-10 text-slate-600" />
              <p class="mt-3 text-sm">Image preview unavailable.</p>
            </div>
          } @else {
            <img [src]="rep.data | safeUrl" [alt]="preview() + ' report'" (error)="imageError.set(true)" class="max-h-[65vh] w-full object-contain" />
          }
          <a [href]="rep.data | safeUrl" [attr.download]="rep.name" [class]="btnCls + ' mt-4'">Download Report</a>
        </app-dialog>
      }

      <!-- View All Reports Gallery Dialog -->
      @if (viewAllReports() && galleryReport(); as gRep) {
        <app-dialog title="All Patient Reports" [wide]="true" (close)="viewAllReports.set(false)">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-semibold">{{ uploadedTests()[galleryIndex()] }}</p>
              <p class="mt-1 text-sm text-slate-600">
                {{ galleryIndex() + 1 }} of {{ uploadedTests().length }} · Order ID {{ gRep.orderId || 'Not recorded' }}
              </p>
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                [class]="btnCls"
                [disabled]="galleryIndex() === 0"
                (click)="galleryIndex.set(galleryIndex() - 1); imageError.set(false)"
              >
                <app-icon name="chevron" />Previous
              </button>
              <button
                type="button"
                [class]="btnCls"
                [disabled]="galleryIndex() === uploadedTests().length - 1"
                (click)="galleryIndex.set(galleryIndex() + 1); imageError.set(false)"
              >
                Next<app-icon name="arrow" />
              </button>
            </div>
          </div>
          @if (gRep.mime === 'application/pdf') {
            <object [data]="gRep.data | safeUrl" type="application/pdf" class="h-[65vh] w-full">
              <a [href]="gRep.data | safeUrl" [attr.download]="gRep.name" [class]="btnCls">Download PDF to view</a>
            </object>
          } @else if (imageError()) {
            <div class="rounded-lg bg-slate-50 p-8 text-center">
              <p class="text-sm">Image preview unavailable.</p>
            </div>
          } @else {
            <img [src]="gRep.data | safeUrl" [alt]="uploadedTests()[galleryIndex()] + ' report'" (error)="imageError.set(true)" class="max-h-[65vh] w-full object-contain" />
          }
        </app-dialog>
      }

      @if (qrOpen()) {
        <app-patient-qr-dialog
          [patientId]="patient().uhid || patient().id"
          [patientName]="patient().name"
          [age]="patient().age"
          [sex]="patient().sex"
          [bloodGroup]="patient().blood"
          [phone]="patient().phone"
          [diagnosis]="patient().diagnosis"
          [access]="patient().access"
          (close)="qrOpen.set(false)"
        />
      }
    </div>
  `,
})
export class ClinicalPatientDetailComponent implements OnInit {
  readonly patient = input.required<ClinicalRecord>();
  readonly role = input.required<'OPD' | 'Nurse' | 'Doctor' | 'Technician' | 'Admin' | 'Quality'>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();

  readonly updateRecord = output<ClinicalRecord>();
  readonly reserve = output<{ record: ClinicalRecord; booking: BookingType }>();
  readonly back = output<void>();

  readonly initialTab = input<number>(0);

  readonly tab = signal(0);
  readonly qrOpen = signal(false);
  readonly requestedFormJump = signal<{ section: WorkspaceSectionId; nonce: number } | null>(null);
  private jumpCounter = 0;

  showIntradialyticFormBtn = () => isIntradialyticSectionOpen(this.patient());
  showPostDialyticFormBtn = () => isPostDialyticSectionOpen(this.patient());

  openSpecificFormSection(section: WorkspaceSectionId): void {
    this.tab.set(5);
    this.requestedFormJump.set({ section, nonce: ++this.jumpCounter });
  }
  readonly scheduling = signal(false);
  readonly correctedAge = signal('');
  readonly correctedSex = signal('');
  readonly diagnosis = signal('');
  readonly tests = signal<string[]>([]);
  readonly customReports = signal<string[]>([]);
  readonly newReport = signal('');
  readonly reportError = signal('');
  readonly addingMedication = signal(false);
  readonly newMedication = signal('');
  readonly medicationError = signal('');
  readonly newMedicationInput = viewChild<ElementRef<HTMLInputElement>>('newMedicationInput');
  readonly requestingReports = signal(false);
  readonly prescriptionNote = signal('');
  readonly orderIds = signal<Record<string, string>>({});
  readonly access = signal('AV Fistula');
  readonly accessLocation = signal('');
  readonly vitals = signal<{ bp: string; pulse: string; spo2: string; dry: string; arrival: string; temperature?: string; rr?: string }>({
    bp: '',
    pulse: '',
    spo2: '',
    dry: '',
    arrival: '',
    temperature: '',
    rr: '',
  });
  readonly screening = signal<Record<string, string>>({ 'Anti-HCV': '', HBsAg: '', HIV: '' });
  readonly note = signal('');
  readonly message = signal('');
  readonly preview = signal<string | null>(null);
  readonly viewAllReports = signal(false);
  readonly galleryIndex = signal(0);
  readonly imageError = signal(false);

  readonly alertApplicable = signal(false);
  readonly alertNotes = signal('');
  readonly complicationText = signal('');
  readonly hasComplications = signal(false);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly cardCls = `${PANEL_CLS} p-4 md:p-5`;
  readonly poolNameFn = machinePoolName;
  readonly poolText = machinePoolText;

  readonly tabs = [
    'Overview & Actions',
    'Vitals & Access',
    'Reports & Documents',
    'Clearance & Schedule',
    'Alerts & Complications',
    'Form',
  ];
  readonly investigationTests = INVESTIGATION_TESTS;
  readonly clinicalPools = CLINICAL_POOLS;
  readonly accessTypes = ['Not recorded', 'AV Fistula', 'AV Graft', 'Permcath', 'Temporary CVC'];
  readonly screeningKeys = ['Anti-HCV', 'HBsAg', 'HIV'];
  readonly hemoFields: { label: string; key: 'bp' | 'pulse' | 'spo2' | 'temperature' | 'rr'; placeholder: string }[] = [
    { label: 'Blood Pressure (mmHg)', key: 'bp', placeholder: 'e.g. 128/82' },
    { label: 'Pulse (bpm)', key: 'pulse', placeholder: 'e.g. 76' },
    { label: 'SpO₂ (%)', key: 'spo2', placeholder: 'e.g. 98' },
    { label: 'Temperature (°C / °F)', key: 'temperature', placeholder: 'e.g. 36.8°C' },
    { label: 'Respiratory Rate (/min)', key: 'rr', placeholder: 'e.g. 18' },
  ];
  readonly weightFields: { label: string; key: 'dry' | 'arrival' }[] = [
    { label: 'Dry Weight (kg)', key: 'dry' },
    { label: 'Arrival Weight (kg)', key: 'arrival' },
  ];

  isOPD = () => this.role() === 'OPD';
  isDoctor = () => this.role() === 'Doctor';
  isNurse = () => this.role() === 'Nurse';
  isTechnician = () => this.role() === 'Technician';
  isReadOnly = () => this.role() === 'Technician' || this.role() === 'Admin' || this.role() === 'Quality';
  inpatient = () => isInpatientRecord(this.patient());
  isDemographicsValid = () => validDemographics(this.patient());
  isVitalsValid = () => validVitals(this.patient().vitals);
  canEditVitals = () => (this.isDoctor() && !this.isVitalsValid()) || this.isNurse();
  canEditAccess = () => this.isDoctor() || this.role() === 'OPD' || this.isNurse();
  canPrescribe = () => this.isDoctor() && this.patient().pathway !== 'Emergency' && this.patient().status === 'New Consultation';
  canUpload = () =>
    (this.role() === 'OPD' || this.isNurse()) &&
    this.patient().pathway !== 'Emergency' &&
    this.patient().status === 'Awaiting Reports';
  canClear = () => this.isDoctor() && this.patient().pathway !== 'Emergency' && ['Awaiting Reports', 'Reports Uploaded'].includes(this.patient().status);

  prescribed = () => prescribedClinical(this.patient());
  readonly medications = computed<PrescribedMedication[]>(() => normalizePrescribedMedications(this.patient().prescribedMedications));
  readonly selectedMedicationsCount = computed(() => this.medications().filter(m => m.checked).length);
  submittedCount = () => submittedClinicalReports(this.patient());
  uploadedTests = () => this.prescribed().filter(t => Boolean(this.patient().uploads[t]?.data));
  previewReport = () => (this.preview() ? this.patient().uploads[this.preview()!] : undefined);
  galleryReport = () => {
    const t = this.uploadedTests()[this.galleryIndex()];
    return t ? this.patient().uploads[t] : undefined;
  };
  criticalAlertText = () => patientCriticalAlert(this.patient());
  readonly nextSchedules = computed(() => patientNextSchedules(this.patient(), this.bookings(), this.machines()));
  pad2 = (n?: number) => (n ? String(n).padStart(2, '0') : '');
  idwg = () => Number(this.vitals().arrival) - Number(this.vitals().dry);
  viralStatuses = computed(() =>
    this.screeningKeys.map(label => ({
      label,
      value: this.patient().screening[label] || 'Pending',
    }))
  );

  pendingEditRequests = computed(() => {
    const p = this.patient();
    const requests: { kind: 'nurse' | 'technician'; label: string; data: FormEditRequest }[] = [];
    if (p.nurseForm?.editRequest?.status === 'pending') {
      requests.push({ kind: 'nurse', label: 'Nursing Clinical Form', data: p.nurseForm.editRequest });
    }
    if (p.technicianForm?.editRequest?.status === 'pending') {
      requests.push({ kind: 'technician', label: 'Technician Clinical Form', data: p.technicianForm.editRequest });
    }
    return requests;
  });

  computedPool = computed(() => {
    const scr = this.screening();
    const complete = Object.values(scr).every(r => r === 'Negative' || r === 'Positive');
    if (!complete || scr['HIV'] === 'Positive') return '';
    if (scr['HBsAg'] === 'Positive') return CLINICAL_POOLS[2];
    if (scr['Anti-HCV'] === 'Positive') return CLINICAL_POOLS[1];
    return CLINICAL_POOLS[0];
  });

  private lastSyncedId = '';

  constructor() {
    effect(() => {
      const id = this.patient().id;
      if (this.lastSyncedId && this.lastSyncedId !== id) {
        this.syncFromPatient();
      }
      this.lastSyncedId = id;
    });
  }

  ngOnInit(): void {
    const startTab = this.initialTab();
    if (startTab >= 0 && startTab < this.tabs.length) {
      this.tab.set(startTab);
    }
    this.syncFromPatient();
  }

  private syncFromPatient(): void {
    const p = this.patient();
    this.correctedAge.set(p.age > 0 ? String(p.age) : '');
    this.correctedSex.set(
      ['M', 'F', 'O'].includes(p.sex) ? p.sex : p.sex === 'Male' ? 'M' : p.sex === 'Female' ? 'F' : p.sex === 'Other' ? 'O' : ''
    );
    this.diagnosis.set(p.diagnosis);
    const pres = prescribedClinical(p).filter(t => t !== 'Other');
    this.tests.set(pres);
    this.customReports.set([
      ...new Set([...(p.customReports || []), ...pres.filter(t => !INVESTIGATION_TESTS.includes(t))]),
    ]);
    this.prescriptionNote.set(p.prescriptionNote || '');
    this.addingMedication.set(false);
    this.newMedication.set('');
    this.medicationError.set('');
    this.orderIds.set(Object.fromEntries(Object.entries(p.uploads).map(([t, r]) => [t, r.orderId || ''])));
    this.access.set(p.access || 'AV Fistula');
    this.accessLocation.set(p.accessLocation || '');
    this.vitals.set(
      p.vitals ? { temperature: '', rr: '', ...p.vitals } : { bp: '', pulse: '', spo2: '', dry: '', arrival: '', temperature: '', rr: '' }
    );
    this.screening.set(
      Object.fromEntries(this.screeningKeys.map(t => [t, ['Negative', 'Positive'].includes(p.screening[t]) ? p.screening[t] : '']))
    );
    this.note.set(p.note || '');
    this.alertApplicable.set(Boolean(patientCriticalAlert(p)));
    this.alertNotes.set(patientCriticalAlert(p));
    this.complicationText.set(p.complication || '');
    this.hasComplications.set(Boolean(p.complication?.trim()));
  }

  profileSummaryEntries(): { label: string; value: string }[] {
    const p = this.patient();
    return [
      { label: 'UHID', value: p.uhid || p.id },
      ...(this.inpatient() ? [{ label: 'IPID', value: p.id }] : []),
      { label: 'Patient name', value: p.name },
      { label: 'Age / Sex', value: `${p.age}/${p.sex}` },
      { label: 'Contact no.', value: p.phone || 'Not recorded' },
      { label: 'Attender name', value: p.attenderName || 'Not recorded' },
      { label: 'Attender contact no.', value: p.attender || 'Not recorded' },
      { label: 'Doctor name', value: p.doctor || 'Not assigned' },
      { label: 'Blood group', value: p.blood },
      { label: 'Access type', value: p.access },
      { label: 'Access location', value: p.accessLocation || 'Not recorded' },
      { label: 'Clearance', value: machinePoolName(p.pool) || 'Awaiting Doctor clearance' },
      { label: 'Diagnosis', value: p.diagnosis || 'Awaiting Doctor diagnosis' },
      { label: 'Complications', value: p.complication || (p.criticalAlertUpdatedAt ? 'No complications' : 'Not assessed') },
    ];
  }

  readonly timelineStages = computed(() => {
    const p = this.patient();
    const isEmergency = p.pathway === 'Emergency';
    const postPrescribe = ['Awaiting Reports', 'Reports Uploaded', 'Pending Schedule', 'Scheduled', 'In Session', 'Completed'].includes(p.status);
    const postSubmit = ['Reports Uploaded', 'Pending Schedule', 'Scheduled', 'In Session', 'Completed'].includes(p.status);
    const postClear = ['Pending Schedule', 'Scheduled', 'In Session', 'Completed'].includes(p.status);
    const postSchedule = ['Scheduled', 'In Session', 'Completed'].includes(p.status);

    const presCount = prescribedClinical(p).length;
    const reqCount = requiredClinicalReports(p).length;
    const subCount = submittedClinicalReports(p);
    const pendingCount = pendingClinical(p);

    const prescribedDone = isEmergency || (p.status !== 'New Consultation' && (Boolean(p.requestedAt) || presCount > 0 || postPrescribe));
    const submittedDone = isEmergency || postSubmit;
    const clearanceDone = isEmergency || postClear || Boolean(p.pool);
    const scheduledDone = postSchedule || (Boolean(p.schedule) && p.status !== 'Pending Schedule');
    const completedDone = p.status === 'Completed';

    const consultationDetail = p.intakeAt
      ? this.formatDate(p.intakeAt)
      : p.requestedAt
        ? 'Consultation completed'
        : p.pathway === 'IP'
          ? 'Inpatient intake registered'
          : 'Patient registered';

    const prescribedDetail = isEmergency
      ? 'Bypassed (Emergency protocol)'
      : !prescribedDone
        ? 'Awaiting Doctor prescription'
        : p.requestedAt
          ? `${presCount} ${presCount === 1 ? 'report' : 'reports'} · ${this.formatDate(p.requestedAt)}`
          : presCount > 0
            ? `${presCount} ${presCount === 1 ? 'report' : 'reports'} prescribed`
            : 'No extra reports required';

    const submittedDetail = isEmergency
      ? 'Bypassed (Emergency protocol)'
      : !prescribedDone
        ? 'Awaiting prescription'
        : submittedDone
          ? reqCount === 0
            ? 'Not required'
            : pendingCount > 0
              ? `Cleared with ${subCount} of ${reqCount} uploaded`
              : p.reportsSubmittedAt
                ? `${subCount} of ${reqCount} uploaded · ${this.formatDate(p.reportsSubmittedAt)}`
                : `${subCount} of ${reqCount} reports uploaded`
          : reqCount > 0 && pendingCount === 0
            ? `${subCount} of ${reqCount} uploaded · Ready to submit`
            : `${subCount} of ${reqCount} reports uploaded`;

    const clearanceDetail = isEmergency
      ? `${machinePoolName(p.pool) || 'Bridge Pool S'} · Emergency bypass`
      : clearanceDone
        ? `${machinePoolName(p.pool) || 'Pool cleared'}${p.clearedAt ? ' · ' + this.formatDate(p.clearedAt) : ''}`
        : p.status === 'Reports Uploaded'
          ? 'Reports ready · Awaiting clearance'
          : 'Awaiting clearance';

    const scheduledDetail = scheduledDone
      ? `${p.sessionId || machinePoolText(p.schedule || '')}${p.scheduledAt ? ' · ' + this.formatDate(p.scheduledAt) : ''}`
      : clearanceDone
        ? 'Pool cleared · Awaiting slot booking'
        : 'Awaiting booking';

    const completedDetail = completedDone
      ? p.completedAt
        ? `Treatment completed · ${this.formatDate(p.completedAt)}`
        : 'Treatment completed'
      : p.status === 'In Session'
        ? 'Dialysis in session'
        : 'Not yet completed';

    const raw = [
      { label: 'Consultation', done: true, detail: consultationDetail },
      { label: 'Reports prescribed', done: prescribedDone, detail: prescribedDetail },
      { label: 'Reports submitted', done: submittedDone, detail: submittedDetail },
      { label: 'Doctor clearance', done: clearanceDone, detail: clearanceDetail },
      { label: 'Scheduled', done: scheduledDone, detail: scheduledDetail },
      { label: 'Completed', done: completedDone, detail: completedDetail },
    ];
    const currentIdx = raw.findIndex(s => !s.done);
    return raw.map((s, idx) => ({ ...s, current: idx === currentIdx }));
  });

  formatDate = (iso: string) => formatDateTimeDDMMYYYY(iso);

  viralStatusCls(value: string): string {
    const base = 'inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ';
    if (value === 'Negative') return base + 'border-emerald-300 bg-emerald-100 text-emerald-900';
    if (value === 'Positive') return base + 'border-red-400 bg-red-100 text-red-900';
    return base + 'border-amber-300 bg-amber-100 text-amber-900';
  }

  openNextSection(): void {
    const hiddenForEmergency = this.patient().pathway === 'Emergency' ? new Set([2]) : new Set<number>();
    for (let next = this.tab() + 1; next < this.tabs.length; next += 1) {
      if (hiddenForEmergency.has(next)) continue;
      this.tab.set(next);
      return;
    }
  }

  hasNextSection(): boolean {
    return this.tab() < this.tabs.length - 1;
  }

  reviewEditRequest(kind: 'nurse' | 'technician', approved: boolean): void {
    const p = this.patient();
    const now = new Date().toISOString();
    const reviewer = this.role() === 'Admin' ? 'Admin' : p.doctor || 'Doctor';
    if (kind === 'nurse' && p.nurseForm?.editRequest) {
      const nurseForm: NurseFormData = {
        ...p.nurseForm,
        status: approved ? 'draft' : 'submitted',
        editRequest: {
          ...p.nurseForm.editRequest,
          status: approved ? 'approved' : 'rejected',
          reviewedBy: reviewer,
          reviewedAt: now,
        },
      };
      this.updateRecord.emit({ ...p, nurseForm });
    }
    if (kind === 'technician' && p.technicianForm?.editRequest) {
      const technicianForm: TechnicianFormData = {
        ...p.technicianForm,
        status: approved ? 'draft' : 'submitted',
        editRequest: {
          ...p.technicianForm.editRequest,
          status: approved ? 'approved' : 'rejected',
          reviewedBy: reviewer,
          reviewedAt: now,
        },
      };
      this.updateRecord.emit({ ...p, technicianForm });
    }
    this.message.set(`Edit request ${approved ? 'approved' : 'rejected'}.`);
  }

  save(changes: Partial<ClinicalRecord>, msg: string): void {
    if (this.isReadOnly()) return;
    this.updateRecord.emit({ ...this.patient(), ...changes });
    this.message.set(msg);
  }

  saveDemographics(event: Event): void {
    event.preventDefault();
    const changes = { age: Number(this.correctedAge()), sex: this.correctedSex() };
    if (validDemographics(changes)) this.save(changes, 'Age and sex saved.');
  }

  saveDiagnosis(event: Event): void {
    event.preventDefault();
    if (this.diagnosis().trim()) this.save({ diagnosis: this.diagnosis().trim() }, 'Diagnosis saved by Doctor.');
  }

  updateVital(key: 'bp' | 'pulse' | 'spo2' | 'dry' | 'arrival' | 'temperature' | 'rr', val: string): void {
    this.vitals.update(v => ({ ...v, [key]: val }));
  }

  canSaveVitals(): boolean {
    const v = this.vitals();
    return (
      /^\d{2,3}\/\d{2,3}$/.test(String(v.bp).trim()) &&
      Number(v.pulse) > 0 &&
      Number(v.spo2) > 0 &&
      Number(v.spo2) <= 100 &&
      Number(v.dry) > 0 &&
      Number(v.arrival) > 0
    );
  }

  saveClinicalVitals(): void {
    if (validVitals(this.vitals())) {
      const source = this.isNurse() ? 'Nurse' : 'Doctor';
      this.save(
        {
          vitals: { ...this.vitals() },
          access: this.access(),
          accessLocation: this.accessLocation().trim(),
          vitalsSource: source,
          vitalsRecordedAt: new Date().toISOString(),
        },
        `${source}-entered vitals saved.`
      );
    }
  }

  saveNurseForm(nurseForm: NurseFormData): void {
    const trimmedLocation = nurseForm.accessLocation?.trim();
    this.save(
      {
        nurseForm,
        ...(trimmedLocation ? { accessLocation: trimmedLocation } : {}),
      },
      nurseForm.status === 'submitted' ? 'Nursing clinical form submitted.' : 'Nursing clinical form saved.'
    );
  }

  saveDoctorForm(doctorForm: DoctorFormData): void {
    this.save(
      { doctorForm },
      doctorForm.status === 'submitted' ? 'Doctor clinical form submitted.' : 'Doctor clinical form saved.'
    );
  }

  saveTechnicianForm(technicianForm: TechnicianFormData): void {
    if (!this.isTechnician()) return;
    this.updateRecord.emit({ ...this.patient(), technicianForm });
    this.message.set(
      technicianForm.status === 'submitted' ? 'Technician clinical form submitted.' : 'Technician clinical form saved.'
    );
  }

  selectAllMandatory(): void {
    this.tests.update(curr => [...new Set([...curr, ...MANDATORY_TESTS])]);
  }

  toggleTest(test: string, checked: boolean): void {
    this.tests.update(curr => (checked ? [...curr, test] : curr.filter(t => t !== test)));
  }

  addCustomReport(): void {
    if (!this.canPrescribe()) return;
    const name = this.newReport().trim().replace(/\s+/g, ' ');
    if (!name) {
      this.reportError.set('Enter a report name.');
      return;
    }
    if ([...INVESTIGATION_TESTS, ...this.customReports()].some(t => t.toLowerCase() === name.toLowerCase())) {
      this.reportError.set('This report is already listed. Select its checkbox instead.');
      return;
    }
    this.customReports.update(c => [...c, name]);
    this.tests.update(c => [...c, name]);
    this.newReport.set('');
    this.reportError.set('');
  }

  removeCustomReport(test: string): void {
    this.customReports.update(c => c.filter(t => t !== test));
    this.tests.update(c => c.filter(t => t !== test));
  }

  toggleMedication(name: string, checked: boolean): void {
    if (!this.isDoctor()) return;
    const next = this.medications().map(m => (m.name === name ? { ...m, checked } : m));
    this.updateRecord.emit({ ...this.patient(), prescribedMedications: next });
  }

  openAddMedication(): void {
    if (!this.isDoctor()) return;
    this.addingMedication.set(true);
    this.medicationError.set('');
    queueMicrotask(() => this.newMedicationInput()?.nativeElement.focus());
  }

  closeAddMedication(): void {
    this.addingMedication.set(false);
    this.newMedication.set('');
    this.medicationError.set('');
  }

  addCustomMedication(): void {
    if (!this.isDoctor()) return;
    const name = this.newMedication().trim().replace(/\s+/g, ' ');
    if (!name) {
      this.medicationError.set('Enter a medication name.');
      return;
    }
    if (this.medications().some(m => m.name.toLowerCase() === name.toLowerCase())) {
      this.medicationError.set('This medication is already in the checklist.');
      return;
    }
    const next: PrescribedMedication[] = [...this.medications(), { name, checked: true, custom: true }];
    this.updateRecord.emit({ ...this.patient(), prescribedMedications: next });
    this.newMedication.set('');
    this.medicationError.set('');
  }

  confirmPrescription(event: Event): void {
    event.preventDefault();
    if (!this.canPrescribe() || !this.tests().length) return;
    const chosen = [...new Set(this.tests())];
    const custom = this.customReports().filter(t => chosen.includes(t));
    const p = this.patient();
    this.save(
      {
        prescribed: chosen,
        customReports: custom,
        prescriptionNote: this.prescriptionNote().trim(),
        requestedAt: new Date().toISOString(),
        status: chosen.some(t => !p.uploads[t]?.data) ? 'Awaiting Reports' : 'Reports Uploaded',
      },
      'Report request submitted to OPD.'
    );
    this.requestingReports.set(false);
  }

  setOrderIdInput(test: string, val: string): void {
    const clean = val.replace(/\D/g, '').slice(0, 2);
    this.orderIds.update(curr => ({ ...curr, [test]: clean }));
  }

  blurOrderId(test: string): void {
    const oid = this.orderIds()[test];
    const p = this.patient();
    if (p.uploads[test]?.data && validOrderId(oid)) {
      this.save({ uploads: { ...p.uploads, [test]: { ...p.uploads[test], orderId: oid } } }, 'Order ID recorded.');
    }
  }

  onUploadFile(test: string, event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file || !this.canUpload()) return;
    const orderId = (this.orderIds()[test] || '').trim();
    if (!orderId || !validOrderId(orderId)) {
      this.message.set(`Enter a one- or two-digit Order ID for ${test} before uploading.`);
      return;
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      this.message.set('Choose a PDF, JPG, PNG, or WebP file up to 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => this.message.set('Unable to read this file. Please try again.');
    reader.onload = () => {
      this.save(
        {
          uploads: {
            ...this.patient().uploads,
            [test]: { name: file.name, mime: file.type, data: String(reader.result), orderId },
          },
        },
        `${test} uploaded.`
      );
    };
    reader.readAsDataURL(file);
  }

  canSubmitUploads(): boolean {
    const p = this.patient();
    const pres = this.prescribed();
    return pendingClinical(p) === 0 && !pres.some(t => !validOrderId(p.uploads[t]?.orderId)) && p.status !== 'Reports Uploaded';
  }

  submitUploadedReports(): void {
    if (this.canUpload() && pendingClinical(this.patient()) === 0) {
      this.save({ status: 'Reports Uploaded', reportsSubmittedAt: new Date().toISOString() }, 'Reports submitted for Doctor verification.');
    }
  }

  setScreeningVal(test: string, val: string): void {
    this.screening.update(curr => ({ ...curr, [test]: val }));
  }

  canApproveClearance(): boolean {
    const p = this.patient();
    const txt = this.note().trim();
    return Boolean(this.computedPool()) && validDemographics(p) && validVitals(p.vitals) && txt.length >= 20 && txt.split(/\s+/).length >= 4;
  }

  submitClearance(event: Event): void {
    event.preventDefault();
    const p = this.patient();
    const pool = this.computedPool();
    const txt = this.note().trim();
    const complete = Object.values(this.screening()).every(r => r === 'Negative' || r === 'Positive');
    if (!this.canClear() || !validDemographics(p) || !validVitals(p.vitals) || !complete || !pool) {
      this.message.set('Record all screening results and confirm a supported isolation pool before approval.');
      return;
    }
    if (txt.length < 20 || txt.split(/\s+/).length < 4) {
      this.message.set(
        'Provide a clinical justification of at least 20 characters and four words, including why clearance is appropriate while reports are pending.'
      );
      return;
    }
    this.save(
      {
        pool,
        note: txt,
        screening: { ...this.screening() },
        screeningReviewed: true,
        status: 'Pending Schedule',
        clearedWithPendingReports: pendingClinical(p) > 0,
        clearedAt: new Date().toISOString(),
      },
      'Eligibility approved with the recorded justification. Only ready machines in the assigned pool will be available for scheduling.'
    );
  }

  saveCriticalAlert(event: Event): void {
    event.preventDefault();
    if (this.alertApplicable() && !this.alertNotes().trim()) return;
    if (this.hasComplications() && !this.complicationText().trim()) return;
    this.save(
      {
        criticalAlertApplicable: this.alertApplicable(),
        criticalAlert: this.alertApplicable() ? this.alertNotes().trim() : '',
        complication: this.hasComplications() ? this.complicationText().trim() : '',
        alertPriority: this.alertApplicable() ? 'critical' : undefined,
        criticalAlertUpdatedAt: new Date().toISOString(),
      },
      'Critical alert and complications updated.'
    );
  }

  onReserveSlot(ev: { record: ClinicalRecord; booking: BookingType }): void {
    this.reserve.emit(ev);
    this.scheduling.set(false);
    this.message.set(`Dialysis slot successfully confirmed for ${ev.record.name}.`);
  }
}
