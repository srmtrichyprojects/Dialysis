import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  ClinicalRecord,
  Evidence,
  INPUT_CLS,
  Machine,
  MachineAccessRequest,
  PANEL_CLS,
  PATIENTS,
  PATIENT_PROFILES,
  PRIMARY_CLS,
  PhotoRecord,
  TECHNICIAN_SLOTS,
  TONES,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
  WeeklyCleaningPhoto,
  calendarAvailabilityTone,
  categoryForPool,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  localDateKey,
  machinePoolName,
  pendingTechnicianFormSections,
  validDemographics,
  validVitals,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { BadgeComponent, ClinicalStatusComponent } from '../shared/badge.component';
import { MonthYearSelectorsComponent } from '../shared/clean-scheduling-calendar.component';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';
import { PhotoProofComponent, UploadControlComponent } from '../shared/photo-proof.component';
import { ClinicalPatientDetailComponent } from './clinical-patient-detail.component';

@Component({
  selector: 'app-machine-access-requests',
  standalone: true,
  imports: [FormsModule, DialogComponent, IconComponent],
  template: `
    @if (!admin()) {
      <button type="button" [class]="btnCls" (click)="message.set(''); requestOpen.set(true)">
        <app-icon name="lock" />
        Request {{ action() }}
      </button>
      @if (requestOpen()) {
        <app-dialog [title]="'Request ' + action() + ' · HD-' + pad(machine().id)" (close)="requestOpen.set(false)">
          <form class="space-y-4" (ngSubmit)="submitRequest()">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Comments / Reason *
              <textarea
                required
                minlength="20"
                maxlength="2000"
                name="reason"
                [ngModel]="reason()"
                (ngModelChange)="reason.set($event)"
                [class]="inputCls + ' min-h-24 py-3'"
                placeholder="Explain the reason in at least 20 characters and four words."
              ></textarea>
            </label>
            @if (hasPending()) {
              <p class="text-sm text-amber-900">A request for this machine is already pending Admin review.</p>
            }
            @if (message()) {
              <p role="status" class="text-sm text-slate-700">{{ message() }}</p>
            }
            <div class="flex justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="requestOpen.set(false)">Close</button>
              <button [disabled]="!canSend()" [class]="primaryCls">Send to Admin</button>
            </div>
          </form>
        </app-dialog>
      }
    } @else {
      <section [class]="panelCls + ' mt-5 space-y-4 p-5'">
        <h2 class="text-lg font-semibold">Machine Lock / Unlock Requests</h2>
        <div class="space-y-3">
          @for (req of state.accessRequests(); track req.id) {
            <article class="rounded-lg border border-slate-200 p-4">
              <div class="flex flex-wrap justify-between gap-2">
                <strong class="text-sm">HD-{{ pad(req.machine) }} · {{ req.action }}</strong>
                <span class="text-sm">{{ req.status }}</span>
              </div>
              <p class="mt-2 whitespace-pre-wrap text-sm text-slate-700">{{ req.reason }}</p>
              <p class="mt-2 text-xs text-slate-600">{{ formatDate(req.createdAt) }}</p>
              @if (req.status === 'Pending') {
                <div class="mt-3 flex gap-2">
                  <button type="button" [class]="primaryCls" (click)="approveRequest(req)">
                    Approve {{ req.action }}
                  </button>
                  <button type="button" [class]="btnCls" (click)="rejectRequest(req)">Reject</button>
                </div>
              }
            </article>
          }
          @if (!state.accessRequests().length) {
            <p class="text-sm text-slate-600">No machine access requests.</p>
          }
        </div>
        @if (message()) {
          <p role="status" class="text-sm text-slate-700">{{ message() }}</p>
        }
        <p class="text-xs text-slate-600">Browser-local requests. Admin unlock does not bypass clinical cleaning verification.</p>
      </section>
    }
  `,
})
export class MachineAccessRequestsComponent {
  readonly state = inject(DialysisStateService);
  readonly admin = input(false);
  readonly decide = output<{ id: number; locked: boolean; reason?: string }>();

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;

  readonly reason = signal('');
  readonly requestOpen = signal(false);
  readonly message = signal('');

  readonly machine = computed(() => this.state.machines().find(m => m.id === 4) || this.state.machines()[0]);

  readonly action = computed<'Lock' | 'Unlock'>(() => {
    const m = this.machine();
    return m.adminLocked || ['HOLD', 'PENDING VERIFICATION', 'MAINTENANCE'].includes(m.status) ? 'Unlock' : 'Lock';
  });

  readonly hasPending = computed(() =>
    this.state.accessRequests().some(r => r.machine === this.machine().id && r.status === 'Pending')
  );

  readonly canSend = computed(() => {
    const trimmed = this.reason().trim();
    return trimmed.length >= 20 && trimmed.split(/\s+/).length >= 4 && !this.hasPending();
  });

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  formatDate(iso: string): string {
    return formatDateTimeDDMMYYYY(iso);
  }

  submitRequest(): void {
    if (!this.canSend()) return;
    const item: MachineAccessRequest = {
      id: crypto.randomUUID(),
      machine: this.machine().id,
      action: this.action(),
      reason: this.reason().trim(),
      createdAt: new Date().toISOString(),
      status: 'Pending',
    };
    this.state.accessRequests.update(curr => [item, ...curr]);
    this.reason.set('');
    this.message.set(`${item.action} request sent to Admin in this browser.`);
  }

  approveRequest(req: MachineAccessRequest): void {
    this.state.accessRequests.update(curr =>
      curr.map(r => (r.id === req.id ? { ...r, status: 'Approved' } : r))
    );
    this.decide.emit({ id: req.machine, locked: req.action === 'Lock', reason: req.reason });
    this.message.set(
      req.action === 'Unlock'
        ? 'Admin lock released. Cleaning, verification and maintenance locks remain enforced.'
        : 'Machine locked by Admin.'
    );
  }

  rejectRequest(req: MachineAccessRequest): void {
    this.state.accessRequests.update(curr =>
      curr.map(r => (r.id === req.id ? { ...r, status: 'Rejected' } : r))
    );
  }
}

@Component({
  selector: 'app-technician-my-machine',
  standalone: true,
  imports: [BadgeComponent, ClinicalStatusComponent, IconComponent, MachineAccessRequestsComponent],
  template: `
    <div class="mx-auto max-w-5xl space-y-4">
      <div class="flex justify-end">
        <app-machine-access-requests [admin]="false" />
      </div>

      <section [class]="panelCls + ' p-5'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-semibold">HD-04-6TRV <span class="font-normal text-slate-600">@ Bay {{ machine4().bay }}</span></h2>
            <p class="mt-1 text-sm text-slate-600">Your assigned 1:1 dialysis machine</p>
          </div>
          <app-badge [status]="machine4().status" />
        </div>
      </section>

      <section [class]="panelCls + ' overflow-hidden'">
        <header class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h2 class="font-semibold">Today’s Scheduled Patients</h2>
            <p class="mt-1 text-sm text-slate-600">HD-04 · Shared clinical records · Sequential treatment</p>
          </div>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
            {{ slots.length }} sessions
          </span>
        </header>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[700px] text-center text-sm">
            <thead class="bg-slate-50 text-xs text-slate-600">
              <tr>
                @for (label of ['SESSION', 'PATIENT / UHID', 'STATUS', 'MACHINE READINESS']; track label) {
                  <th class="px-4 py-3 font-medium">{{ label }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (slot of slots; track slot.uhid; let i = $index) {
                @let rec = recordFor(slot.uhid);
                @let current = i === state.activeSlot();
                <tr class="border-t border-slate-100" [class.bg-[#fbf5f7]]="current">
                  <td class="px-4 py-4">
                    <strong class="block">{{ slot.shift }}</strong>
                    <span class="mt-1 block text-sm text-slate-600">{{ slot.time }}</span>
                  </td>
                  <td class="px-4 py-4">
                    <button
                      type="button"
                      class="min-h-11 rounded font-medium text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                      (click)="state.openClinicalPatientByKey(slot.uhid)"
                    >
                      {{ slot.patient }} ({{ slot.uhid }})
                    </button>
                  </td>
                  <td class="px-4 py-4">
                    <app-clinical-status [status]="rec?.status || 'Record unavailable'" />
                  </td>
                  <td class="px-4 py-4">
                    <span class="text-sm font-medium text-slate-700">{{ readinessLabel(rec?.status, current) }}</span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section [class]="panelCls + ' p-5'">
        <div [class]="'rounded-xl border p-6 text-center ' + bannerTone()">
          <p class="text-sm">{{ bannerTop() }}</p>
          <p class="mt-3 font-mono text-3xl font-semibold md:text-4xl">
            {{ machine4().status === 'IN-SESSION' ? state.countdown() : machine4().status === 'READY' ? 'READY' : 'BLOCKED' }}
          </p>
          <p class="mt-3 text-sm">{{ bannerBottom() }}</p>
        </div>

        <div class="my-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          @for (metric of metrics(); track metric[0]) {
            <div class="rounded-lg border border-slate-200 p-4">
              <p class="text-xs text-slate-600">{{ metric[0] }}</p>
              <p class="mt-2 font-semibold">{{ metric[1] }}</p>
            </div>
          }
        </div>

        @if (machine4().status === 'IN-SESSION') {
          <button type="button" [class]="primaryCls + ' w-full'" (click)="finishDialysis()">
            <app-icon name="stop" />
            3. Finish Dialysis & Lock Machine
          </button>
        } @else if (machine4().status === 'READY' && state.patientCalled()) {
          <button type="button" [class]="primaryCls + ' w-full'" [disabled]="!canTreat()" (click)="startDialysis()">
            <app-icon name="play" />
            2. Start Dialysis
          </button>
        } @else {
          <button
            type="button"
            [disabled]="machine4().status !== 'READY' || !canTreat()"
            [class]="(machine4().status === 'READY' && canTreat() ? primaryCls : btnCls) + ' w-full'"
            (click)="callPatient()"
          >
            <app-icon [name]="machine4().status === 'READY' ? 'call' : 'lock'" />
            {{ machine4().status === 'READY' ? '1. Call Patient to Couch' : 'Machine Locked · Awaiting Doctor Unlock' }}
          </button>
        }

        @if (machine4().status === 'HOLD') {
          <button type="button" [class]="btnCls + ' mt-3 w-full'" (click)="state.go('Cleaning Submission')">
            Open Cleaning Submission
            <app-icon name="arrow" />
          </button>
        }
      </section>
    </div>
  `,
})
export class TechnicianMyMachineComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly panelCls = PANEL_CLS;
  readonly slots = TECHNICIAN_SLOTS;

  readonly machine4 = computed(() => this.state.machines()[3]);

  readonly activeRecord = computed(() => {
    const active = this.state.activeTechnicianPatient();
    return this.state.clinicalRecords().find(p => p.id === active.uhid);
  });

  readonly canTreat = computed(() => {
    const rec = this.activeRecord();
    return (
      this.state.activeSlot() >= 0 &&
      rec?.status === 'Scheduled' &&
      validDemographics(rec) &&
      validVitals(rec.vitals) &&
      Boolean(rec.pool && rec.sessionId)
    );
  });

  readonly bannerTone = computed(() => TONES[this.machine4().status]);

  readonly bannerTop = computed(() => {
    const status = this.machine4().status;
    const patient = this.state.activeTechnicianPatient().patient;
    if (status === 'IN-SESSION') return `${patient} · Treatment time remaining`;
    if (status === 'READY') {
      return this.state.patientCalled() ? `${patient} connected · Ready to start` : `${patient} · Ready for patient call`;
    }
    return 'Machine blocked · Cleaning and Doctor unlock required';
  });

  readonly bannerBottom = computed(() => {
    const status = this.machine4().status;
    if (status === 'IN-SESSION') return 'No active machine alarms';
    if (status === 'READY') return 'Safety interlock cleared';
    return 'The next patient remains locked';
  });

  readonly metrics = computed<[string, string][]>(() => {
    const running = this.machine4().status === 'IN-SESSION';
    return [
      ['Blood flow Qb / Dialysate Qd', running ? '300 / 500 mL/min' : '—'],
      ['UF removed', running ? '1.6 / 2.5 L' : '—'],
      ['Blood pressure', running ? '128/82 mmHg' : '—'],
    ];
  });

  recordFor(uhid: string): ClinicalRecord | undefined {
    return this.state.clinicalRecords().find(p => p.id === uhid);
  }

  readinessLabel(status: string | undefined, current: boolean): string {
    if (status === 'Completed') return 'Treatment completed';
    if (!current) return 'Waiting for previous session';
    const mStatus = this.machine4().status;
    if (mStatus === 'IN-SESSION') return 'In treatment';
    if (mStatus === 'READY') return this.state.patientCalled() ? 'Patient called' : 'Ready to call';
    return 'Machine locked';
  }

  callPatient(): void {
    if (!this.canTreat()) return;
    this.state.patientCalled.set(true);
    this.state.showToast(`Patient ${this.state.activeTechnicianPatient().patient} called to Bay FS2`);
  }

  startDialysis(): void {
    const rec = this.activeRecord();
    if (!this.canTreat() || !rec) return;
    if (!this.state.updateMachineStatus(4, 'IN-SESSION')) return;
    const now = new Date().toISOString();
    this.state.updateClinical({
      ...rec,
      status: 'In Session',
      dialysisStartedAt: now,
      dialysisFinishedAt: undefined,
    });
    this.state.remaining.set(14280);
    this.state.showToast(`Dialysis started for ${this.state.activeTechnicianPatient().patient}. Intradialytic section is now open.`);
  }

  finishDialysis(): void {
    const rec = this.activeRecord();
    if (rec?.status !== 'In Session') {
      this.state.showToast('No active clinical session to finish.');
      return;
    }
    const now = new Date().toISOString();
    const active = this.state.activeTechnicianPatient();
    this.state.clinicalRecords.update(current => {
      const existing = current.find(p => p.id === active.uhid || p.name === active.patient);
      if (!existing) return current;
      const completed: ClinicalRecord = {
        ...existing,
        id: active.uhid,
        name: active.patient,
        age: existing.age || 0,
        sex: existing.sex || '—',
        blood: existing.blood || 'Not recorded',
        phone: existing.phone || 'Not recorded',
        diagnosis: existing.diagnosis || 'Dialysis treatment completed',
        access: existing.access || 'Not recorded',
        vitals: existing.vitals || null,
        note: existing.note || 'Treatment completed.',
        status: 'Completed',
        dialysisStartedAt: existing.dialysisStartedAt || now,
        dialysisFinishedAt: now,
        completedAt: now,
        schedule: `${formatDateTimeDDMMYYYY(new Date())} · Dialysis completed · HD-04 · Bay FS2`,
        prescribed: existing.prescribed || [],
        uploads: existing.uploads || {},
      };
      return [...current.filter(p => p.id !== completed.id), completed];
    });
    this.state.updateMachineStatus(4, 'HOLD');
    this.state.showToast('Dialysis finished. Machine locked and Post-Dialytic section is now open.');
    this.state.go('Cleaning Submission');
  }
}

@Component({
  selector: 'app-technician-cleaning',
  standalone: true,
  imports: [FormsModule, IconComponent, UploadControlComponent, PhotoProofComponent],
  template: `
    @if (preview(); as key) {
      <section class="mx-auto max-w-5xl space-y-4">
        <button type="button" [class]="btnCls" (click)="preview.set(null)">
          <app-icon name="chevron" className="h-4 w-4" />
          Back to cleaning submission
        </button>
        <article [class]="panelCls + ' overflow-hidden'">
          <header class="bg-[#6B1D2F] p-5 text-white">
            <p class="text-xs font-semibold tracking-widest text-rose-100">CLEANING EVIDENCE</p>
            <h2 class="mt-2 text-2xl font-semibold outline-none">{{ previewNames[key] }}</h2>
            <p class="mt-2 text-sm text-rose-100">HD-04 · Bay FS2 · Captured photo</p>
          </header>
          <div class="flex min-h-64 items-center justify-center bg-slate-100 p-3 sm:p-5">
            <div class="w-full [&_img]:max-h-[65vh] [&_img]:w-full [&_img]:object-contain">
              <app-photo-proof [source]="previewSource(key)" />
            </div>
          </div>
        </article>
      </section>
    } @else {
      <div class="mx-auto max-w-4xl space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">Cleaning Submission</h2>
          </div>
          <div role="tablist" aria-label="Cleaning type" [class]="toggleGroupCls">
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="cleaningTab() === 'Post-Session'"
              (click)="cleaningTab.set('Post-Session')"
              [class]="cleaningTab() === 'Post-Session' ? toggleActiveCls : toggleIdleCls"
            >
              Post-Session Cleaning
            </button>
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="cleaningTab() === 'Weekly'"
              (click)="cleaningTab.set('Weekly')"
              [class]="cleaningTab() === 'Weekly' ? toggleActiveCls : toggleIdleCls"
            >
              <span>Weekly Cleaning (WC)</span>
              @if (state.weeklyCleaning().activeRun; as wcRun) {
                <span
                  [class]="
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ' +
                    (cleaningTab() === 'Weekly' ? 'bg-[#f7edf0] text-[#6B1D2F]' : 'bg-slate-200/80 text-slate-600')
                  "
                >
                  {{ wcPendingCount(wcRun) }}
                </span>
              }
            </button>
          </div>
        </div>

        @if (cleaningTab() === 'Weekly') {
          @if (state.weeklyCleaning().activeRun; as wcRun) {
            <section [class]="panelCls + ' overflow-hidden'">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#fcf9fb] px-5 py-4">
                <div>
                  <h3 class="text-base font-semibold text-slate-900">Weekly Cleaning (WC) Lock Queue</h3>
                  <p class="mt-0.5 text-xs text-slate-600">
                    Run <span class="font-mono font-semibold text-slate-800">{{ wcRun.id }}</span> · {{ state.weeklyCleaning().config.disinfectantCycle }}
                  </p>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700">
                    Submitted: {{ wcSubmittedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }}
                  </span>
                  <span class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
                    Verified: {{ wcVerifiedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }}
                  </span>
                </div>
              </div>

              <div class="max-h-72 overflow-x-auto overflow-y-auto border-b border-slate-200">
                <table class="w-full text-left text-sm">
                  <thead class="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" class="px-5 py-2.5">Machine</th>
                      <th scope="col" class="px-4 py-2.5">Bay &amp; Pool</th>
                      <th scope="col" class="px-4 py-2.5">WC Status</th>
                      <th scope="col" class="px-4 py-2.5">Photos</th>
                      <th scope="col" class="px-5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (id of wcRun.targetMachineIds; track id) {
                      <tr [class]="'transition-colors ' + (activeWcMachineId() === id ? 'bg-[#fcf5f7]' : 'hover:bg-slate-50')">
                        <td class="whitespace-nowrap px-5 py-3 font-semibold text-slate-900">HD-{{ padWc(id) }}-6TRV</td>
                        <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                          Bay {{ wcMachineBay(id) }} · {{ wcMachinePool(id) }}
                        </td>
                        <td class="whitespace-nowrap px-4 py-3">
                          @if (wcRun.verifications[id]) {
                            <span class="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              Quality Verified
                            </span>
                          } @else if (wcRun.submissions[id]) {
                            <span class="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                              Submitted · Awaiting Quality
                            </span>
                          } @else {
                            <span class="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                              Locked · Upload Pending
                            </span>
                          }
                        </td>
                        <td class="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {{ wcSubmissionPhotoCount(id) }} uploaded
                        </td>
                        <td class="whitespace-nowrap px-5 py-3 text-right">
                          <button
                            type="button"
                            (click)="selectedWcMachineId.set(id)"
                            [class]="
                              activeWcMachineId() === id
                                ? 'rounded-lg bg-[#6B1D2F] px-3 py-1.5 text-xs font-semibold text-white'
                                : 'cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#6B1D2F] hover:text-[#6B1D2F]'
                            "
                          >
                            {{ wcRun.submissions[id] ? 'View Submission' : activeWcMachineId() === id ? 'Selected' : 'Upload Images' }}
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              @if (activeWcMachineId(); as selId) {
                <div class="space-y-4 p-5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 class="text-base font-semibold text-slate-900">
                        HD-{{ padWc(selId) }}-6TRV · Weekly Cleaning Evidence
                      </h4>
                      <p class="text-xs text-slate-600">
                        Bay {{ wcMachineBay(selId) }} · {{ wcMachinePool(selId) }}
                      </p>
                    </div>
                  </div>

                  @if (wcRun.submissions[selId]; as existingSub) {
                    <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                        <span>Submitted by <strong>{{ existingSub.submittedBy }}</strong> · {{ existingSub.submittedAt }}</span>
                        <span
                          [class]="
                            'rounded-full px-2.5 py-0.5 font-semibold ' +
                            (wcRun.verifications[selId] ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800')
                          "
                        >
                          {{ wcRun.verifications[selId] ? 'Verified by Quality' : 'Forwarded to Quality Verification' }}
                        </span>
                      </div>
                      <p class="text-sm text-slate-700">{{ existingSub.notes }}</p>
                      @if (wcSubmissionPhotos(existingSub).length) {
                        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          @for (img of wcSubmissionPhotos(existingSub); track $index) {
                            <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                              <div class="h-40 bg-slate-100 [&_img]:h-40 [&_img]:w-full [&_img]:object-cover">
                                <app-photo-proof [source]="img.data" />
                              </div>
                              <p class="px-3 py-2 text-xs font-semibold text-slate-700">{{ img.label }}</p>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  } @else {
                    <div class="grid gap-4 md:grid-cols-3">
                      <div class="space-y-2">
                        <app-upload-control
                          label="External Deep-Clean *"
                          [cameraMode]="false"
                          (fileUploaded)="addWcPhoto(selId, 'External Deep-Clean', $event.data)"
                        />
                      </div>
                      <div class="space-y-2">
                        <app-upload-control
                          label="Internal Disinfection Cycle"
                          [cameraMode]="false"
                          (fileUploaded)="addWcPhoto(selId, 'Internal Disinfection Cycle', $event.data)"
                        />
                      </div>
                      <div class="space-y-2">
                        <app-upload-control
                          label="RO Loop & Station Clean"
                          [cameraMode]="false"
                          (fileUploaded)="addWcPhoto(selId, 'RO Loop & Station', $event.data)"
                        />
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                      <span class="text-xs font-medium text-slate-600">Or capture directly with device camera:</span>
                      <div class="w-44">
                        <app-upload-control
                          label="Camera Photo"
                          [cameraMode]="true"
                          (fileUploaded)="addWcPhoto(selId, 'Live Camera Capture', $event.data)"
                        />
                      </div>
                    </div>

                    @if (wcDraftForMachine(selId).length) {
                      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        @for (img of wcDraftForMachine(selId); track $index) {
                          <div class="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                            <div class="h-36 bg-slate-100 [&_img]:h-36 [&_img]:w-full [&_img]:object-cover">
                              <app-photo-proof [source]="img.data" />
                            </div>
                            <div class="flex items-center justify-between gap-2 px-3 py-2">
                              <span class="truncate text-xs font-semibold text-slate-700">{{ img.label }}</span>
                              <button
                                type="button"
                                (click)="removeWcPhoto(selId, $index)"
                                class="cursor-pointer text-xs font-semibold text-rose-700 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        }
                      </div>
                    }

                    <label class="grid gap-1.5 text-xs font-semibold text-slate-700">
                      Cleaning Notes (optional)
                      <input
                        type="text"
                        [class]="inputCls"
                        [ngModel]="wcNotesInput(selId)"
                        (ngModelChange)="setWcNotesInput(selId, $event)"
                        [placeholder]="wcNotes()"
                      />
                    </label>

                    <button
                      type="button"
                      [disabled]="!wcDraftForMachine(selId).length"
                      (click)="submitWcMachine(selId)"
                      [class]="(wcDraftForMachine(selId).length ? primaryCls : btnCls) + ' w-full'"
                    >
                      Submit Weekly Cleaning Images to Quality ({{ wcDraftForMachine(selId).length }} photo(s))
                      <app-icon name="arrow" className="h-4 w-4" />
                    </button>
                  }
                </div>
              }
            </section>
          } @else {
            <section [class]="panelCls + ' p-6'">
              <p class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                No machines are currently locked for Weekly Cleaning (WC).
              </p>
            </section>
          }
        } @else {
          <form [class]="panelCls + ' space-y-5 p-5'" (ngSubmit)="submit()">
        <div>
          <h2 class="text-lg font-semibold">Post-session cleaning submission</h2>
          <p class="mt-2 text-sm text-slate-600">HD-04 @ Bay FS2 · Gate D safety interlock</p>
        </div>
        @if (locked()) {
          <p class="rounded-lg bg-amber-50 p-4 text-sm text-amber-950">
            Cleaning submission is available only after dialysis is finished and the machine is LOCKED.
          </p>
        }
        <fieldset [disabled]="locked() || sent()" class="space-y-5">
          <section>
            <h3 class="mb-3 font-semibold">Step 1 · External decontamination</h3>
            <div class="space-y-2">
              @for (item of externalItems; track item) {
                <label class="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <input
                    required
                    type="checkbox"
                    [checked]="externalChecks().includes(item)"
                    (change)="toggleCheck(item, $any($event.target).checked, true)"
                    class="h-5 w-5 accent-[#6B1D2F]"
                  />
                  {{ item }}
                </label>
              }
            </div>
            <div class="mt-3">
              <app-upload-control
                label="Upload external decontamination photo"
                [required]="true"
                [cameraMode]="true"
                (fileUploaded)="onPhotoUploaded('photo', $event)"
              />
            </div>
            @if (photo()) {
              <div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span class="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <app-icon name="check" className="h-4 w-4 text-emerald-700" />
                  Photo ready
                </span>
                <button type="button" [class]="btnCls + ' text-[#6B1D2F]'" (click)="preview.set('photo')">
                  <app-icon name="eye" className="h-4 w-4" />
                  Preview
                </button>
              </div>
            }
          </section>

          <section class="border-t border-slate-200 pt-5">
            <h3 class="mb-3 font-semibold">Step 2 · Internal disinfection</h3>
            <div class="grid gap-3 md:grid-cols-2">
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Internal cycle *
                <select required name="cycle" [class]="inputCls" [ngModel]="cycle()" (ngModelChange)="cycle.set($event)">
                  <option value="Citric Heat 85°C">Citric Heat 85°C</option>
                  <option value="Chemical disinfection">Chemical disinfection</option>
                </select>
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Machine run ID *
                <input required name="run" [ngModel]="run()" (ngModelChange)="run.set($event)" [class]="inputCls" />
              </label>
            </div>
            <div class="mt-3">
              <app-upload-control
                label="Upload internal disinfection photo"
                [required]="true"
                [cameraMode]="true"
                (fileUploaded)="onPhotoUploaded('internalPhoto', $event)"
              />
            </div>
            @if (internalPhoto()) {
              <div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span class="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <app-icon name="check" className="h-4 w-4 text-emerald-700" />
                  Photo ready
                </span>
                <button type="button" [class]="btnCls + ' text-[#6B1D2F]'" (click)="preview.set('internalPhoto')">
                  <app-icon name="eye" className="h-4 w-4" />
                  Preview
                </button>
              </div>
            }
          </section>

          <section class="border-t border-slate-200 pt-5">
            <h3 class="mb-3 font-semibold">Step 3 · Environment</h3>
            <div class="space-y-2">
              @for (item of environmentItems; track item) {
                <label class="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <input
                    required
                    type="checkbox"
                    [checked]="environmentChecks().includes(item)"
                    (change)="toggleCheck(item, $any($event.target).checked, false)"
                    class="h-5 w-5 accent-[#6B1D2F]"
                  />
                  {{ item }}
                </label>
              }
            </div>
            <div class="mt-3">
              <app-upload-control
                label="Upload environment cleaning photo"
                [required]="true"
                [cameraMode]="true"
                (fileUploaded)="onPhotoUploaded('environmentPhoto', $event)"
              />
            </div>
            @if (environmentPhoto()) {
              <div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span class="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <app-icon name="check" className="h-4 w-4 text-emerald-700" />
                  Photo ready
                </span>
                <button type="button" [class]="btnCls + ' text-[#6B1D2F]'" (click)="preview.set('environmentPhoto')">
                  <app-icon name="eye" className="h-4 w-4" />
                  Preview
                </button>
              </div>
            }
          </section>
        </fieldset>

        <button [disabled]="locked() || !complete() || sent()" [class]="(!locked() && complete() && !sent() ? primaryCls : btnCls) + ' w-full'">
          {{ sent() ? 'Submitted · Review Cleaning' : 'Submit Cleaning Evidence' }}
          <app-icon name="arrow" className="h-4 w-4" />
        </button>
      </form>
        }
      </div>
    }
  `,
})
export class TechnicianCleaningComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly cleaningTab = signal<'Post-Session' | 'Weekly'>('Post-Session');
  readonly selectedWcMachineId = signal<number | null>(null);
  readonly wcDraftPhotos = signal<Record<number, WeeklyCleaningPhoto[]>>({});
  readonly wcDraftNotes = signal<Record<number, string>>({});

  readonly externalItems = ['Machine exterior and touch surfaces wiped', 'Bloodlines disposed and station dried'];
  readonly environmentItems = ['Couch and rails', 'Clean the floor and patient zone', 'Ensure all required surfaces have been disinfected.'];
  readonly previewNames: Record<string, string> = {
    photo: 'External decontamination',
    internalPhoto: 'Internal disinfection',
    environmentPhoto: 'Environment cleaning',
  };

  readonly photoRecords = signal<Record<string, PhotoRecord>>({});
  readonly photo = signal('');
  readonly internalPhoto = signal('');
  readonly environmentPhoto = signal('');
  readonly externalChecks = signal<string[]>([]);
  readonly environmentChecks = signal<string[]>([]);
  readonly sent = signal(false);
  readonly preview = signal<string | null>(null);
  readonly cycle = signal('Citric Heat 85°C');
  readonly run = signal('RUN-98214');

  readonly locked = computed(
    () =>
      this.state.machines()[3]?.status !== 'HOLD' ||
      this.state.queries().some(q => q.cleaning?.machineId === 4 && ['Awaiting correction', 'Resubmitted'].includes(q.cleaning.status))
  );

  readonly complete = computed(
    () =>
      this.externalChecks().length === this.externalItems.length &&
      this.environmentChecks().length === this.environmentItems.length &&
      Boolean(this.photo() && this.internalPhoto() && this.environmentPhoto())
  );

  previewSource(key: string): string {
    return key === 'photo' ? this.photo() : key === 'internalPhoto' ? this.internalPhoto() : this.environmentPhoto();
  }

  toggleCheck(item: string, checked: boolean, external: boolean): void {
    const target = external ? this.externalChecks : this.environmentChecks;
    target.update(curr => (checked ? [...curr, item] : curr.filter(v => v !== item)));
  }

  setRecord(key: string, record: PhotoRecord): void {
    this.photoRecords.update(curr => ({ ...curr, [key]: record }));
  }

  onPhotoUploaded(key: 'photo' | 'internalPhoto' | 'environmentPhoto', ev: { data: string; record: PhotoRecord }): void {
    if (key === 'photo') this.photo.set(ev.data);
    else if (key === 'internalPhoto') this.internalPhoto.set(ev.data);
    else this.environmentPhoto.set(ev.data);
    this.setRecord(key, ev.record);
  }

  submit(): void {
    if (!this.complete() || this.locked()) return;
    if (this.state.queries().some(q => q.cleaning?.machineId === 4 && ['Awaiting correction', 'Resubmitted'].includes(q.cleaning.status))) {
      return;
    }
    const activeTech = this.state.activeTechnicianPatient();
    const activeClinicalRecord = this.state.clinicalRecords().find(p => p.id === activeTech.uhid);
    const cleaner = this.state.queryPeople().find(p => p.id === (this.state.queryIdentity().Technician || 'TEC-008'));
    const data: Evidence = {
      photoRecords: this.photoRecords(),
      submittedAt: new Date().toISOString(),
      photo: this.photo(),
      internalPhoto: this.internalPhoto(),
      environmentPhoto: this.environmentPhoto(),
      run: this.run(),
      cycle: this.cycle(),
      sessionId: activeClinicalRecord?.sessionId,
      cleanedById: cleaner?.id,
      cleanedByName: cleaner?.name,
    };
    this.state.evidence.update(e => ({ ...e, 4: data }));
    this.state.updateMachineStatus(4, 'PENDING VERIFICATION');
    this.state.showToast('Evidence submitted to the Doctor verification queue.');
    this.sent.set(true);
  }

  wcNotes(): string {
    const cfg = this.state.weeklyCleaning().config;
    return `${cfg.disinfectantCycle} · ${cfg.contactMinutes} min contact + loop flush completed`;
  }

  padWc(n: number): string {
    return String(n).padStart(2, '0');
  }

  activeWcMachineId(): number | null {
    const run = this.state.weeklyCleaning().activeRun;
    if (!run?.active || !run.targetMachineIds.length) return null;
    const explicit = this.selectedWcMachineId();
    if (explicit && run.targetMachineIds.includes(explicit)) return explicit;
    return run.targetMachineIds.find(id => !run.submissions[id]) ?? run.targetMachineIds[0];
  }

  wcPendingCount(run: { targetMachineIds: number[]; submissions: Record<number, unknown> }): number {
    return run.targetMachineIds.filter(id => !run.submissions[id]).length;
  }

  wcSubmittedCount(run: { submissions: Record<number, unknown> }): number {
    return Object.keys(run.submissions || {}).length;
  }

  wcVerifiedCount(run: { verifications: Record<number, unknown> }): number {
    return Object.keys(run.verifications || {}).length;
  }

  wcMachineBay(id: number): string {
    return this.state.machines().find(m => m.id === id)?.bay || 'FS2';
  }

  wcMachinePool(id: number): string {
    const m = this.state.machines().find(item => item.id === id);
    return m ? categoryForPool(m.pool).short : 'Dialysis';
  }

  wcSubmissionPhotos(sub?: { photo?: string; photos?: WeeklyCleaningPhoto[] }): WeeklyCleaningPhoto[] {
    if (!sub) return [];
    if (sub.photos?.length) return sub.photos;
    return sub.photo ? [{ label: 'Weekly Cleaning Photo', data: sub.photo }] : [];
  }

  wcSubmissionPhotoCount(id: number): number {
    const sub = this.state.weeklyCleaning().activeRun?.submissions[id];
    if (sub) return this.wcSubmissionPhotos(sub).length;
    return this.wcDraftForMachine(id).length;
  }

  wcDraftForMachine(id: number): WeeklyCleaningPhoto[] {
    return this.wcDraftPhotos()[id] || [];
  }

  addWcPhoto(machineId: number, label: string, data: string): void {
    if (!data) return;
    this.wcDraftPhotos.update(curr => ({
      ...curr,
      [machineId]: [...(curr[machineId] || []), { label, data }],
    }));
  }

  removeWcPhoto(machineId: number, idx: number): void {
    this.wcDraftPhotos.update(curr => ({
      ...curr,
      [machineId]: (curr[machineId] || []).filter((_, i) => i !== idx),
    }));
  }

  wcNotesInput(machineId: number): string {
    return this.wcDraftNotes()[machineId] || '';
  }

  setWcNotesInput(machineId: number, val: string): void {
    this.wcDraftNotes.update(curr => ({ ...curr, [machineId]: val }));
  }

  submitWcMachine(machineId: number): void {
    const photos = this.wcDraftForMachine(machineId);
    if (!photos.length) return;
    const notes = this.wcNotesInput(machineId) || this.wcNotes();
    if (!this.state.submitWeeklyCleaning(machineId, notes, photos)) return;
    this.wcDraftPhotos.update(curr => {
      const next = { ...curr };
      delete next[machineId];
      return next;
    });
    this.wcDraftNotes.update(curr => {
      const next = { ...curr };
      delete next[machineId];
      return next;
    });
    const run = this.state.weeklyCleaning().activeRun;
    const nextPending = run?.targetMachineIds.find(id => id !== machineId && !run.submissions[id]) ?? null;
    if (nextPending) {
      this.selectedWcMachineId.set(nextPending);
    }
  }
}

@Component({
  selector: 'app-machine-schedule',
  standalone: true,
  imports: [MonthYearSelectorsComponent, IconComponent],
  template: `
    <div class="space-y-4">
      <section [class]="panelCls + ' flex flex-wrap items-center justify-between gap-3 p-4 md:p-5'">
        <div class="flex items-center gap-3">
          <span class="rounded-xl bg-[#f7edf0] p-3 text-[#6B1D2F]">
            <app-icon name="machine" className="h-7 w-7" />
          </span>
          <div>
            <h2 class="text-xl font-semibold">HD-{{ pad(machine().id) }}-6TRV</h2>
            <p class="mt-1 text-sm text-slate-600">Bay FS2 · {{ poolDisplayName(machine().pool) }} · Your assigned machine</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <div class="border-r border-slate-200 pr-4">
            <p class="text-xs text-slate-600">Sessions this month</p>
            <p class="mt-1 text-xl font-semibold">{{ monthBookings().length }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-600">Daily capacity</p>
            <p class="mt-1 text-xl font-semibold">3 shifts</p>
          </div>
        </div>
      </section>

      <section [class]="panelCls + ' mx-auto w-full max-w-3xl p-3 md:p-4'">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-semibold">Machine treatment calendar</h2>
            <p class="mt-1 text-sm text-slate-600">Select a date to review bookings for HD-{{ pad(machine().id) }} only.</p>
          </div>
          <div class="flex items-center gap-2">
            <app-month-year-selectors [value]="month()" (valueChange)="onMonthChange($event)" />
          </div>
        </div>
        <div class="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
          @for (item of legend; track item[1]) {
            <span class="flex items-center gap-2"><span [class]="'h-2 w-2 rounded-full ' + item[0]"></span>{{ item[1] }}</span>
          }
        </div>
        <div class="grid grid-cols-7 gap-1 md:gap-1.5">
          @for (d of weekdays; track d) {
            <span class="py-1 text-center text-xs font-medium text-slate-600">{{ d }}</span>
          }
          @for (b of blanks(); track b) {
            <div></div>
          }
          @for (cell of dayCells(); track cell.date) {
            <button
              type="button"
              [attr.aria-pressed]="selectedDate() === cell.date"
              aria-controls="machine-day-bookings"
              [class]="
                'flex min-h-12 min-w-0 flex-col items-start justify-between rounded-lg border p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] md:min-h-14 md:p-2 ' +
                cell.tone +
                (selectedDate() === cell.date ? ' ring-2 ring-[#6B1D2F] ring-offset-1' : '')
              "
              (click)="selectedDate.set(cell.date)"
            >
              <span class="text-sm font-semibold">{{ cell.day }}</span>
            </button>
          }
        </div>
      </section>

      <section id="machine-day-bookings" [class]="panelCls + ' p-4 md:p-5'">
        <div aria-live="polite" class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold">{{ formattedSelectedDate() }}</h2>
            <p class="mt-1 text-sm text-slate-600">
              HD-{{ pad(machine().id) }}-6TRV · Bay FS2 · {{ selectedBookings().length }} confirmed
              {{ selectedBookings().length === 1 ? 'booking' : 'bookings' }}
            </p>
          </div>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
            {{ freeOn(selectedDate()) }} shifts available
          </span>
        </div>

        <div class="space-y-3">
          @for (shift of shifts; track shift.id) {
            @let apps = shiftBookings(shift.id);
            <div class="rounded-lg border border-slate-200 p-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 class="text-sm font-semibold">{{ shift.name }}</h3>
                  <p class="mt-1 text-xs text-slate-600">{{ shift.time }}</p>
                </div>
                <span [class]="'rounded-full border px-2.5 py-1 text-xs font-medium ' + (apps.length ? tones['IN-SESSION'] : tones.READY)">
                  {{ apps.length ? 'Confirmed booking' : 'Available' }}
                </span>
              </div>
              @if (apps.length) {
                @for (b of apps; track b.id) {
                  <div class="mt-4 border-t border-slate-100 pt-4">
                    <dl class="grid gap-3 md:grid-cols-3">
                      @for (entry of bookingDetails(b); track entry[0]) {
                        <div>
                          <dt class="text-xs text-slate-600">{{ entry[0] }}</dt>
                          <dd class="mt-1 text-sm font-medium">
                            @if (entry[0] === 'Patient') {
                              <button
                                type="button"
                                class="min-h-11 rounded font-medium text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                                (click)="state.openClinicalPatientByKey(entry[1])"
                              >
                                {{ entry[1] }}
                              </button>
                            } @else {
                              {{ entry[1] }}
                            }
                          </dd>
                        </div>
                      }
                    </dl>
                    <p class="mt-4 break-all rounded-md bg-slate-50 p-3 font-mono text-xs text-slate-700">Session ID · {{ b.id }}</p>
                  </div>
                }
              } @else {
                <p class="mt-3 text-sm text-slate-600">No treatment scheduled for this shift.</p>
              }
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class MachineScheduleComponent {
  readonly state = inject(DialysisStateService);
  readonly panelCls = PANEL_CLS;
  readonly tones = TONES;
  readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  readonly legend: [string, string][] = [
    ['bg-emerald-600', 'More than 50% available'],
    ['bg-amber-500', '50% or less available'],
    ['bg-red-600', 'Fully booked'],
  ];
  readonly shifts = [
    { id: 'MR', name: 'Morning', time: '08:00 AM – 12:00 PM' },
    { id: 'AF', name: 'Afternoon', time: '01:00 PM – 05:00 PM' },
    { id: 'EV', name: 'Evening', time: '06:00 PM – 10:00 PM' },
  ];

  readonly machine = computed(() => this.state.machines()[3]);

  readonly schedule = computed<Booking[]>(() => {
    const m = this.machine();
    const machineBookings = this.state.bookings().filter(b => b.machine === m.id);
    const standing: Booking = {
      id: '2563-6TRV-N-281125-MR-0001',
      date: '2025-11-28',
      shift: 'MR',
      machine: 4,
      patient: PATIENTS[0],
    };
    return m.id === standing.machine && !machineBookings.some(b => b.date === standing.date && b.shift === standing.shift)
      ? [standing, ...machineBookings]
      : machineBookings;
  });

  readonly month = signal(new Date('2025-11-28T12:00'));
  readonly selectedDate = signal('2025-11-28');

  readonly blanks = computed(() => {
    const m = this.month();
    return Array.from({ length: (new Date(m.getFullYear(), m.getMonth(), 1).getDay() + 6) % 7 }, (_, i) => i);
  });

  readonly dayCells = computed(() => {
    const m = this.month();
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const date = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      const free = this.freeOn(date);
      return {
        day: i + 1,
        date,
        tone: calendarAvailabilityTone({ available: free, total: this.shifts.length }),
      };
    });
  });

  readonly monthBookings = computed(() => {
    const m = this.month();
    const ym = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    return this.schedule().filter(b => b.date.slice(0, 7) === ym);
  });

  readonly selectedBookings = computed(() => this.bookedOn(this.selectedDate()));

  readonly formattedSelectedDate = computed(() => {
    const d = new Date(this.selectedDate() + 'T12:00');
    return Number.isNaN(d.getTime())
      ? this.selectedDate()
      : `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${formatDateDDMMYYYY(d)}`;
  });

  onMonthChange(next: Date): void {
    this.month.set(next);
    this.selectedDate.set(localDateKey(next));
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolDisplayName(pool: string): string {
    return machinePoolName(pool);
  }

  bookedOn(date: string): Booking[] {
    return this.schedule().filter(b => b.date === date);
  }

  freeOn(date: string): number {
    const booked = this.bookedOn(date);
    return this.shifts.filter(s => !booked.some(b => b.shift === s.id)).length;
  }

  shiftBookings(shiftId: string): Booking[] {
    return this.selectedBookings().filter(b => b.shift === shiftId);
  }

  bookingDetails(b: Booking): [string, string][] {
    const profile = PATIENT_PROFILES.find(p => p.name === b.patient);
    const m = this.machine();
    return [
      ['Patient', b.patient],
      ['UHID', profile?.uhid || 'Not recorded'],
      ['Pool / access', `${machinePoolName(profile?.pool || m.pool)} · ${profile?.access || 'Review patient record'}`],
      ['Assigned machine', `HD-${this.pad(b.machine)}-6TRV · Bay FS2`],
      ['Treatment duration', '4 hours'],
      ['Nephrologist', 'Dr. Meera Raman'],
    ];
  }
}

@Component({
  selector: 'app-technician-patient-queue',
  standalone: true,
  imports: [FormsModule, IconComponent, ClinicalStatusComponent, ClinicalPatientDetailComponent],
  template: `
    @if (selectedPatient(); as pat) {
      <app-clinical-patient-detail
        [patient]="pat"
        role="Technician"
        [machines]="state.machines()"
        [bookings]="state.bookings()"
        (updateRecord)="state.updateClinical($event)"
        (reserve)="state.reserveSlot($event.record, $event.booking)"
        (back)="selectedId.set('')"
      />
    } @else {
      <div class="space-y-4">
        <div aria-label="Technician pending form summaries" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          @for (tile of kpiTiles(); track tile.key) {
            <button
              type="button"
              [attr.aria-pressed]="sectionFilter() === tile.key"
              (click)="toggleSectionFilter(tile.key)"
              [class]="
                panelCls +
                ' flex min-h-28 cursor-pointer flex-col justify-between gap-3 p-4 text-left transition focus-visible:ring-2 focus-visible:ring-[#6B1D2F] ' +
                (sectionFilter() === tile.key ? 'border-[#6B1D2F] bg-[#fcf6f8] ring-1 ring-[#6B1D2F]' : 'hover:border-[#d7bcc6]')
              "
            >
              <span class="flex items-center justify-between gap-2">
                <span class="text-sm font-medium text-slate-600">{{ tile.label }}</span>
                <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 ' + tile.tone">
                  <app-icon [name]="tile.icon" className="h-4 w-4" />
                </span>
              </span>
              <span class="text-2xl font-semibold text-slate-900">{{ tile.count }}</span>
            </button>
          }
        </div>

        <section [class]="panelCls + ' overflow-hidden'">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div class="flex flex-wrap items-center gap-3">
              <h2 class="font-semibold text-slate-900">Technician Patient Form Queue</h2>
              <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
                {{ visible().length }} {{ visible().length === 1 ? 'patient' : 'patients' }}
              </span>
            </div>
            <input
              aria-label="Search technician patient queue"
              placeholder="Search patient, UHID, or machine..."
              [class]="inputCls + ' md:w-72'"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
            />
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[760px] border-separate border-spacing-0 text-left text-sm [&_thead]:bg-[#f8f5f7] [&_th]:border-b [&_th]:border-[#e9e3e7] [&_th]:px-4 [&_th]:py-3.5 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-slate-600 [&_td]:border-b [&_td]:border-slate-100 [&_td]:px-4 [&_td]:py-3.5">
              <caption class="sr-only">Patients whose technician clinical form sections are incomplete</caption>
              <thead>
                <tr>
                  <th scope="col">UHID / Patient</th>
                  <th scope="col">Doctor / Assigned Machine</th>
                  <th scope="col">Session Status</th>
                  <th scope="col">Pending Tech Sections</th>
                  <th scope="col" class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (p of visible(); track p.id) {
                  <tr class="transition-colors hover:bg-[#faf4f6]">
                    <td>
                      <button
                        type="button"
                        (click)="selectedId.set(p.id)"
                        class="cursor-pointer text-left text-[#6B1D2F] underline decoration-[#b88a96] underline-offset-4 hover:decoration-[#6B1D2F]"
                      >
                        <div class="font-mono text-xs font-semibold">{{ p.uhid || p.id }}</div>
                        <div class="font-semibold">{{ p.name }}</div>
                      </button>
                      <div class="mt-0.5 text-xs text-slate-500">{{ p.age ? p.age + 'y · ' + p.sex : p.phone }}</div>
                    </td>
                    <td>
                      <div class="font-medium text-slate-800">{{ p.doctor || 'Assigned Consultant' }}</div>
                      <div class="mt-0.5 text-xs text-slate-500">{{ machineSummary(p) }}</div>
                    </td>
                    <td>
                      <app-clinical-status [status]="p.status" />
                    </td>
                    <td>
                      <div class="flex flex-wrap gap-1.5">
                        @for (sec of pendingSections(p); track sec) {
                          <span class="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {{ sec }}
                          </span>
                        }
                      </div>
                    </td>
                    <td class="whitespace-nowrap text-right">
                      <button
                        type="button"
                        (click)="selectedId.set(p.id)"
                        class="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D2F] px-3.5 text-xs font-semibold text-white transition hover:bg-[#521422]"
                      >
                        Fill Form
                        <app-icon name="arrow" className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (!visible().length) {
            <p class="p-8 text-center text-sm text-slate-600">
              {{ pendingRecords().length ? 'No pending patients match the selected filter.' : 'All active patient technician form sections are filled.' }}
            </p>
          }
          <p class="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            Showing {{ visible().length }} of {{ pendingRecords().length }} patients with unfilled technician sections
          </p>
        </section>
      </div>
    }
  `,
})
export class TechnicianPatientQueueComponent {
  readonly state = inject(DialysisStateService);
  readonly query = signal('');
  readonly sectionFilter = signal<'All' | 'Treatment & Equipment' | 'Pre-Use Verification' | 'Intradialytic Observations'>('All');
  readonly selectedId = signal('');

  readonly panelCls = PANEL_CLS;
  readonly inputCls = INPUT_CLS;

  readonly selectedPatient = computed(() => this.state.clinicalRecords().find(p => p.id === this.selectedId()));

  readonly pendingRecords = computed(() =>
    this.state.clinicalRecords().filter(p => p.status !== 'Completed' && pendingTechnicianFormSections(p).length > 0)
  );

  readonly kpiTiles = computed(() => {
    const records = this.pendingRecords();
    const countSec = (sec: string) => records.filter(p => pendingTechnicianFormSections(p).includes(sec)).length;
    return [
      { key: 'All' as const, label: 'All Pending Patients', count: records.length, icon: 'users', tone: 'text-[#6B1D2F]' },
      { key: 'Treatment & Equipment' as const, label: 'Equipment Pending', count: countSec('Treatment & Equipment'), icon: 'machine', tone: 'text-blue-700' },
      { key: 'Pre-Use Verification' as const, label: 'Pre-Use Verification', count: countSec('Pre-Use Verification'), icon: 'shield', tone: 'text-amber-700' },
      { key: 'Intradialytic Observations' as const, label: 'Intradialytic Pending', count: countSec('Intradialytic Observations'), icon: 'heart', tone: 'text-rose-700' },
    ];
  });

  readonly visible = computed(() => {
    const sec = this.sectionFilter();
    const q = this.query().trim().toLowerCase();
    return this.pendingRecords().filter(p => {
      if (sec !== 'All' && !pendingTechnicianFormSections(p).includes(sec)) return false;
      if (!q) return true;
      return `${p.name} ${p.id} ${p.uhid || ''} ${this.machineSummary(p)}`.toLowerCase().includes(q);
    });
  });

  pendingSections(p: ClinicalRecord): string[] {
    return pendingTechnicianFormSections(p);
  }

  machineSummary(p: ClinicalRecord): string {
    if (p.assignedMachineId) {
      return `HD-${String(p.assignedMachineId).padStart(2, '0')} · ${p.assignedShift || p.pool || 'Scheduled'}`;
    }
    return p.schedule || p.sessionId || 'Allocation pending';
  }

  toggleSectionFilter(key: 'All' | 'Treatment & Equipment' | 'Pre-Use Verification' | 'Intradialytic Observations'): void {
    this.sectionFilter.update(curr => (curr === key && key !== 'All' ? 'All' : key));
  }
}
