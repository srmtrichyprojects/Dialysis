import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  FLEET,
  GREEN_CLS,
  INPUT_CLS,
  MACHINE_GROUP_NAMES,
  Machine,
  PANEL_CLS,
  PATIENTS,
  PATIENT_PROFILES,
  PRIMARY_CLS,
  PatientProfile,
  PatientTimelineSelection,
  TONES,
  VERIFICATION_SEEDS,
  WeeklyCleaningPhoto,
  calendarAvailability,
  calendarAvailabilityTone,
  categoryForPool,
  createSessionId,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  localDateKey,
  machinePoolName,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
} from '../../models/dialysis.models';

function demoCalendarBookings(month: Date, machines: Machine[]): Booking[] {
  return [
    { day: 6, shifts: ['MR', 'AF'] },
    { day: 12, shifts: ['MR', 'AF', 'EV'] },
    { day: 20, shifts: ['MR', 'AF'] },
    { day: 26, shifts: ['MR', 'AF', 'EV'] },
  ].flatMap(({ day, shifts }) => {
    const date = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return machines.flatMap(machine =>
      shifts.map(shift => ({
        id: `DEMO-${date}-HD${String(machine.id).padStart(2, '0')}-${shift}`,
        date,
        shift,
        machine: machine.id,
        patient: `Demo Patient · HD-${String(machine.id).padStart(2, '0')} · ${shift}`,
        status: 'Confirmed' as const,
      }))
    );
  });
}
import { DialysisStateService } from '../../services/dialysis-state.service';
import { BadgeComponent } from '../shared/badge.component';
import { MonthYearSelectorsComponent } from '../shared/clean-scheduling-calendar.component';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';
import { PhotoProofComponent } from '../shared/photo-proof.component';

export interface TimelineStage {
  title: string;
  detail: string;
  time: string;
}

@Component({
  selector: 'app-timeline-steps',
  standalone: true,
  imports: [IconComponent],
  template: `
    <ol class="mt-5">
      @for (stage of stages(); track stage.title; let i = $index) {
        @let done = i < completed();
        @let active = i === current();
        <li class="relative grid grid-cols-[28px_1fr] gap-3 pb-5 last:pb-0">
          @if (i < stages().length - 1) {
            <span
              class="absolute left-[13px] top-7 h-[calc(100%-12px)] w-px"
              [class.bg-emerald-300]="done"
              [class.bg-slate-200]="!done"
            ></span>
          }
          <span
            class="relative z-10 flex h-7 w-7 items-center justify-center rounded-full border"
            [class.border-emerald-600]="done"
            [class.bg-emerald-600]="done"
            [class.text-white]="done || active"
            [class.border-[#6B1D2F]]="!done && active"
            [class.bg-[#6B1D2F]]="!done && active"
            [class.border-slate-300]="!done && !active"
            [class.bg-white]="!done && !active"
            [class.text-slate-400]="!done && !active"
          >
            @if (done) {
              <app-icon name="check" className="h-3.5 w-3.5" />
            } @else {
              <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
            }
          </span>
          <div
            class="rounded-lg border p-3"
            [class.border-[#d7aeb9]]="active"
            [class.bg-[#fbf5f7]]="active"
            [class.border-slate-200]="!active"
            [class.bg-white]="!active && done"
            [class.bg-slate-50]="!active && !done"
          >
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold">{{ stage.title }}</h3>
                <p class="mt-1 text-xs leading-5 text-slate-600">{{ stage.detail }}</p>
              </div>
              <time
                class="whitespace-nowrap text-xs font-medium"
                [class.text-[#6B1D2F]]="active"
                [class.text-slate-600]="!active"
              >
                {{ done || active ? stage.time : 'Not yet started' }}
              </time>
            </div>
          </div>
        </li>
      }
    </ol>
  `,
})
export class TimelineStepsComponent {
  readonly stages = input.required<TimelineStage[]>();
  readonly completed = input.required<number>();
  readonly current = input.required<number>();
}

@Component({
  selector: 'app-patient-timeline',
  standalone: true,
  imports: [TimelineStepsComponent],
  template: `
    <div>
      <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div>
          <h3 class="font-semibold">{{ patient().name }}</h3>
          <p class="mt-1 font-mono text-xs text-slate-600">{{ patient().id }}</p>
        </div>
        <span [class]="'rounded-full border px-2.5 py-1 text-xs font-semibold ' + badgeClass()">
          {{ normalizedStatus() }}
        </span>
      </div>
      <app-timeline-steps [stages]="stages()" [completed]="progress()" [current]="current()" />
    </div>
  `,
})
export class PatientTimelineComponent {
  readonly patient = input.required<PatientTimelineSelection>();

  readonly normalizedStatus = computed(() =>
    this.patient().status === 'Missing Docs' ? 'Attention Required' : this.patient().status
  );

  readonly progress = computed(() => {
    const s = this.normalizedStatus();
    return s === 'Completed' ? 5 : s === 'In Session' ? 4 : s === 'Upcoming' ? 3 : s === 'Attention Required' ? 1 : 0;
  });

  readonly current = computed(() => (this.normalizedStatus() === 'Completed' ? -1 : Math.min(this.progress(), 4)));

  readonly badgeClass = computed(() => {
    const s = this.normalizedStatus();
    return s === 'Completed'
      ? TONES.READY
      : s === 'In Session'
        ? TONES['IN-SESSION']
        : s === 'Attention Required'
          ? TONES['PENDING VERIFICATION']
          : s === 'Draft'
            ? TONES.MAINTENANCE
            : 'border-blue-200 bg-blue-50 text-blue-800';
  });

  readonly stages = computed<TimelineStage[]>(() => [
    { title: 'Patient intake created', detail: 'Identity and dialysis pathway recorded.', time: '24 Nov 2025 · 09:12 AM' },
    {
      title: 'Reports and screening reviewed',
      detail:
        this.normalizedStatus() === 'Attention Required'
          ? 'Required reports are still pending.'
          : 'Required reports and viral screening checked.',
      time: '24 Nov 2025 · 11:35 AM',
    },
    { title: 'Clinical clearance & allocation', detail: 'Eligible machine pool and treatment slot confirmed.', time: '25 Nov 2025 · 10:20 AM' },
    {
      title: 'Dialysis treatment',
      detail:
        this.normalizedStatus() === 'Upcoming'
          ? 'Confirmed treatment start time and machine assignment.'
          : 'Patient connected and treatment monitoring initiated.',
      time: '26 Nov 2025 · 07:08 AM',
    },
    { title: 'Treatment completed', detail: 'Post-HD assessment recorded and session closed.', time: '26 Nov 2025 · 11:06 AM' },
  ]);
}

@Component({
  selector: 'app-additional-report-request',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <form
      id="additional-report-options"
      class="border-b border-slate-200 bg-[#fbf7f8] p-4 md:p-5"
      (ngSubmit)="submit()"
    >
      <div class="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 class="font-semibold">Request additional reports</h3>
          <p class="mt-1 text-sm text-slate-600">Select the documents required for {{ patient().name }}.</p>
        </div>
        <button type="button" aria-label="Close additional report options" [class]="btnCls + ' px-3'" (click)="close.emit()">
          <app-icon name="close" />
        </button>
      </div>
      <fieldset>
        <legend class="sr-only">Required reports</legend>
        <div class="grid gap-2 md:grid-cols-2">
          @for (option of options; track option) {
            <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
              <input
                type="checkbox"
                [checked]="chosen().includes(option)"
                (change)="toggleOption(option, $any($event.target).checked)"
                class="h-4 w-4 accent-[#6B1D2F]"
              />
              {{ option }}
            </label>
          }
        </div>
        <label class="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            [ngModel]="otherEnabled()"
            name="otherEnabled"
            (ngModelChange)="otherEnabled.set($event); success.set(false)"
            class="h-4 w-4 accent-[#6B1D2F]"
          />
          Other
        </label>
        @if (otherEnabled()) {
          <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
            Required document
            <input
              required
              maxlength="200"
              name="otherDoc"
              [class]="inputCls"
              [ngModel]="other()"
              (ngModelChange)="other.set($event); success.set(false)"
              placeholder="Enter the report or document required"
            />
          </label>
        }
      </fieldset>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-xs text-slate-600">{{ selectedCount() }} reports selected</p>
        <button [disabled]="!valid() || success()" [class]="valid() && !success() ? primaryCls : btnCls">
          <app-icon name="check" />
          {{ success() ? 'Report request saved' : 'Save report request' }}
        </button>
      </div>
      @if (success()) {
        <p role="status" class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Additional report requirements saved for {{ patient().name }}.
        </p>
      }
    </form>
  `,
})
export class AdditionalReportRequestComponent {
  readonly patient = input.required<PatientProfile>();
  readonly close = output<void>();

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly options = ['Complete Blood Count (CBC)', 'Serum Potassium', 'HCV RNA PCR', 'HBsAg'];

  readonly chosen = signal<string[]>([]);
  readonly otherEnabled = signal(false);
  readonly other = signal('');
  readonly success = signal(false);
  private initializedFor = '';

  ngDoCheck(): void {
    const uhid = this.patient().uhid;
    if (this.initializedFor !== uhid) {
      this.initializedFor = uhid;
      try {
        const saved = JSON.parse(localStorage.getItem(`tsr-report-request-${uhid}`) || 'null') as {
          reports?: string[];
          other?: string;
        } | null;
        this.chosen.set(saved?.reports || []);
        this.otherEnabled.set(Boolean(saved?.other));
        this.other.set(saved?.other || '');
      } catch {
        this.chosen.set([]);
        this.otherEnabled.set(false);
        this.other.set('');
      }
      this.success.set(false);
    }
  }

  readonly valid = computed(
    () => (this.chosen().length > 0 || this.otherEnabled()) && (!this.otherEnabled() || Boolean(this.other().trim()))
  );

  readonly selectedCount = computed(
    () => this.chosen().length + (this.otherEnabled() && this.other().trim() ? 1 : 0)
  );

  toggleOption(option: string, checked: boolean): void {
    this.chosen.update(curr => (checked ? [...curr, option] : curr.filter(item => item !== option)));
    this.success.set(false);
  }

  submit(): void {
    if (!this.valid()) return;
    try {
      localStorage.setItem(
        `tsr-report-request-${this.patient().uhid}`,
        JSON.stringify({
          reports: this.chosen(),
          other: this.otherEnabled() ? this.other().trim() : '',
          date: new Date().toISOString(),
        })
      );
    } catch {
      // Ignore storage error
    }
    this.success.set(true);
  }
}

@Component({
  selector: 'app-doctor-calendar',
  standalone: true,
  imports: [FormsModule, MonthYearSelectorsComponent, IconComponent],
  template: `
    <div class="space-y-4">
      <section [class]="panelCls + ' mx-auto w-full max-w-3xl p-3 md:p-4'">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 class="font-semibold">Dialysis bookings calendar</h2></div>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">View only</span>
        </div>
        <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
          <app-month-year-selectors [value]="month()" (valueChange)="onMonthChange($event)" />
          <div class="flex flex-wrap-reverse items-end gap-3 [&>label:first-child]:order-2">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Pool
              <select
                aria-label="Filter calendar by machine category"
                [class]="inputCls + ' w-auto! max-w-full'"
                [ngModel]="pool()"
                (ngModelChange)="pool.set($event); machineFilter.set('All machines')"
              >
                <option value="All categories">All categories</option>
                @for (name of groupNames; track name) {
                  <option [value]="name">{{ name }}</option>
                }
              </select>
            </label>
            @if (pool() !== 'All categories') {
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Machine
                <select
                  aria-label="Filter calendar by specific machine"
                  [class]="inputCls + ' w-auto! max-w-full'"
                  [ngModel]="machineFilter()"
                  (ngModelChange)="machineFilter.set($event)"
                >
                  <option value="All machines">All machines</option>
                  @for (m of poolMachines(); track m.id) {
                    <option [value]="'' + m.id">HD-{{ pad(m.id) }} · Bay {{ m.bay }}</option>
                  }
                </select>
              </label>
            }
          </div>
        </div>
        <div class="mb-4 flex flex-wrap gap-4 text-xs text-slate-600">
          <span class="flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-emerald-500"></span>More than 50% available</span>
          <span class="flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-amber-500"></span>50% or less available</span>
          <span class="flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-red-500"></span>Fully booked</span>
        </div>
        <p class="mb-4 text-sm text-slate-600">
          Includes illustrative demo bookings on the 6th, 12th, 20th and 26th. These are preview-only and do not reserve treatment slots.
        </p>
        <div class="grid grid-cols-7 gap-1 md:gap-1.5">
          @for (d of weekdays; track d) {
            <span class="py-1 text-center text-xs text-slate-600">{{ d }}</span>
          }
          @for (b of blanks(); track b) {
            <div></div>
          }
          @for (cell of dayCells(); track cell.key) {
            <button
              type="button"
              [attr.aria-pressed]="selectedDate() === cell.key"
              aria-controls="doctor-date-bookings"
              [attr.aria-label]="cell.key + ', ' + cell.availability.available + ' of ' + cell.availability.total + ' machine sessions available'"
              (click)="selectedDate.set(cell.key)"
              [class]="
                'flex min-h-12 min-w-0 items-center justify-center rounded-lg border p-1.5 text-center focus-visible:ring-2 focus-visible:ring-[#6B1D2F] md:min-h-14 md:p-2 ' +
                cell.tone +
                (selectedDate() === cell.key ? ' ring-2 ring-[#6B1D2F] ring-offset-1' : '')
              "
            >
              <span class="text-sm font-semibold">{{ cell.day }}</span>
            </button>
          }
        </div>
      </section>

      <section id="doctor-date-bookings" [class]="panelCls + ' overflow-hidden'">
        <div aria-live="polite" class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div>
            <h2 class="font-semibold">{{ formattedSelectedDate() }}</h2>
            <p class="mt-1 text-sm text-slate-600">{{ pool() === 'All categories' ? 'All machine categories' : poolDisplayName(pool()) }}</p>
          </div>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
            {{ selectedBookings().length }} confirmed
          </span>
        </div>
        @if (selectedBookings().length) {
          <div class="overflow-x-auto">
            <table class="w-full text-center text-sm">
              <caption class="sr-only">Confirmed dialysis bookings for the selected day</caption>
              <thead class="bg-slate-50 text-xs text-slate-600">
                <tr>
                  @for (h of ['PATIENT / UHID', 'SHIFT / TIME', 'MACHINE / STATION', 'CATEGORY', 'SESSION ID', 'STATUS']; track h) {
                    <th scope="col" class="px-2 py-3 text-center font-medium">{{ h }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (b of selectedBookings(); track b.id) {
                  <tr class="border-t border-slate-100">
                    <td class="px-2 py-3">
                      @if (b.id.startsWith('DEMO-')) {
                        <span class="text-sm font-medium text-slate-700">{{ b.patient }}</span>
                      } @else {
                        <button
                          type="button"
                          class="min-h-11 rounded font-medium text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                          (click)="openPatient(b.patient)"
                        >
                          {{ b.patient }}
                        </button>
                      }
                    </td>
                    <td class="px-2 py-3">{{ shiftLabel(b.shift) }}</td>
                    <td class="px-2 py-3">HD-{{ pad(b.machine) }} · Bay {{ machineBay(b.machine) }}</td>
                    <td class="px-2 py-3">{{ machineCategoryShort(b.machine) }}</td>
                    <td class="px-2 py-3 font-mono text-xs">{{ b.id }}</td>
                    <td class="px-2 py-3">
                      <span class="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">Confirmed</span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="flex flex-col items-center gap-2 p-8 text-center">
            <app-icon name="calendar" className="h-8 w-8 text-[#6B1D2F]" />
            <p class="text-sm font-medium">No bookings on this date</p>
            <p class="text-sm text-slate-600">Choose another day or adjust the pool or machine filter.</p>
          </div>
        }
      </section>
    </div>
  `,
})
export class DoctorCalendarComponent {
  readonly state = inject(DialysisStateService);
  readonly compactHeader = input(false);

  readonly panelCls = PANEL_CLS;
  readonly inputCls = INPUT_CLS;
  readonly groupNames = MACHINE_GROUP_NAMES;
  readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  readonly month = signal(new Date('2025-11-01T12:00'));
  readonly selectedDate = signal('2025-11-28');
  readonly pool = signal('All categories');
  readonly machineFilter = signal('All machines');

  readonly sessions = computed<Booking[]>(() => {
    const m = this.month();
    const allMachines = this.state.machines();
    const bookings = this.state.bookings();
    const calendarSessions: Booking[] = [
      { day: 5, shift: 'MR', machine: 4, patient: PATIENTS[0] },
      { day: 9, shift: 'AF', machine: 1, patient: PATIENTS[1] },
      { day: 13, shift: 'MR', machine: 16, patient: PATIENTS[2] },
      { day: 18, shift: 'EV', machine: 7, patient: PATIENTS[0] },
      { day: 24, shift: 'MR', machine: 19, patient: PATIENTS[3] },
      { day: 28, shift: 'MR', machine: 4, patient: PATIENTS[0] },
      { day: 28, shift: 'AF', machine: 1, patient: PATIENTS[1] },
      { day: 28, shift: 'EV', machine: 16, patient: PATIENTS[2] },
    ].map((session, index) => {
      const date = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(session.day).padStart(2, '0')}`;
      const machine = allMachines.find(item => item.id === session.machine) || FLEET[session.machine - 1];
      return {
        date,
        shift: session.shift,
        machine: session.machine,
        patient: session.patient,
        id: createSessionId(
          PATIENT_PROFILES.find(profile => profile.name === session.patient)?.uhid || session.patient,
          machine,
          date,
          session.shift,
          index + 1
        ),
      };
    });
    const demoBookings = demoCalendarBookings(m, allMachines);
    return [
      ...calendarSessions.filter(
        sample => ![...bookings, ...demoBookings].some(b => b.date === sample.date && b.machine === sample.machine && b.shift === sample.shift)
      ),
      ...demoBookings.filter(
        sample => !bookings.some(b => b.date === sample.date && b.machine === sample.machine && b.shift === sample.shift)
      ),
      ...bookings,
    ];
  });

  readonly poolMachines = computed(() =>
    this.state.machines().filter(m => this.pool() === 'All categories' || machinePoolName(m.pool) === this.pool())
  );

  readonly scopedMachines = computed(() =>
    this.poolMachines().filter(m => this.machineFilter() === 'All machines' || m.id === Number(this.machineFilter()))
  );

  readonly scopedBookings = computed(() => {
    const scopedIds = new Set(this.scopedMachines().map(m => m.id));
    return this.sessions().filter(b => scopedIds.has(b.machine));
  });

  readonly blanks = computed(() => Array.from({ length: (this.month().getDay() + 6) % 7 }, (_, i) => i));

  readonly dayCells = computed(() => {
    const m = this.month();
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const scoped = this.scopedMachines();
    const sess = this.sessions();
    return Array.from({ length: days }, (_, i) => {
      const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      const availability = calendarAvailability(scoped, sess, key);
      return {
        day: i + 1,
        key,
        availability,
        tone: calendarAvailabilityTone(availability),
      };
    });
  });

  readonly selectedBookings = computed(() => {
    const date = this.selectedDate();
    return this.scopedBookings()
      .filter(b => b.date === date)
      .sort((a, b) => ['MR', 'AF', 'EV'].indexOf(a.shift) - ['MR', 'AF', 'EV'].indexOf(b.shift));
  });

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

  poolDisplayName(pool: string): string {
    return machinePoolName(pool);
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  shiftLabel(shift: string): string {
    return shift === 'MR' ? 'Morning · 08:00 AM' : shift === 'AF' ? 'Afternoon · 01:00 PM' : 'Evening · 06:00 PM';
  }

  machineBay(id: number): string {
    if (id === 4) return 'FS2';
    return this.state.machines().find(m => m.id === id)?.bay || 'Unassigned';
  }

  machineCategoryShort(id: number): string {
    const machine = this.state.machines().find(m => m.id === id);
    return machine ? categoryForPool(machine.pool).short : 'Not assigned';
  }

  openPatient(name: string): void {
    const profile = PATIENT_PROFILES.find(p => p.name === name);
    this.state.openClinicalPatientByKey(profile?.uhid || name);
  }
}

@Component({
  selector: 'app-doctor-patients',
  standalone: true,
  imports: [FormsModule, BadgeComponent, AdditionalReportRequestComponent, IconComponent],
  template: `
    @if (selected(); as p) {
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" [class]="btnCls" (click)="selected.set(null); requesting.set(false)">
            <app-icon name="chevron" className="h-4 w-4" />
            Back to patient list
          </button>
          <p class="text-xs text-slate-600">Patient profile · Clinical summary</p>
        </div>

        <section [class]="panelCls + ' overflow-hidden'">
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-4 md:p-5">
            <div class="flex min-w-0 items-center gap-3">
              <span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#f7edf0] text-xl font-semibold text-[#6B1D2F]">
                {{ initials(p.name) }}
              </span>
              <div class="min-w-0">
                <h2 class="text-xl font-semibold tracking-tight outline-none">{{ p.name }}</h2>
                <p class="mt-2 text-sm text-slate-600">UHID {{ p.uhid }} · {{ p.age }} years · {{ p.sex }} · Blood group {{ p.blood }}</p>
              </div>
            </div>
            @if (labReview()) {
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  [disabled]="state.cleared().includes(p.name)"
                  [class]="state.cleared().includes(p.name) ? btnCls : greenCls"
                  (click)="approve(p.name)"
                >
                  <app-icon name="check" />
                  {{ state.cleared().includes(p.name) ? 'Eligibility approved' : 'Approve Clinical Eligibility' }}
                </button>
                <button
                  type="button"
                  [class]="primaryCls"
                  [attr.aria-expanded]="requesting()"
                  aria-controls="additional-report-options"
                  (click)="requesting.set(!requesting())"
                >
                  <app-icon name="log" />
                  Additional Reports
                  <app-icon name="chevron" [className]="'h-4 w-4 ' + (requesting() ? 'rotate-90' : '-rotate-90')" />
                </button>
              </div>
            }
          </div>

          @if (requesting()) {
            <app-additional-report-request [patient]="p" (close)="requesting.set(false)" />
          }

          <div class="flex flex-wrap items-center gap-3 bg-slate-50/70 px-4 py-3 md:px-6">
            <span class="rounded-full border border-[#e6cdd5] bg-[#fbf5f7] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
              {{ poolLabel(p.pool) }}
            </span>
            <app-badge [machine]="false" [status]="state.cleared().includes(p.name) ? 'READY' : 'PENDING VERIFICATION'" />
            <span class="text-sm text-slate-600">
              {{ state.cleared().includes(p.name) ? 'Clinical eligibility approved' : 'Awaiting doctor clearance' }}
            </span>
          </div>
        </section>

        <div class="grid gap-4 xl:grid-cols-2">
          @for (card of detailCards(p); track card.title) {
            <section [class]="panelCls + ' p-4 md:p-5'">
              <h3 class="mb-4 flex items-center gap-2 font-semibold">
                <span class="h-4 w-1 rounded-full bg-[#6B1D2F]"></span>
                {{ card.title }}
              </h3>
              <dl class="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
                @for (entry of card.entries; track entry[0]) {
                  <div class="min-w-0">
                    <dt class="text-sm text-slate-600">{{ entry[0] }}</dt>
                    <dd class="mt-1 break-words text-sm font-medium leading-6">{{ entry[1] }}</dd>
                  </div>
                }
              </dl>
            </section>
          }
        </div>

        <section [class]="panelCls + ' p-4 md:p-5'">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 class="font-semibold">Scheduled sessions</h3>
            <span class="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{{ appointmentsFor(p.name).length }} confirmed</span>
          </div>
          @if (appointmentsFor(p.name).length) {
            <div class="space-y-3">
              @for (b of appointmentsFor(p.name); track b.id) {
                <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4">
                  <div>
                    <p class="text-sm font-semibold">
                      {{ formatBookingDate(b.date) }} · {{ b.shift === 'MR' ? 'Morning' : b.shift === 'AF' ? 'Afternoon' : 'Evening' }}
                    </p>
                    <p class="mt-1 break-all font-mono text-xs text-slate-600">{{ b.id }}</p>
                  </div>
                  <span class="text-sm text-slate-700">HD-{{ pad(b.machine) }}-6TRV · Confirmed</span>
                </div>
              }
            </div>
          } @else {
            <div class="rounded-2xl border border-dashed border-[#d8c3cd] bg-[#fcf9fb] p-4">
              <p class="text-sm text-slate-600">No sessions scheduled for this patient.</p>
            </div>
          }
        </section>
        <p class="text-xs text-slate-600">Review patient screening, laboratory results, and clinical eligibility.</p>
      </div>
    } @else {
      <section [class]="panelCls + ' overflow-hidden'">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 md:p-5">
          <div>
            <h2 class="text-lg font-semibold">{{ labReview() ? 'Pre-HD clinical review queue' : 'Patient directory' }}</h2>
            @if (!compactHeader()) {
              <p class="mt-1 text-sm text-slate-600">
                {{ labReview()
                  ? 'Review screening results, approve eligibility, and request additional reports.'
                  : 'Select a patient to review their complete clinical profile.' }}
              </p>
            }
          </div>
          <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
            {{ filtered().length }} patients
          </span>
        </div>

        <div class="flex flex-wrap gap-3 p-4">
          <input
            aria-label="Search doctor patient directory"
            placeholder="Search name, UHID, or diagnosis..."
            [class]="inputCls + ' max-w-md'"
            [ngModel]="query()"
            (ngModelChange)="query.set($event)"
          />
          <select
            aria-label="Filter patients by machine pool"
            [class]="inputCls + ' w-auto!'"
            [ngModel]="poolFilter()"
            (ngModelChange)="poolFilter.set($event)"
          >
            <option value="All pools">All pools</option>
            @for (gp of groupNames; track gp) {
              <option [value]="gp">{{ gp }}</option>
            }
          </select>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-center text-sm">
            <caption class="sr-only">Doctor patient list. Open a patient to review clinical details and laboratory results.</caption>
            <thead class="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                @for (h of tableHeaders(); track h) {
                  <th scope="col" class="px-2 py-3 text-center font-medium">{{ h }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (p of filtered(); track p.uhid) {
                <tr class="border-b border-slate-100 last:border-0">
                  <td class="px-4 py-3">
                    <button
                      type="button"
                      class="min-h-11 rounded font-medium text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                      (click)="openProfile(p)"
                    >
                      {{ p.name }} ({{ p.uhid }})
                    </button>
                  </td>
                  @if (labReview()) {
                    <td [class]="'px-4 py-3 ' + (p.pool === 'HCV' ? 'font-semibold text-red-800' : 'text-slate-700')">
                      {{ p.pool === 'HCV' ? 'Reactive' : 'Non-reactive' }}
                    </td>
                    <td [class]="'px-4 py-3 ' + (p.pool === 'HCV' ? 'font-semibold text-red-800' : 'text-slate-700')">
                      {{ p.pool === 'HCV' ? 'Detected' : 'Not detected' }}
                    </td>
                    <td [class]="'px-4 py-3 ' + (p.pool === 'HBV' ? 'font-semibold text-red-800' : 'text-slate-700')">
                      {{ p.pool === 'HBV' ? 'Positive' : 'Negative' }}
                    </td>
                    <td class="px-4 py-3">{{ p.potassium.toFixed(1) }} <span class="text-slate-600">mmol/L</span></td>
                    <td class="px-4 py-3">{{ p.hb.toFixed(1) }} <span class="text-slate-600">g/dL</span></td>
                  } @else {
                    <td class="px-4 py-3">{{ p.age }}/{{ p.sex === 'Male' ? 'M' : p.sex === 'Female' ? 'F' : p.sex }}</td>
                    <td class="px-2 py-3 text-center font-medium">{{ p.blood }}</td>
                  }
                  <td class="px-4 py-3">
                    <span [class]="'rounded-full border px-2.5 py-1 text-xs font-medium ' + poolTone(p.pool)">
                      {{ poolLabel(p.pool) }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <span [class]="'inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ' + statusTone(p.name)">
                      {{ statusLabel(p.name) }}
                    </span>
                  </td>
                  @if (!labReview()) {
                    <td class="px-4 py-3 text-slate-600">{{ p.last }}</td>
                  }
                  <td class="px-4 py-3">
                    <div class="flex justify-center gap-2">
                      <a
                        [href]="'#patient-' + p.uhid"
                        class="inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-[#6B1D2F] underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                        (click)="$event.preventDefault(); openProfile(p)"
                      >
                        View details
                        <app-icon name="arrow" className="h-4 w-4" />
                      </a>
                      @if (labReview()) {
                        <button
                          type="button"
                          [disabled]="state.cleared().includes(p.name)"
                          [class]="state.cleared().includes(p.name) ? btnCls : greenCls"
                          (click)="approve(p.name)"
                        >
                          <app-icon name="check" className="h-4 w-4" />
                          {{ state.cleared().includes(p.name) ? 'Approved' : 'Approve eligibility' }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (!filtered().length) {
          <div class="p-10 text-center">
            <p class="font-medium">No matching patients</p>
            <p class="mt-2 text-sm text-slate-600">Try another name, UHID, or pool.</p>
            <button type="button" [class]="btnCls + ' mt-4'" (click)="query.set(''); poolFilter.set('All pools')">
              Clear filters
            </button>
          </div>
        }

        @if (labReview() && incomingIntakes().length > 0) {
          <div class="border-t border-slate-200 p-4">
            <h3 class="mb-3 text-sm font-semibold">Incoming intake submissions</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-center text-sm">
                <thead class="bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" class="p-3 font-medium">UHID</th>
                    <th scope="col" class="p-3 font-medium">Review status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (id of incomingIntakes(); track id) {
                    <tr class="border-t border-slate-100">
                      <td class="p-3 font-mono">{{ id }}</td>
                      <td class="p-3 text-slate-600">Awaiting patient profile and laboratory results</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <p class="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
          Select a patient hyperlink to open their clinical record.
        </p>
      </section>
    }
  `,
})
export class DoctorPatientsComponent {
  readonly state = inject(DialysisStateService);
  readonly labReview = input(false);
  readonly compactHeader = input(false);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly groupNames = MACHINE_GROUP_NAMES;

  readonly selected = signal<PatientProfile | null>(null);
  readonly query = signal('');
  readonly poolFilter = signal('All pools');
  readonly requesting = signal(false);

  readonly tableHeaders = computed(() =>
    this.labReview()
      ? ['PATIENT / UHID', 'ANTI-HCV', 'HCV RNA PCR', 'HBsAg', 'POTASSIUM', 'HEMOGLOBIN', 'ELIGIBLE POOL', 'STATUS', 'ACTIONS']
      : ['PATIENT / UHID', 'AGE / SEX', 'BLOOD GROUP', 'ELIGIBLE POOL', 'STATUS', 'LAST SESSION', 'PROFILE']
  );

  readonly filtered = computed(() => {
    const q = this.query().toLowerCase();
    const pf = this.poolFilter();
    const cleared = this.state.cleared();
    const isLab = this.labReview();
    return PATIENT_PROFILES.filter(
      p => `${p.name} ${p.uhid} ${p.diagnosis}`.toLowerCase().includes(q) && (pf === 'All pools' || machinePoolName(p.pool) === pf)
    ).sort((a, b) => (isLab ? Number(cleared.includes(a.name)) - Number(cleared.includes(b.name)) : 0));
  });

  readonly incomingIntakes = computed(() =>
    Array.from(new Set(this.state.intakes())).filter(id => !PATIENT_PROFILES.some(p => p.uhid === id))
  );

  openProfile(p: PatientProfile): void {
    this.state.openClinicalPatientByKey(p.uhid);
  }

  approve(name: string): void {
    this.state.cleared.update(curr => (curr.includes(name) ? curr : [...curr, name]));
    this.state.addLog('Clinical eligibility approved', name);
    this.state.showToast('Eligibility approved. Patient pool confirmed.');
  }

  poolLabel(pool: string): string {
    return machinePoolName(pool);
  }

  poolTone(pool: string): string {
    return pool === 'Negative' ? TONES.READY : pool === 'HCV' ? TONES['PENDING VERIFICATION'] : TONES.HOLD;
  }

  statusTone(name: string): string {
    if (this.labReview()) {
      return this.state.cleared().includes(name) ? TONES.READY : TONES['PENDING VERIFICATION'];
    }
    return this.state.bookings().some(b => b.patient === name)
      ? 'border-blue-200 bg-blue-50 text-blue-800'
      : 'border-slate-200 bg-slate-50 text-slate-700';
  }

  statusLabel(name: string): string {
    if (this.labReview()) {
      return this.state.cleared().includes(name) ? 'Approved' : 'Pending review';
    }
    return this.state.bookings().some(b => b.patient === name) ? 'Scheduled' : 'Active';
  }

  initials(name: string): string {
    return name
      .split(' ')
      .map(n => n[0])
      .join('');
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  appointmentsFor(name: string): Booking[] {
    return this.state.bookings().filter(b => b.patient === name);
  }

  formatBookingDate(date: string): string {
    return formatDateDDMMYYYY(date);
  }

  detailCards(p: PatientProfile): { title: string; entries: [string, string][] }[] {
    return [
      {
        title: 'Patient & treatment profile',
        entries: [
          ['Primary diagnosis', p.diagnosis],
          ['Care type', 'Out-patient · Maintenance hemodialysis'],
          ['Attending nephrologist', 'Dr. Meera Raman'],
          ['Usual schedule', p.schedule],
          ['Last treatment', p.last],
          ['Contact', p.phone],
        ],
      },
      {
        title: 'Vascular access & exposure',
        entries: [
          ['Access type / site', p.access],
          ['Thrill / bruit', 'Present · Verified at intake'],
          ['Access infection signs', 'None reported'],
          ['Outside exposure history', p.exposure],
          ['Treatment prescription', '4 hours · High-flux F6 dialyzer'],
          ['Anticoagulation', 'Review at each session'],
        ],
      },
      {
        title: 'Pre-HD vitals & weight',
        entries: [
          ['Blood pressure', `${p.bp} mmHg`],
          ['Pulse / SpO2', `${p.pulse} bpm / ${p.spo2}%`],
          ['Dry weight target', `${p.dry.toFixed(1)} kg`],
          ['Arrival weight', `${p.arrival.toFixed(1)} kg`],
          ['Interdialytic weight gain', `+${(p.arrival - p.dry).toFixed(1)} kg`],
          ['Assessment recorded', '25 Nov 2025 · Pre-HD intake'],
        ],
      },
      {
        title: 'Infection screening & labs',
        entries: [
          ['Anti-HCV', p.pool === 'HCV' ? 'Reactive' : 'Non-reactive'],
          ['HCV RNA PCR', p.pool === 'HCV' ? 'Detected · Positive machines 15–18, 20 required' : 'Not detected'],
          ['HBsAg', p.pool === 'HBV' ? 'Positive · Dedicated Positive machine 19 required' : 'Negative'],
          ['HIV', 'Non-reactive'],
          ['Serum potassium', `${p.potassium.toFixed(1)} mmol/L`],
          ['Hemoglobin', `${p.hb.toFixed(1)} g/dL`],
        ],
      },
    ];
  }
}

@Component({
  selector: 'app-cleaning-verification-view',
  standalone: true,
  imports: [BadgeComponent, IconComponent, DialogComponent, PhotoProofComponent],
  template: `
    @if (state.role() === 'Quality') {
      <section [class]="panelCls + ' overflow-hidden'">
        <!-- Header & Section Toggle -->
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div class="flex flex-wrap items-center gap-2.5">
            <h2 class="text-lg font-semibold text-slate-900">Cleaning verification</h2>
            @if (activeTab() === 'Daily') {
              <span class="rounded-full bg-[#f7edf0] px-2.5 py-0.5 text-xs font-semibold text-[#6B1D2F]">View only</span>
            } @else if (state.weeklyCleaning().activeRun; as wcRun) {
              <span class="rounded-full bg-[#f7edf0] px-2.5 py-0.5 text-xs font-semibold text-[#6B1D2F]">
                {{ wcVerifiedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }} Verified
              </span>
            }
          </div>

          <div
            role="tablist"
            aria-label="Cleaning verification sections"
            [class]="toggleGroupCls"
          >
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="activeTab() === 'Daily'"
              (click)="activeTab.set('Daily')"
              [class]="activeTab() === 'Daily' ? toggleActiveCls : toggleIdleCls"
            >
              <span>Daily Cleaning</span>
              <span
                [class]="
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ' +
                  (activeTab() === 'Daily' ? 'bg-[#f7edf0] text-[#6B1D2F]' : 'bg-slate-200/80 text-slate-600')
                "
              >
                {{ state.verificationQueue().length }}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="activeTab() === 'Weekly'"
              (click)="activeTab.set('Weekly')"
              [class]="activeTab() === 'Weekly' ? toggleActiveCls : toggleIdleCls"
            >
              <span>Weekly Cleaning</span>
              @if (state.weeklyCleaning().activeRun; as wcRun) {
                <span
                  [class]="
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ' +
                    (activeTab() === 'Weekly' ? 'bg-[#f7edf0] text-[#6B1D2F]' : 'bg-slate-200/80 text-slate-600')
                  "
                >
                  {{ wcVerifiedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }}
                </span>
              }
            </button>
          </div>
        </div>

        @if (activeTab() === 'Daily') {
          @if (state.verificationQueue().length) {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" class="px-5 py-3">Machine</th>
                    <th scope="col" class="px-4 py-3">Bay &amp; Pool</th>
                    <th scope="col" class="px-4 py-3">Cleaning / Lock Details</th>
                    <th scope="col" class="px-4 py-3">Status</th>
                    <th scope="col" class="px-5 py-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (m of state.verificationQueue(); track m.id) {
                    <tr class="transition-colors hover:bg-slate-50/70">
                      <td class="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">HD-{{ pad(m.id) }}-6TRV</td>
                      <td class="whitespace-nowrap px-4 py-3.5 text-slate-600">Bay {{ m.bay }} · {{ poolName(m) }}</td>
                      <td class="px-4 py-3.5 text-slate-600">{{ subtitle(m) }}</td>
                      <td class="whitespace-nowrap px-4 py-3.5">
                        <app-badge [status]="m.status" />
                      </td>
                      <td class="whitespace-nowrap px-5 py-3.5 text-right">
                        <button
                          type="button"
                          [class]="btnCls + ' h-9! px-3! text-xs!'"
                          (click)="state.reviewMachine(m.id)"
                        >
                          {{ actionLabel(m) }}
                          <app-icon name="arrow" className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="p-6">
              <p class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                No machines are awaiting daily cleaning verification.
              </p>
            </div>
          }
        } @else {
          @if (state.weeklyCleaning().activeRun; as wcRun) {
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#fcf9fb] px-5 py-3 text-xs text-slate-700">
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>Run <strong class="font-mono text-slate-900">{{ wcRun.id }}</strong></span>
                <span>{{ wcRun.reason }}</span>
                <span>Submitted: <strong>{{ wcSubmittedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }}</strong></span>
                <span>Verified: <strong class="text-[#6B1D2F]">{{ wcVerifiedCount(wcRun) }}/{{ wcRun.targetMachineIds.length }}</strong></span>
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" class="px-5 py-3">Machine</th>
                    <th scope="col" class="px-4 py-3">Bay &amp; Pool</th>
                    <th scope="col" class="px-4 py-3">Technician Cleaning</th>
                    <th scope="col" class="px-4 py-3">Submitted Images</th>
                    <th scope="col" class="px-4 py-3">Quality Verification</th>
                    <th scope="col" class="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (id of wcRun.targetMachineIds; track id) {
                    <tr class="transition-colors hover:bg-slate-50/70">
                      <td class="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">HD-{{ pad(id) }}-6TRV</td>
                      <td class="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        Bay {{ machineBay(id) }} · {{ machinePoolLabel(id) }}
                      </td>
                      <td class="px-4 py-3.5">
                        @if (wcRun.submissions[id]; as sub) {
                          <div class="font-medium text-emerald-700">Completed · {{ sub.submittedAt }}</div>
                          <div class="text-xs text-slate-500">{{ sub.submittedBy }}</div>
                        } @else {
                          <span class="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            Awaiting Technician
                          </span>
                        }
                      </td>
                      <td class="px-4 py-3.5">
                        @if (wcRun.submissions[id]; as sub) {
                          @if (wcPhotos(sub).length) {
                            <button
                              type="button"
                              (click)="inspectWcId.set(id)"
                              class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#6B1D2F] hover:text-[#6B1D2F]"
                            >
                              <span class="h-6 w-8 overflow-hidden rounded bg-slate-100 [&_img]:h-6 [&_img]:w-8 [&_img]:object-cover">
                                <app-photo-proof [source]="wcPhotos(sub)[0].data" />
                              </span>
                              <span>{{ wcPhotos(sub).length }} {{ wcPhotos(sub).length === 1 ? 'photo' : 'photos' }}</span>
                            </button>
                          } @else {
                            <span class="text-xs text-slate-400">No photos</span>
                          }
                        } @else {
                          <span class="text-xs text-slate-400">—</span>
                        }
                      </td>
                      <td class="px-4 py-3.5">
                        @if (wcRun.verifications[id]; as ver) {
                          <span class="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Verified · {{ ver.verifiedAt }}
                          </span>
                        } @else {
                          <span class="inline-flex rounded-full bg-[#f7edf0] px-2.5 py-0.5 text-xs font-medium text-[#6B1D2F]">
                            Pending Verification
                          </span>
                        }
                      </td>
                      <td class="whitespace-nowrap px-5 py-3.5 text-right">
                        @if (!wcRun.verifications[id]) {
                          <button
                            type="button"
                            [disabled]="!wcRun.submissions[id]"
                            (click)="inspectWcId.set(id)"
                            class="inline-flex h-9 cursor-pointer items-center justify-center rounded-xl bg-[#6B1D2F] px-3.5 text-xs font-semibold text-white transition hover:bg-[#521422] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            Inspect &amp; Approve
                          </button>
                        } @else {
                          <button
                            type="button"
                            (click)="inspectWcId.set(id)"
                            class="cursor-pointer text-xs font-semibold text-emerald-700 underline underline-offset-4"
                          >
                            Verified · View
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (inspectWcId(); as mid) {
              @if (wcRun.submissions[mid]; as sub) {
                <app-dialog
                  [title]="'Weekly Cleaning Inspection · HD-' + pad(mid) + '-6TRV'"
                  (close)="inspectWcId.set(null)"
                >
                  <div class="space-y-4">
                    <div class="grid gap-3 rounded-xl border border-slate-200 bg-[#fcf9fb] p-4 text-xs sm:grid-cols-2">
                      <div>
                        <span class="font-semibold uppercase tracking-wide text-slate-500">Submitted By</span>
                        <p class="mt-0.5 font-semibold text-slate-900">{{ sub.submittedBy }}</p>
                      </div>
                      <div>
                        <span class="font-semibold uppercase tracking-wide text-slate-500">Submitted At</span>
                        <p class="mt-0.5 font-semibold text-slate-900">{{ sub.submittedAt }}</p>
                      </div>
                      <div class="sm:col-span-2">
                        <span class="font-semibold uppercase tracking-wide text-slate-500">Disinfection Cycle &amp; Notes</span>
                        <p class="mt-0.5 text-sm text-slate-800">{{ sub.cycle }} · {{ sub.notes }}</p>
                      </div>
                    </div>

                    @if (wcPhotos(sub).length) {
                      <div class="grid gap-3 sm:grid-cols-2">
                        @for (img of wcPhotos(sub); track $index) {
                          <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div class="h-48 bg-slate-100 [&_img]:h-48 [&_img]:w-full [&_img]:object-contain">
                              <app-photo-proof [source]="img.data" />
                            </div>
                            <p class="border-t border-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
                              {{ img.label }}
                            </p>
                          </div>
                        }
                      </div>
                    } @else {
                      <p class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        No images attached to this submission.
                      </p>
                    }

                    <div class="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-3">
                      <button type="button" [class]="btnCls" (click)="inspectWcId.set(null)">
                        Close
                      </button>
                      @if (!wcRun.verifications[mid]) {
                        <button
                          type="button"
                          (click)="approveInspectedWc(mid)"
                          class="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[#6B1D2F] px-4 text-sm font-semibold text-white transition hover:bg-[#521422]"
                        >
                          Approve &amp; Verify WC
                        </button>
                      }
                    </div>
                  </div>
                </app-dialog>
              }
            }
          } @else {
            <div class="p-6">
              <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p class="font-semibold text-slate-900">No active Weekly Cleaning (WC) lock</p>
                <p class="mt-0.5 text-xs text-slate-600">
                  Saturday auto-lock:
                  <strong>{{ state.weeklyCleaning().config.autoSaturdayEveningLock ? 'Enabled (' + state.weeklyCleaning().config.saturdayLockHour + ':00)' : 'Disabled' }}</strong>.
                </p>
              </div>
            </div>
          }

          @if (state.weeklyCleaning().historyRuns.length) {
            <div class="border-t border-slate-200">
              <div class="bg-[#fcf9fb] px-5 py-3">
                <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-600">Completed Weekly Cleaning Runs</h3>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm">
                  <thead class="border-y border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" class="px-5 py-2.5">Run ID</th>
                      <th scope="col" class="px-4 py-2.5">Trigger</th>
                      <th scope="col" class="px-4 py-2.5">Declared By</th>
                      <th scope="col" class="px-4 py-2.5">Machines</th>
                      <th scope="col" class="px-5 py-2.5 text-right">Unlocked At</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (h of state.weeklyCleaning().historyRuns; track h.id) {
                      <tr>
                        <td class="px-5 py-3 font-mono text-xs font-semibold text-slate-900">{{ h.id }}</td>
                        <td class="px-4 py-3 text-slate-700">{{ h.reason }}</td>
                        <td class="px-4 py-3 text-slate-600">{{ h.declaredBy }}</td>
                        <td class="px-4 py-3 font-semibold text-emerald-700">{{ h.targetMachineIds.length }}/{{ h.targetMachineIds.length }}</td>
                        <td class="px-5 py-3 text-right text-slate-600">{{ formatWcDate(h.completedAt || h.declaredAt) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }
      </section>
    } @else {
      <section [class]="panelCls + ' p-5'">
        @if (state.role() === 'Admin') {
          <button type="button" [class]="btnCls + ' mb-4'" (click)="state.go('Analytics')">
            <app-icon name="chevron" className="h-4 w-4" />
            Back to Analytics
          </button>
        }
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold">Cleaning verification · {{ state.verificationQueue().length }} machines</h2>
        </div>
        @for (m of state.verificationQueue(); track m.id) {
          <div class="grid grid-cols-1 items-center gap-3 border-t border-slate-100 py-4 md:grid-cols-[minmax(0,1fr)_190px_190px]">
            <div class="min-w-0">
              <h3 class="font-semibold">HD-{{ pad(m.id) }}-6TRV</h3>
              <p class="mt-1 text-sm text-slate-600">Bay {{ m.bay }} · {{ subtitle(m) }}</p>
            </div>
            <div class="flex md:justify-start">
              <app-badge [status]="m.status" />
            </div>
            <div class="flex md:justify-end">
              <button type="button" [class]="btnCls + ' w-full md:w-[180px] justify-between'" (click)="state.reviewMachine(m.id)">
                {{ actionLabel(m) }}
                <app-icon name="arrow" className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
        @if (!state.verificationQueue().length) {
          <p class="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">No machines are awaiting cleaning verification.</p>
        }
      </section>
    }
  `,
})
export class CleaningVerificationViewComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly activeTab = signal<'Daily' | 'Weekly'>('Daily');
  readonly inspectWcId = signal<number | null>(null);

  wcPhotos(sub?: { photo?: string; photos?: WeeklyCleaningPhoto[] }): WeeklyCleaningPhoto[] {
    if (!sub) return [];
    if (sub.photos?.length) return sub.photos;
    return sub.photo ? [{ label: 'Weekly Cleaning Photo', data: sub.photo }] : [];
  }

  approveInspectedWc(machineId: number): void {
    if (this.state.verifyWeeklyCleaningMachine(machineId)) {
      this.inspectWcId.set(null);
    }
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolName(m: Machine): string {
    return categoryForPool(m.pool).short;
  }

  machineBay(id: number): string {
    return this.state.machines().find(item => item.id === id)?.bay || 'FS2';
  }

  machinePoolLabel(id: number): string {
    const m = this.state.machines().find(item => item.id === id);
    return m ? categoryForPool(m.pool).short : 'Dialysis';
  }

  wcSubmittedCount(run: { submissions: Record<number, unknown> }): number {
    return Object.keys(run.submissions || {}).length;
  }

  wcVerifiedCount(run: { verifications: Record<number, unknown> }): number {
    return Object.keys(run.verifications || {}).length;
  }

  formatWcDate(raw?: string): string {
    return formatDateTimeDDMMYYYY(raw, true);
  }

  subtitle(m: Machine): string {
    if (m.wcLocked) return 'Weekly Cleaning (WC) Lock · Quality verification required';
    const seed = VERIFICATION_SEEDS[m.id];
    return seed ? `${seed.tech} · ${seed.time}` : categoryForPool(m.pool).label;
  }

  actionLabel(m: Machine): string {
    if (m.wcLocked) return 'View WC Lock';
    if (m.status === 'PENDING VERIFICATION') {
      return this.state.role() === 'Doctor' ? 'Verify Cleaning' : 'View Cleaning';
    }
    return 'View Lock Reason';
  }
}
