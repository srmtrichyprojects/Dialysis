import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  CLINICAL_SEEDS,
  CLINICAL_SHIFTS,
  ClinicalRecord,
  INPATIENT_ADMISSIONS,
  INPUT_CLS,
  IntakeSlot,
  Machine,
  NurseFormData,
  PANEL_CLS,
  PRIMARY_CLS,
  ShiftCode,
  createSessionId,
  freeSchedulingMachines,
  isInpatientRecord,
  nextSessionSequence,
  patientCriticalAlert,
  requiredClinicalReports,
  resolvePatientAssignment,
  submittedClinicalReports,
  validDemographics,
  validVitals,
  formatDateDDMMYYYY,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { ClinicalStatusComponent } from '../shared/badge.component';
import { CaseSheetA1A2FieldsComponent, createDefaultNurseForm } from '../shared/case-sheet-a1a2-fields.component';
import { CleanSchedulingCalendarComponent } from '../shared/clean-scheduling-calendar.component';
import { IconComponent } from '../shared/icon.component';
import { ClinicalPatientDetailComponent } from './clinical-patient-detail.component';

@Component({
  selector: 'app-clinical-intake',
  standalone: true,
  imports: [FormsModule, IconComponent, CleanSchedulingCalendarComponent, CaseSheetA1A2FieldsComponent],
  template: `
    <div class="space-y-5">
      <div role="tablist" aria-label="Booking pathway" [class]="toggleGroupCls + ' flex! h-11! w-full!'">
        @for (item of pathways; track item.key) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="pathway() === item.key"
            (click)="switchPathway(item.key)"
            [class]="(pathway() === item.key ? toggleActiveCls : toggleIdleCls) + ' flex-1 text-sm!'"
          >
            {{ item.label }}
          </button>
        }
      </div>

      <form class="space-y-5" (submit)="submit($event)">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div class="min-w-0 flex-1">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              {{ pathway() === 'IP' ? 'IPID' : 'UHID / IPID' }} *
              <input
                required
                name="identifier"
                [attr.aria-label]="pathway() === 'IP' ? 'IPID' : 'UHID / IPID'"
                [ngModel]="identifier()"
                (ngModelChange)="identifier.set($event); fetchedIdentifier.set(''); error.set(''); resetSlot()"
                (keydown.enter)="$event.preventDefault(); fetchPatient()"
                [class]="inputCls"
                [placeholder]="pathway() === 'IP' ? 'IP-2026-8941' : '2563-4410'"
              />
            </label>
          </div>
          <button type="button" [disabled]="!demoIdentifier()" (click)="fetchPatient()" [class]="primaryCls">Fetch</button>
        </div>

        @if (fetchedIdentifier() && !fetchedPatient()) {
          <p role="status" class="text-sm text-amber-900">No matching patient found. Check the identifier and pathway.</p>
        }

        @if (fetchedPatient(); as pat) {
          <section [class]="panelCls + ' p-4'">
            <h3 class="mb-3 font-semibold">Fetched Patient Details</h3>
            <dl class="grid gap-4 md:grid-cols-3">
              @for (item of fetchedSummary(pat); track item.label) {
                <div>
                  <dt class="text-sm text-slate-600">{{ item.label }}</dt>
                  <dd class="mt-1 text-sm font-semibold">{{ item.value }}</dd>
                </div>
              }
            </dl>
          </section>

          @if (!isEmergency()) {
            <div class="grid gap-4 md:grid-cols-2">
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Attender name *
                <input
                  required
                  name="attenderName"
                  [ngModel]="attenderName()"
                  (ngModelChange)="attenderName.set($event)"
                  [class]="inputCls"
                />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Attender mobile no. *
                <input
                  required
                  name="attender"
                  type="tel"
                  pattern="[0-9]{10}"
                  [ngModel]="attender()"
                  (ngModelChange)="attender.set($event)"
                  [class]="inputCls"
                />
              </label>
            </div>
            @if (isOpdPathway() && opdA1A2(); as a1a2) {
              <section class="space-y-3 rounded-2xl border border-[#e7d6dc] bg-white p-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 class="text-sm font-semibold text-slate-900">OPD Case Sheet Section (A1–A2)</h3>
                    <p class="text-xs text-slate-600">Identification, service enrollment &amp; baseline clinical profile (carried straight into the patient Case Sheet).</p>
                  </div>
                  <span class="rounded-full bg-[#f7edf0] px-2.5 py-1 text-xs font-semibold text-[#6B1D2F]">OPD Section</span>
                </div>
                <app-case-sheet-a1a2-fields
                  [data]="a1a2"
                  [editable]="true"
                  [compact]="true"
                  (patchChange)="patchOpdA1A2($event)"
                />
              </section>
            }
            <p class="rounded-lg bg-blue-50 p-4 text-sm text-blue-900">
              Forward for Doctor consultation. The Doctor enters the diagnosis and prescribes reports before screening review and clearance.
            </p>
          } @else {
            <app-clean-scheduling-calendar
              pool="Isolation Group S"
              [machines]="state.machines()"
              [bookings]="state.bookings()"
              [patientName]="pat.name"
              [defaultMachineId]="fetchedAssignment().machineId"
              [defaultShift]="fetchedAssignment().shift"
              [value]="slot()"
              (slotChange)="slot.set($event)"
            />
          }
        }

        @if (error()) {
          <p role="alert" class="text-sm text-red-800">{{ error() }}</p>
        }

        <button type="submit" [disabled]="!fetchedPatient() || (isEmergency() && (!slot().date || !slot().machine))" [class]="primaryCls">
          {{ isEmergency() ? 'Confirm Emergency Booking' : 'Submit for Doctor Consultation' }}
          <app-icon name="arrow" />
        </button>
      </form>
    </div>
  `,
})
export class ClinicalIntakeComponent {
  readonly state = inject(DialysisStateService);
  readonly submitted = output<{ record: ClinicalRecord; booking?: Booking }>();

  readonly pathway = signal<'OPD' | 'IP' | 'Emergency'>('OPD');
  readonly identifier = signal('');
  readonly fetchedIdentifier = signal('');
  readonly error = signal('');
  readonly slot = signal<IntakeSlot>({ date: '', shift: 'MR', machine: '' });
  readonly attenderName = signal('');
  readonly attender = signal('');
  readonly opdA1A2 = signal<NurseFormData | null>(null);

  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly pathways: { key: 'OPD' | 'IP' | 'Emergency'; label: string }[] = [
    { key: 'OPD', label: 'Outpatient (OPD)' },
    { key: 'IP', label: 'Inpatient (IP)' },
    { key: 'Emergency', label: 'Emergency / Acute' },
  ];

  demoIdentifier = () => this.identifier().trim().toUpperCase();
  isOpdPathway = () => this.pathway() === 'OPD';
  isEmergency = () => this.pathway() === 'Emergency';

  admissionMatch = computed(() =>
    INPATIENT_ADMISSIONS.find(
      p => p.id.toUpperCase() === this.demoIdentifier() || p.uhid === this.identifier().trim()
    )
  );

  fetchedAssignment = computed(() => {
    const p = this.fetchedPatient();
    return p ? resolvePatientAssignment(p, this.state.bookings()) : {};
  });

  fetchedPatient = computed<ClinicalRecord | undefined>(() => {
    const fId = this.fetchedIdentifier();
    const dId = this.demoIdentifier();
    if (!fId || fId !== dId) return undefined;

    const adm = this.admissionMatch();
    const existing =
      this.state.clinicalRecords().find(p => p.id.toUpperCase() === dId || p.uhid === this.identifier().trim()) ||
      (adm
        ? {
            ...CLINICAL_SEEDS[0],
            ...adm,
            phone: 'Not recorded',
            diagnosis: '',
            uploads: {},
            prescribed: [],
            criticalAlert: '',
            criticalAlertApplicable: false,
            complication: '',
          }
        : undefined);

    if (existing && (this.pathway() !== 'IP' || isInpatientRecord(existing))) return existing;

    return {
      ...CLINICAL_SEEDS[0],
      id: dId,
      uhid: dId,
      name: `Demo Patient · ${dId}`,
      age: 45,
      sex: 'F',
      blood: 'O+',
      phone: 'Not recorded',
      doctor: 'Dr. Meera Raman',
      pathway: this.pathway(),
      status: 'New Consultation',
      diagnosis: '',
      attenderName: '',
      attender: '',
      prescribed: [],
      customReports: [],
      uploads: {},
      vitals: null,
      vitalsSource: undefined,
      vitalsRecordedAt: undefined,
      screening: {},
      screeningReviewed: false,
      pool: '',
      schedule: '',
      sessionId: undefined,
      note: '',
      criticalAlert: '',
      criticalAlertApplicable: false,
      complication: '',
    };
  });

  switchPathway(next: 'OPD' | 'IP' | 'Emergency'): void {
    this.pathway.set(next);
    this.identifier.set('');
    this.fetchedIdentifier.set('');
    this.opdA1A2.set(null);
    this.error.set('');
    this.resetSlot();
  }

  resetSlot(): void {
    this.slot.set({ date: '', shift: 'MR', machine: '' });
  }

  patchOpdA1A2(patch: Partial<NurseFormData>): void {
    this.opdA1A2.update(curr => (curr ? { ...curr, ...patch } : curr));
  }

  fetchPatient(): void {
    if (!this.demoIdentifier()) {
      this.error.set('Enter a UHID / IPID first.');
      return;
    }
    this.fetchedIdentifier.set(this.demoIdentifier());
    this.error.set('');
    this.resetSlot();
    const pat = this.fetchedPatient();
    if (pat) {
      this.attenderName.set(pat.attenderName || '');
      this.attender.set(pat.attender || '');
      this.opdA1A2.set(createDefaultNurseForm(pat));
    } else {
      this.opdA1A2.set(null);
    }
  }

  fetchedSummary(pat: ClinicalRecord): { label: string; value: string }[] {
    const adm = this.admissionMatch();
    return [
      { label: 'UHID', value: pat.uhid || (isInpatientRecord(pat) ? adm?.uhid || 'Not recorded' : pat.id) },
      ...(isInpatientRecord(pat) ? [{ label: 'IPID', value: pat.id }] : []),
      { label: 'Name', value: pat.name },
      { label: 'Age / Sex', value: `${pat.age || 'Not recorded'}/${pat.sex}` },
      { label: 'Contact no.', value: pat.phone },
      { label: 'Doctor', value: pat.doctor || 'Not assigned' },
      { label: 'Current status', value: pat.status },
    ];
  }

  submit(event: Event): void {
    event.preventDefault();
    const patient = this.fetchedPatient();
    if (!patient) {
      this.error.set('Enter a UHID / IPID and select Fetch first.');
      return;
    }
    if (!validDemographics(patient)) {
      this.error.set('Age and sex must be recorded correctly before continuing. Ask the Doctor to complete the patient profile.');
      return;
    }
    const adm = this.admissionMatch();
    if (!this.isEmergency()) {
      if (!['New Consultation', 'Completed'].includes(patient.status)) {
        this.error.set(`This patient is already ${patient.status}. Open the existing profile instead of resetting the clinical workflow.`);
        return;
      }
      const now = new Date().toISOString();
      const opdForm = this.isOpdPathway() ? this.opdA1A2() : null;
      const savedNurseForm: NurseFormData | undefined = opdForm
        ? {
            ...opdForm,
            lastSavedAt: now,
            a1a2UpdatedBy: this.state.actorDisplay('OPD'),
            a1a2UpdatedAt: now,
          }
        : patient.nurseForm;

      this.submitted.emit({
        record: {
          ...patient,
          pathway: this.pathway() as 'OPD' | 'IP',
          uhid: patient.uhid || (isInpatientRecord(patient) ? adm?.uhid : patient.id),
          attenderName: this.attenderName().trim(),
          attender: this.attender().trim(),
          diagnosis: opdForm?.primaryRenalDiagnosis?.trim() || '',
          ...(savedNurseForm ? { nurseForm: savedNurseForm } : {}),
          vitals: null,
          vitalsSource: undefined,
          vitalsRecordedAt: undefined,
          status: 'New Consultation',
          prescribed: [],
          customReports: [],
          pool: '',
          note: '',
          schedule: '',
          sessionId: undefined,
          intakeAt: now,
          requestedAt: undefined,
          reportsSubmittedAt: undefined,
          clearedAt: undefined,
          scheduledAt: undefined,
          completedAt: undefined,
          prescriptionNote: '',
          screening: {},
          screeningReviewed: false,
          criticalAlert: '',
          criticalAlertApplicable: false,
          criticalAlertUpdatedAt: undefined,
          complication: '',
        },
      });
      return;
    }

    if (patient.status === 'In Session') {
      this.error.set('This patient already has an active treatment.');
      return;
    }
    if (!validVitals(patient.vitals)) {
      this.error.set('The Doctor must record complete emergency vitals before booking. Screening is not required.');
      return;
    }
    const pool = 'Isolation Group S';
    const s = this.slot();
    const machine = freeSchedulingMachines(pool, this.state.machines(), this.state.bookings(), patient.name, s.date, s.shift).find(
      m => m.id === Number(s.machine)
    );
    if (!machine) {
      this.error.set('Choose an available session on a ready emergency machine. No booking has been made.');
      return;
    }
    const shiftObj = CLINICAL_SHIFTS.find(sh => sh.code === s.shift)!;
    const booking: Booking = {
      id: createSessionId(patient.uhid || patient.id, machine, s.date, shiftObj.code, nextSessionSequence(this.state.bookings())),
      patient: patient.name,
      date: s.date,
      shift: shiftObj.code,
      machine: machine.id,
      status: 'Confirmed',
    };
    this.submitted.emit({
      record: {
        ...patient,
        pathway: 'Emergency',
        status: 'Scheduled',
        intakeAt: patient.intakeAt || new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        completedAt: undefined,
        sessionId: booking.id,
        assignedMachineId: machine.id,
        assignedShift: shiftObj.code as ShiftCode,
        pool,
        screening: {},
        screeningReviewed: false,
        note: 'Emergency booking: no screening required. Allocated to Isolation Group S.',
        schedule: `${formatDateDDMMYYYY(s.date)} · ${shiftObj.range} · HD-${String(machine.id).padStart(2, '0')} · Bay ${machine.bay} · ${pool}`,
      },
      booking,
    });
  }
}

@Component({
  selector: 'app-opd-action-table',
  standalone: true,
  imports: [ClinicalStatusComponent],
  template: `
    <div class="overflow-x-auto">
      <table
        class="w-full min-w-[900px] border-separate border-spacing-0 text-center text-sm [&_thead]:bg-[#f8f5f7] [&_th]:border-b [&_th]:border-[#e9e3e7] [&_th]:py-4 [&_th]:text-xs [&_th]:font-semibold [&_th]:tracking-[0.035em] [&_th]:text-slate-600 [&_td]:py-4 [&_td]:break-words [&_tbody_tr]:transition-colors [&_tbody_tr:not([class*='bg-']):nth-child(even)]:bg-[#fcfbfc] [&_tbody_tr:not([class*='bg-']):hover]:bg-[#faf4f6]"
        [class.min-w-[1060px]]="showFormStatus()"
      >
        <caption class="sr-only">OPD patient actions, contacts, Doctor assignment, and clinical alerts</caption>
        <thead class="bg-slate-50 text-xs text-slate-600">
          <tr>
            @for (h of headers(); track h) {
              <th scope="col" class="px-2 py-3 text-center font-medium">{{ h }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (p of records(); track p.id) {
            <tr
              [class]="
                'border-t align-middle ' +
                (hasConcern(p)
                  ? 'border-red-600 bg-red-100 text-red-950'
                  : showFormStatus() && p.nurseForm?.flagged
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-slate-100')
              "
            >
              <td [class]="'px-2 py-3 ' + (showFormStatus() && p.nurseForm?.flagged ? 'border-l-4 border-l-amber-500' : '')">
                <a
                  [href]="'#patient-' + p.id"
                  [attr.aria-label]="'View ' + p.name + ', ' + p.id"
                  (click)="$event.preventDefault(); $event.stopPropagation(); openPatient.emit(p.id)"
                  class="inline-flex min-h-11 flex-col items-center justify-center gap-1 rounded text-[#6B1D2F] underline decoration-[#b88a96] underline-offset-4 hover:decoration-[#6B1D2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                >
                  <span class="font-mono">{{ p.id }}</span>
                  <span class="font-semibold">{{ p.name }}</span>
                </a>
                @if (showFormStatus() && p.nurseForm?.flagged) {
                  <div
                    class="mx-auto mt-1.5 flex max-w-44 items-start gap-1.5 rounded-xl border border-amber-200 bg-linear-to-r from-amber-50 to-orange-50/80 px-2.5 py-1.5 text-left shadow-xs"
                    [attr.title]="p.nurseForm?.flagComment || 'Flagged reminder'"
                  >
                    <svg viewBox="0 0 24 24" class="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true">
                      <path d="M5 3v18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                      <path
                        d="M6 4.5h12.2a1 1 0 0 1 .8 1.6l-2.3 3.1a1 1 0 0 0 0 1.2l2.3 3.1a1 1 0 0 1-.8 1.6H6z"
                        fill="currentColor"
                        fill-opacity="0.28"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <span class="line-clamp-2 break-words text-[11px] font-medium leading-4 text-amber-950">
                      {{ p.nurseForm?.flagComment || 'Reminder set' }}
                    </span>
                  </div>
                }
              </td>
              <td class="px-2 py-3">{{ p.age ? p.age + '/' + shortSex(p.sex) : '—' }}</td>
              <td class="px-2 py-3 text-slate-700">{{ p.phone || 'Not recorded' }}</td>
              <td class="px-2 py-3">
                <p class="font-medium">{{ p.attenderName || 'Not recorded' }}</p>
                <p class="mt-1 whitespace-nowrap text-sm text-slate-600">{{ p.attender || 'Not recorded' }}</p>
              </td>
              <td class="px-2 py-3 font-medium text-slate-700">{{ p.doctor || seedDoctor(p) || 'Not assigned' }}</td>
              <td class="px-2 py-3">
                <span class="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-slate-100 px-2 font-semibold text-slate-700">
                  {{ reqCount(p) }}
                </span>
              </td>
              <td class="px-2 py-3">
                <span class="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-emerald-50 px-2 font-semibold text-emerald-800">
                  {{ subCount(p) }}
                </span>
              </td>
              <td class="px-2 py-3"><app-clinical-status [status]="p.status" /></td>
              @if (showFormStatus()) {
                <td class="px-2 py-3">
                  <span
                    [class]="
                      'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ' +
                      (p.nurseForm?.status === 'submitted'
                        ? 'bg-emerald-50 text-emerald-800'
                        : p.nurseForm?.lastSavedAt
                          ? 'bg-amber-50 text-amber-900'
                          : 'bg-slate-100 text-slate-700')
                    "
                  >
                    {{ p.nurseForm?.status === 'submitted' ? 'Submitted' : p.nurseForm?.lastSavedAt ? 'Saved' : 'Not Started' }}
                  </span>
                </td>
              }
              <td class="max-w-56 px-2 py-3 text-slate-700">{{ p.complication || seedComplication(p) || 'Not recorded' }}</td>
              <td class="max-w-64 whitespace-pre-wrap px-2 py-3 text-slate-700">{{ criticalAlert(p) || 'No critical alerts' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class OpdActionTableComponent {
  readonly records = input.required<ClinicalRecord[]>();
  readonly showFormStatus = input<boolean>(false);
  readonly openPatient = output<string>();

  readonly headers = computed(() => {
    const cols = [
      'UHID / NAME',
      'AGE / GENDER',
      'PHONE NUMBER',
      'ATTENDER NAME / NO.',
      'DOCTOR',
      'REQUIRED REPORTS',
      'SUBMITTED REPORTS',
      'STATUS',
    ];
    if (this.showFormStatus()) {
      cols.push('FORM STATUS');
    }
    cols.push('COMPLICATION', 'CRITICAL ALERT');
    return cols;
  });

  shortSex = (s: string) => (s === 'Male' ? 'M' : s === 'Female' ? 'F' : s === 'Other' ? 'O' : s);
  seedDoctor = (p: ClinicalRecord) => CLINICAL_SEEDS.find(s => s.id === p.id)?.doctor;
  seedComplication = (p: ClinicalRecord) => CLINICAL_SEEDS.find(s => s.id === p.id)?.complication;
  reqCount = (p: ClinicalRecord) => requiredClinicalReports(p).length;
  subCount = (p: ClinicalRecord) => submittedClinicalReports(p);
  criticalAlert = (p: ClinicalRecord) => patientCriticalAlert(p);
  hasConcern = (p: ClinicalRecord) => Boolean(patientCriticalAlert(p) || p.complication?.trim());
}

interface StatusGroupTileDef {
  key: string;
  label: string;
  statuses: ClinicalRecord['status'][];
  icon: string;
  tone: string;
}

const COMBINED_STATUS_GROUPS: StatusGroupTileDef[] = [
  { key: 'Scheduled/Pending Schedule', label: 'Scheduled / Pending Schedule', statuses: ['Scheduled', 'Pending Schedule'], icon: 'calendar', tone: 'text-blue-700' },
  { key: 'In Session', label: 'In Session', statuses: ['In Session'], icon: 'machine', tone: 'text-indigo-700' },
  { key: 'Reports Uploaded/Awaiting Reports', label: 'Reports Uploaded / Awaiting Reports', statuses: ['Reports Uploaded', 'Awaiting Reports'], icon: 'check', tone: 'text-emerald-700' },
  { key: 'New Consultation', label: 'New Consultation', statuses: ['New Consultation'], icon: 'log', tone: 'text-amber-700' },
  { key: 'Completed', label: 'Completed', statuses: ['Completed'], icon: 'check', tone: 'text-slate-700' },
];

const ALL_PATIENT_TILE_GROUPS = COMBINED_STATUS_GROUPS.filter(g =>
  ['Scheduled/Pending Schedule', 'Reports Uploaded/Awaiting Reports', 'New Consultation'].includes(g.key)
);

function buildGroupTiles(
  records: ClinicalRecord[],
  groups: StatusGroupTileDef[],
  omitZero = false
): { key: string; label: string; count: string | number; icon: string; tone: string }[] {
  const tiles: { key: string; label: string; count: string | number; icon: string; tone: string }[] = [];
  for (const group of groups) {
    const counts = group.statuses.map(status => records.filter(p => p.status === status).length);
    if (omitZero && !counts.some(c => c > 0)) continue;
    tiles.push({
      key: group.key,
      label: group.label,
      count: counts.length > 1 ? counts.join('/') : counts[0],
      icon: group.icon,
      tone: group.tone,
    });
  }
  return tiles;
}

function matchesStatusGroup(record: ClinicalRecord, filterKey: string, groups: StatusGroupTileDef[]): boolean {
  if (filterKey === 'All') return true;
  const group = groups.find(g => g.key === filterKey);
  return group ? group.statuses.includes(record.status) : record.status === filterKey;
}

@Component({
  selector: 'app-clinical-worklist',
  standalone: true,
  imports: [IconComponent, ClinicalStatusComponent, OpdActionTableComponent, ClinicalPatientDetailComponent],
  template: `
    @if (selectedPatient(); as pat) {
      <app-clinical-patient-detail
        [patient]="pat"
        [role]="worklistRole()"
        [machines]="state.machines()"
        [bookings]="state.bookings()"
        (updateRecord)="state.updateClinical($event)"
        (reserve)="state.reserveSlot($event.record, $event.booking)"
        (back)="selectedId.set('')"
      />
    } @else {
      <div class="space-y-5">
        @if (!directory()) {
          <div [class]="'grid gap-3 ' + (isNurse() ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3')">
            @for (st of stats(); track st.label) {
              <button
                type="button"
                [disabled]="!isNurse()"
                [attr.aria-pressed]="isNurse() ? filter() === st.label : null"
                (click)="filter.set(st.label)"
                [class]="
                  panelCls +
                  ' min-h-32 p-5 text-left enabled:hover:-translate-y-0.5 enabled:hover:border-[#d7bcc6] enabled:hover:shadow-elevated motion-reduce:transform-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] ' +
                  (isNurse() ? 'cursor-pointer ' : '') +
                  (isNurse() && filter() === st.label ? 'border-[#6B1D2F] ring-1 ring-[#6B1D2F]' : '')
                "
              >
                <span class="flex items-center justify-between gap-3">
                  <span class="text-sm font-medium text-slate-600">{{ st.label }}</span>
                  <app-icon [name]="st.icon" className="h-5 w-5 text-[#6B1D2F]" />
                </span>
                <strong class="mt-3 block text-3xl">{{ st.count }}</strong>
              </button>
            }
          </div>
        }

        <div [class]="isNurse() ? 'flex flex-wrap items-center justify-end gap-3' : 'sr-only'">
          <h2 class="sr-only">
            {{ directory() ? 'Patient Profiles' : 'Patient records' }}
          </h2>
          @if (isNurse()) {
            <button type="button" [class]="btnCls" (click)="state.openQueries()">
              <app-icon name="log" className="h-4 w-4" />Send Query
            </button>
            <button type="button" [class]="primaryCls" (click)="createBooking.emit()">
              <app-icon name="plus" />Create New Booking
            </button>
          }
        </div>

        <section [class]="panelCls + ' overflow-hidden'">
          <div class="border-b border-slate-200 px-5 py-4">
            <h3 class="font-semibold">{{ directory() ? 'All patient records' : isNurse() ? filter() : 'Clinical review queue' }}</h3>
          </div>

          @if (isNurse()) {
            <app-opd-action-table [records]="visible()" (openPatient)="selectedId.set($event)" />
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full min-w-[880px] table-fixed border-separate border-spacing-0 text-center text-sm [&_thead]:bg-[#f8f5f7] [&_th]:border-b [&_th]:border-[#e9e3e7] [&_th]:py-4 [&_th]:text-xs [&_th]:font-semibold [&_th]:tracking-[0.035em] [&_th]:text-slate-600 [&_td]:py-4 [&_td]:break-words [&_th]:break-words [&_tbody_tr]:transition-colors [&_tbody_tr:not([class*='bg-']):nth-child(even)]:bg-[#fcfbfc] [&_tbody_tr:not([class*='bg-']):hover]:bg-[#faf4f6]">
                <caption class="sr-only">Doctor patient clinical workflow</caption>
                <thead class="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    @for (h of doctorHeaders; track h) {
                      <th scope="col" class="px-2 py-3 text-center font-medium">{{ h }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (p of visible(); track p.id) {
                    <tr [class]="'border-t align-middle ' + (hasConcern(p) ? 'border-red-600 bg-red-100 text-red-950' : 'border-slate-100')">
                      <td class="px-2 py-3">
                        <a
                          [href]="'#patient-' + p.id"
                          (click)="$event.preventDefault(); selectedId.set(p.id)"
                          class="inline-flex min-h-11 flex-col justify-center rounded text-[#6B1D2F] underline decoration-[#b88a96] underline-offset-4 hover:decoration-[#6B1D2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                        >
                          <span class="font-semibold">{{ p.name }}</span>
                          <span class="mt-1 font-mono text-sm">{{ p.id }}</span>
                        </a>
                      </td>
                      <td class="px-2 py-3">{{ p.age }}/{{ p.sex }}</td>
                      <td class="px-2 py-3 font-semibold">{{ reqCount(p) }}</td>
                      <td class="px-2 py-3 font-semibold text-emerald-800">{{ subCount(p) }}</td>
                      <td class="px-2 py-3"><app-clinical-status [status]="p.status" /></td>
                      <td class="max-w-56 whitespace-pre-wrap px-4 py-4">{{ criticalAlert(p) || 'None' }}</td>
                      <td class="max-w-56 whitespace-pre-wrap px-4 py-4">{{ p.complication || 'None' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (!visible().length) {
            <p class="p-8 text-center text-sm text-slate-600">No patients in this queue.</p>
          }
        </section>
      </div>
    }
  `,
})
export class ClinicalWorklistComponent {
  readonly state = inject(DialysisStateService);
  readonly worklistRole = input.required<'OPD' | 'Doctor'>();
  readonly directory = input<boolean>(false);
  readonly createBooking = output<void>();

  readonly selectedId = signal('');
  readonly filter = signal('All Actions');

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly doctorHeaders = [
    'PATIENT NAME AND ID',
    'AGE / SEX',
    'PRESCRIBED REPORTS',
    'SUBMITTED REPORTS',
    'STATUS',
    'CRITICAL ALERTS',
    'COMPLICATIONS',
  ];

  isNurse = () => this.worklistRole() === 'OPD';
  selectedPatient = computed(() => this.state.clinicalRecords().find(p => p.id === this.selectedId()));

  actionRows = computed(() =>
    this.state.clinicalRecords().filter(p => p.status === 'Awaiting Reports' || p.status === 'Pending Schedule')
  );
  doctorRows = computed(() =>
    this.state.clinicalRecords().filter(p => ['Awaiting Reports', 'New Consultation', 'Reports Uploaded'].includes(p.status))
  );

  visible = computed(() => {
    if (this.directory()) return this.state.clinicalRecords();
    if (this.isNurse()) {
      const f = this.filter();
      if (f === 'All Actions' || f === 'Pending Schedule / Awaiting Reports') {
        return this.actionRows();
      }
      return this.actionRows().filter(p => p.status === f);
    }
    return this.doctorRows();
  });

  stats = computed<{ label: string; count: string | number; icon: string }[]>(() => {
    if (this.isNurse()) {
      const rows = this.actionRows();
      const pending = rows.filter(p => p.status === 'Pending Schedule').length;
      const awaiting = rows.filter(p => p.status === 'Awaiting Reports').length;
      return [
        { label: 'All Actions', count: rows.length, icon: 'log' },
        { label: 'Pending Schedule / Awaiting Reports', count: `${pending}/${awaiting}`, icon: 'calendar' },
      ];
    }
    const rows = this.doctorRows();
    const uploaded = rows.filter(p => p.status === 'Reports Uploaded').length;
    const awaiting = rows.filter(p => p.status === 'Awaiting Reports').length;
    return [
      { label: 'Total Assigned', count: rows.length, icon: 'users' },
      { label: 'Reports Uploaded / Awaiting Reports', count: `${uploaded}/${awaiting}`, icon: 'upload' },
      { label: 'New Consultation', count: rows.filter(p => p.status === 'New Consultation').length, icon: 'heart' },
    ];
  });

  reqCount = (p: ClinicalRecord) => requiredClinicalReports(p).length;
  subCount = (p: ClinicalRecord) => submittedClinicalReports(p);
  criticalAlert = (p: ClinicalRecord) => patientCriticalAlert(p);
  hasConcern = (p: ClinicalRecord) => Boolean(patientCriticalAlert(p) || p.complication?.trim());
}

@Component({
  selector: 'app-nurse-all-patients',
  standalone: true,
  imports: [FormsModule, IconComponent, OpdActionTableComponent, ClinicalPatientDetailComponent],
  template: `
    @if (selectedPatient(); as pat) {
      <app-clinical-patient-detail
        [patient]="pat"
        [role]="detailRole()"
        [machines]="state.machines()"
        [bookings]="state.bookings()"
        (updateRecord)="state.updateClinical($event)"
        (reserve)="state.reserveSlot($event.record, $event.booking)"
        (back)="selectedId.set('')"
      />
    } @else {
      <div class="space-y-4">
        <div aria-label="Patient status summaries" class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          @for (item of tileSummaries(); track item.key) {
            <button
              type="button"
              [attr.aria-pressed]="statusFilter() === item.key"
              (click)="toggleFilter(item.key)"
              [class]="
                panelCls +
                ' flex min-h-32 flex-col justify-between gap-4 p-4 text-left focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer ' +
                (statusFilter() === item.key ? 'border-[#6B1D2F] ring-1 ring-[#6B1D2F]' : '')
              "
            >
              <span class="flex justify-between gap-2">
                <span class="text-sm font-medium text-slate-600">{{ item.label }}</span>
                <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 ' + item.tone">
                  <app-icon [name]="item.icon" className="h-4 w-4" />
                </span>
              </span>
              <span class="text-2xl font-semibold">{{ item.count }}</span>
            </button>
          }
        </div>

        <section [class]="panelCls + ' overflow-hidden'">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <h2 class="font-semibold">Complete patient &amp; dialysis register</h2>
            <div class="flex flex-wrap gap-2">
              <input
                aria-label="Search all patients"
                placeholder="Search patient name or ID..."
                [class]="inputCls + ' md:w-64'"
                [ngModel]="query()"
                (ngModelChange)="query.set($event)"
              />
              <select
                aria-label="Filter patients by status"
                [class]="inputCls + ' md:w-auto'"
                [ngModel]="statusFilter()"
                (ngModelChange)="statusFilter.set($event)"
              >
                <option value="All">All statuses</option>
                <option value="Scheduled/Pending Schedule">Scheduled / Pending Schedule</option>
                <option value="Reports Uploaded/Awaiting Reports">Reports Uploaded / Awaiting Reports</option>
                @for (item of summaries; track item.status) {
                  <option [value]="item.status">{{ item.status }}</option>
                }
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <app-opd-action-table [records]="visible()" (openPatient)="selectedId.set($event)" />

          @if (!visible().length) {
            <p class="p-8 text-center text-sm text-slate-600">No patient records match the selected filters.</p>
          }
          <p class="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            Showing {{ visible().length }} of {{ state.clinicalRecords().length }} patient records
          </p>
        </section>
      </div>
    }
  `,
})
export class NurseAllPatientsComponent {
  readonly state = inject(DialysisStateService);
  readonly query = signal('');
  readonly statusFilter = signal('All');
  readonly selectedId = signal('');

  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly inputCls = INPUT_CLS;

  readonly summaries = [
    { status: 'Scheduled', icon: 'calendar', tone: 'text-blue-700' },
    { status: 'Pending Schedule', icon: 'clock', tone: 'text-purple-700' },
    { status: 'Reports Uploaded', icon: 'check', tone: 'text-emerald-700' },
    { status: 'Awaiting Reports', icon: 'shield', tone: 'text-red-700' },
    { status: 'New Consultation', icon: 'log', tone: 'text-amber-700' },
  ];

  readonly tileSummaries = computed(() =>
    buildGroupTiles(this.state.clinicalRecords(), ALL_PATIENT_TILE_GROUPS)
  );

  selectedPatient = computed(() => this.state.clinicalRecords().find(p => p.id === this.selectedId()));

  visible = computed(() => {
    const f = this.statusFilter();
    const q = this.query().toLowerCase();
    return this.state
      .clinicalRecords()
      .filter(p => matchesStatusGroup(p, f, ALL_PATIENT_TILE_GROUPS) && `${p.name} ${p.id} ${p.uhid || ''}`.toLowerCase().includes(q));
  });

  detailRole = () => (this.state.role() === 'Nurse' ? 'Nurse' : 'OPD');

  toggleFilter(status: string): void {
    this.statusFilter.update(curr => (curr === status ? 'All' : status));
  }
}

@Component({
  selector: 'app-nurse-patient-queue',
  standalone: true,
  imports: [FormsModule, IconComponent, OpdActionTableComponent, ClinicalPatientDetailComponent],
  template: `
    @if (selectedPatient(); as pat) {
      <app-clinical-patient-detail
        [patient]="pat"
        role="Nurse"
        [machines]="state.machines()"
        [bookings]="state.bookings()"
        (updateRecord)="state.updateClinical($event)"
        (reserve)="state.reserveSlot($event.record, $event.booking)"
        (back)="selectedId.set('')"
      />
    } @else {
      <div class="space-y-4">
        <div aria-label="Pending form status summaries" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          @for (tile of statusTiles(); track tile.key) {
            <button
              type="button"
              [attr.aria-pressed]="statusFilter() === tile.key"
              (click)="toggleStatusFilter(tile.key)"
              [class]="
                panelCls +
                ' flex min-h-28 flex-col justify-between gap-3 p-4 text-left focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer ' +
                (statusFilter() === tile.key ? 'border-[#6B1D2F] bg-[#fcf6f8] ring-1 ring-[#6B1D2F]' : '')
              "
            >
              <span class="flex justify-between gap-2">
                <span class="text-sm font-medium text-slate-600">{{ tile.label }}</span>
                <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 ' + tile.tone">
                  <app-icon [name]="tile.icon" className="h-4 w-4" />
                </span>
              </span>
              <span class="text-2xl font-semibold">{{ tile.count }}</span>
            </button>
          }
        </div>

        <section [class]="panelCls + ' overflow-hidden'">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div class="flex flex-wrap items-center gap-3">
              <h2 class="font-semibold">Pending Nursing Form Queue</h2>
              <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
                {{ visible().length }} {{ visible().length === 1 ? 'patient' : 'patients' }}
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              <input
                aria-label="Search nurse patient queue"
                placeholder="Search patient name or ID..."
                [class]="inputCls + ' md:w-64'"
                [ngModel]="query()"
                (ngModelChange)="query.set($event)"
              />
            </div>
          </div>

          <app-opd-action-table [records]="visible()" [showFormStatus]="true" (openPatient)="selectedId.set($event)" />

          @if (!visible().length) {
            <p class="p-8 text-center text-sm text-slate-600">
              {{ pendingRecords().length ? 'No pending-form patients match the selected filter.' : 'All patient nursing forms have been submitted.' }}
            </p>
          }
          <p class="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            Showing {{ visible().length }} of {{ pendingRecords().length }} patients with incomplete nursing forms
          </p>
        </section>
      </div>
    }
  `,
})
export class NursePatientQueueComponent {
  readonly state = inject(DialysisStateService);
  readonly query = signal('');
  readonly statusFilter = signal('All');
  readonly selectedId = signal('');

  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly inputCls = INPUT_CLS;

  readonly selectedPatient = computed(() => this.state.clinicalRecords().find(p => p.id === this.selectedId()));

  readonly pendingRecords = computed(() =>
    this.state.clinicalRecords().filter(p => p.nurseForm?.status !== 'submitted')
  );

  readonly statusTiles = computed(() => {
    const pending = this.pendingRecords();
    return [
      { key: 'All', label: 'All Pending', count: pending.length as string | number, icon: 'users', tone: 'text-[#6B1D2F]' },
      ...buildGroupTiles(pending, COMBINED_STATUS_GROUPS, true),
    ];
  });

  readonly visible = computed(() => {
    const f = this.statusFilter();
    const q = this.query().toLowerCase();
    return this.pendingRecords().filter(
      p => matchesStatusGroup(p, f, COMBINED_STATUS_GROUPS) && `${p.name} ${p.id} ${p.uhid || ''}`.toLowerCase().includes(q)
    );
  });

  toggleStatusFilter(key: string): void {
    if (key === 'All') {
      this.statusFilter.set('All');
      return;
    }
    this.statusFilter.update(curr => (curr === key ? 'All' : key));
  }
}
