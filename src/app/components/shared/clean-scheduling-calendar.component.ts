import { Component, OnInit, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  CLINICAL_SHIFTS,
  ClinicalRecord,
  INPUT_CLS,
  IntakeSlot,
  Machine,
  PRIMARY_CLS,
  ShiftCode,
  calendarAvailability,
  calendarAvailabilityTone,
  createSessionId,
  freeSchedulingMachines,
  localDateKey,
  machinePoolName,
  nextSessionSequence,
  patientNextSchedules,
  poolMachineIds,
  readySchedulingMachines,
  resolvePatientAssignment,
  schedulingPoolLabel,
  validDemographics,
  validVitals,
} from '../../models/dialysis.models';
import { DialogComponent } from './dialog.component';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-month-year-selectors',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="grid w-full min-w-0 max-w-sm grid-cols-[minmax(0,1fr)_112px] gap-3">
      <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
        Month
        <select
          aria-label="Calendar month"
          [class]="inputCls"
          [ngModel]="value().getMonth()"
          (ngModelChange)="onMonthChange($event)"
        >
          @for (m of months; track m.index) {
            <option [ngValue]="m.index">{{ m.label }}</option>
          }
        </select>
      </label>
      <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
        Year
        <select
          aria-label="Calendar year"
          [class]="inputCls"
          [ngModel]="value().getFullYear()"
          (ngModelChange)="onYearChange($event)"
        >
          @for (y of years(); track y) {
            <option [ngValue]="y">{{ y }}</option>
          }
        </select>
      </label>
    </div>
  `,
})
export class MonthYearSelectorsComponent {
  readonly value = input.required<Date>();
  readonly valueChange = output<Date>();
  readonly inputCls = INPUT_CLS;

  readonly months = Array.from({ length: 12 }, (_, i) => ({
    index: i,
    label: new Date(2026, i, 1).toLocaleDateString('en-GB', { month: 'long' }),
  }));

  readonly years = computed(() =>
    [...new Set([2025, 2026, 2027, 2028, new Date().getFullYear(), this.value().getFullYear()])].sort((a, b) => a - b)
  );

  onMonthChange(monthIndex: number | string): void {
    this.valueChange.emit(new Date(this.value().getFullYear(), Number(monthIndex), 1));
  }

  onYearChange(year: number | string): void {
    this.valueChange.emit(new Date(Number(year), this.value().getMonth(), 1));
  }
}

@Component({
  selector: 'app-session-selection-popup',
  standalone: true,
  imports: [DialogComponent, IconComponent],
  template: `
    <app-dialog title="Select Machine & Session" [wide]="true" (close)="close.emit()">
      <div class="space-y-4">
        <p class="text-sm font-semibold">{{ patientName() }}</p>
        <p class="text-sm text-slate-600">{{ formattedDate() }}</p>
        <p class="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{{ poolLabel() }}</p>
        @if (defaultNotice()) {
          <p role="status" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {{ defaultNotice() }}
          </p>
        } @else if (defaultMachineId() || defaultShift()) {
          <p class="rounded-lg border border-[#e6cdd5] bg-[#fbf5f7] p-3 text-xs font-medium text-[#6B1D2F]">
            One patient, one machine default pre-selected{{ defaultMachineId() ? ' · HD-' + pad2(defaultMachineId()!) : '' }}{{ defaultShift() ? ' · ' + shiftName(defaultShift()!) + ' Shift' : '' }}. You can reselect another machine or session if needed.
          </p>
        }
        <div class="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
          @for (m of eligibleMachines(); track m.id) {
            <button
              type="button"
              [disabled]="!machineShiftCount(m.id)"
              [attr.aria-pressed]="selectedMachine() === '' + m.id"
              (click)="pickMachine(m.id)"
              [class]="machineBtnClass(m.id)"
            >
              <app-icon [name]="!machineShiftCount(m.id) ? 'lock' : 'machine'" className="mx-auto mb-2 h-5 w-5" />
              <strong class="block text-sm">HD-{{ pad2(m.id) }}</strong>
              <span class="mt-1 block text-xs">Bay {{ m.bay }} · {{ machineShiftCount(m.id) }}/3 available</span>
              @if (defaultMachineId() === m.id) {
                <span class="mt-1.5 inline-block rounded-full bg-[#6B1D2F] px-2 py-0.5 text-[10px] font-semibold text-white">Default</span>
              }
            </button>
          }
        </div>
        @if (selectedMachine()) {
          <section class="rounded-xl border border-slate-200 p-4">
            <h3 class="mb-3 font-semibold">HD-{{ pad2(selectedMachine()) }} · Select session</h3>
            <div class="grid gap-3 md:grid-cols-3">
              @for (s of shifts; track s.code) {
                <button
                  type="button"
                  [disabled]="!isAvailable(num(selectedMachine()), s.code)"
                  [attr.aria-pressed]="selectedShift() === s.code"
                  (click)="selectedShift.set(s.code)"
                  [class]="shiftBtnClass(s.code)"
                >
                  <strong class="block">{{ s.range }}</strong>
                  <span class="mt-1 block text-xs">{{ isAvailable(num(selectedMachine()), s.code) ? 'Available' : 'Locked / unavailable' }}</span>
                  @if (defaultShift() === s.code) {
                    <span class="mt-1 inline-block rounded-full bg-[#6B1D2F] px-2 py-0.5 text-[10px] font-semibold text-white">Default session</span>
                  }
                </button>
              }
            </div>
          </section>
        }
        <button
          type="button"
          [class]="primaryCls"
          [disabled]="!selectedMachine() || !selectedShift() || !isAvailable(num(selectedMachine()), selectedShift())"
          (click)="confirmSelection()"
        >
          Confirm Selected Session
        </button>
      </div>
    </app-dialog>
  `,
})
export class SessionSelectionPopupComponent implements OnInit {
  readonly date = input.required<string>();
  readonly pool = input.required<string>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();
  readonly patientName = input.required<string>();
  readonly defaultMachineId = input<number | undefined>(undefined);
  readonly defaultShift = input<ShiftCode | undefined>(undefined);
  readonly close = output<void>();
  readonly selectSlot = output<IntakeSlot>();

  readonly selectedMachine = signal('');
  readonly selectedShift = signal('');
  readonly defaultNotice = signal('');
  readonly shifts = CLINICAL_SHIFTS;
  readonly primaryCls = PRIMARY_CLS;

  ngOnInit(): void {
    const defMachine = this.defaultMachineId();
    const defShift = this.defaultShift();
    if (!defMachine && !defShift) return;

    if (defMachine) {
      const eligible = this.eligibleMachines().some(m => m.id === defMachine);
      const count = eligible ? this.machineShiftCount(defMachine) : 0;
      if (eligible && count > 0) {
        this.selectedMachine.set(String(defMachine));
        if (defShift && this.isAvailable(defMachine, defShift)) {
          this.selectedShift.set(defShift);
        } else if (defShift) {
          this.defaultNotice.set(
            `Assigned ${this.shiftName(defShift)} session on HD-${this.pad2(defMachine)} is unavailable on this date. Select another session or machine.`
          );
        }
      } else {
        this.defaultNotice.set(
          `Assigned machine HD-${this.pad2(defMachine)} is unavailable on this date. Select an alternate ready machine.`
        );
      }
      return;
    }

    if (defShift) {
      const freeMatch = this.eligibleMachines().find(m => this.isAvailable(m.id, defShift));
      if (freeMatch) {
        this.selectedMachine.set(String(freeMatch.id));
        this.selectedShift.set(defShift);
      }
    }
  }

  shiftName(code: ShiftCode): string {
    return this.shifts.find(s => s.code === code)?.name || code;
  }

  readonly eligibleMachines = computed(() =>
    this.machines().filter(m => poolMachineIds(this.pool()).includes(m.id))
  );

  poolLabel = () => schedulingPoolLabel(this.pool());
  formattedDate = () =>
    new Date(`${this.date()}T00:00:00`).toLocaleDateString('en-GB', {
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  pad2 = (v: number | string) => String(v).padStart(2, '0');
  num = (v: string) => Number(v);

  isAvailable(machineId: number, code: string): boolean {
    return freeSchedulingMachines(this.pool(), this.machines(), this.bookings(), this.patientName(), this.date(), code).some(
      m => m.id === machineId
    );
  }

  machineShiftCount(machineId: number): number {
    return this.shifts.filter(s => this.isAvailable(machineId, s.code)).length;
  }

  pickMachine(machineId: number): void {
    this.selectedMachine.set(String(machineId));
    const defShift = this.defaultShift();
    this.selectedShift.set(defShift && this.isAvailable(machineId, defShift) ? defShift : '');
  }

  machineBtnClass(machineId: number): string {
    const count = this.machineShiftCount(machineId);
    const tone = !count
      ? 'border-slate-300 bg-slate-100 text-slate-600'
      : count === 3
        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
        : 'border-amber-300 bg-amber-50 text-amber-900';
    const ring = this.selectedMachine() === String(machineId) ? ' ring-2 ring-[#6B1D2F]' : '';
    return `min-h-28 rounded-xl border p-4 text-center focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer disabled:cursor-not-allowed ${tone}${ring}`;
  }

  shiftBtnClass(code: string): string {
    const free = this.isAvailable(Number(this.selectedMachine()), code);
    const tone = free ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-300 bg-slate-100 text-slate-600';
    const ring = this.selectedShift() === code ? ' ring-2 ring-[#6B1D2F]' : '';
    return `min-h-20 rounded-lg border p-3 text-sm focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer disabled:cursor-not-allowed ${tone}${ring}`;
  }

  confirmSelection(): void {
    this.selectSlot.emit({
      date: this.date(),
      shift: this.selectedShift(),
      machine: this.selectedMachine(),
    });
  }
}

@Component({
  selector: 'app-clean-scheduling-calendar',
  standalone: true,
  imports: [MonthYearSelectorsComponent, SessionSelectionPopupComponent],
  template: `
    <section class="space-y-4 rounded-xl border border-slate-200 bg-white p-3 md:p-4">
      @if (pool() !== 'Isolation Group S') {
        <p class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          Allocated Pool: {{ poolLabel() }} (locked)
        </p>
      }
      <div class="mx-auto w-full max-w-3xl space-y-3">
        <app-month-year-selectors [value]="month()" (valueChange)="onMonthChange($event)" />
        <div aria-label="Daily session availability" class="grid grid-cols-7 gap-1 md:gap-2">
          @for (day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; track day) {
            <span class="py-1 text-center text-xs font-semibold text-slate-600">{{ day }}</span>
          }
          @for (blank of leadingBlanks(); track $index) {
            <span aria-hidden="true"></span>
          }
          @for (cell of dayCells(); track cell.date) {
            <button
              type="button"
              [disabled]="!cell.canBook"
              [attr.aria-pressed]="value().date === cell.date"
              (click)="popupDate.set(cell.date)"
              [class]="cell.btnClass"
            >
              {{ cell.dayNum }}
            </button>
          }
        </div>
      </div>

      @if (!readyMachinesCount()) {
        <p role="status" class="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          No ready machines in this pool. Await safety clearance{{ pool() === 'Isolation Group S' ? ' or escalate to the clinical team' : '' }}.
        </p>
      }

      @if (suggestedDate()) {
        <p class="rounded-lg border border-[#e6cdd5] bg-[#fbf5f7] p-3 text-xs font-medium text-[#6B1D2F]">
          Form-suggested next date: <strong>{{ formatIsoDisplay(suggestedDate()) }}</strong>
          @if (defaultMachineId() || defaultShift()) {
            <span> · Default: {{ defaultMachineId() ? 'HD-' + String(defaultMachineId()!).padStart(2, '0') : 'Any ready machine' }}{{ defaultShift() ? ' · ' + shiftTitle(defaultShift()!) : '' }}</span>
          }
        </p>
      }

      @if (value().date && value().machine) {
        <div class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
          <p class="font-semibold">Selected session</p>
          <p class="mt-1">{{ selectedSummary() }}</p>
        </div>
      }

      @if (popupDate()) {
        <app-session-selection-popup
          [date]="popupDate()"
          [pool]="pool()"
          [machines]="machines()"
          [bookings]="bookings()"
          [patientName]="patientName()"
          [defaultMachineId]="defaultMachineId()"
          [defaultShift]="defaultShift()"
          (close)="popupDate.set('')"
          (selectSlot)="onSlotPicked($event)"
        />
      }
    </section>
  `,
})
export class CleanSchedulingCalendarComponent implements OnInit {
  readonly pool = input.required<string>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();
  readonly patientName = input.required<string>();
  readonly value = input.required<IntakeSlot>();
  readonly defaultMachineId = input<number | undefined>(undefined);
  readonly defaultShift = input<ShiftCode | undefined>(undefined);
  readonly suggestedDate = input<string>('');
  readonly slotChange = output<IntakeSlot>();

  readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly popupDate = signal('');

  ngOnInit(): void {
    const sug = this.suggestedDate();
    if (/^\d{4}-\d{2}-\d{2}$/.test(sug)) {
      const [y, m] = sug.split('-').map(Number);
      this.month.set(new Date(y, m - 1, 1));
    }
  }

  formatIsoDisplay(iso: string): string {
    return new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  }

  shiftTitle(code: ShiftCode): string {
    return CLINICAL_SHIFTS.find(s => s.code === code)?.name || code;
  }

  protected readonly String = String;

  poolLabel = () => schedulingPoolLabel(this.pool());
  readyMachinesCount = () => readySchedulingMachines(this.pool(), this.machines()).length;

  leadingBlanks = computed(() => {
    const count = (this.month().getDay() + 6) % 7;
    return Array.from({ length: count });
  });

  dayCells = computed(() => {
    const m = this.month();
    const totalDays = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const poolMachines = this.machines().filter(mac => poolMachineIds(this.pool()).includes(mac.id));
    return Array.from({ length: totalDays }, (_, i) => {
      const dayNum = i + 1;
      const day = new Date(m.getFullYear(), m.getMonth(), dayNum);
      const date = localDateKey(day);
      const avail = calendarAvailability(poolMachines, this.bookings(), date);
      const color = calendarAvailabilityTone(avail);
      const canBook = CLINICAL_SHIFTS.some(
        sh => freeSchedulingMachines(this.pool(), this.machines(), this.bookings(), this.patientName(), date, sh.code).length > 0
      );
      const selectedRing =
        this.value().date === date
          ? ' ring-2 ring-[#6B1D2F]'
          : this.suggestedDate() === date
            ? ' border-2 border-dashed border-[#6B1D2F]'
            : '';
      return {
        dayNum,
        date,
        canBook,
        btnClass: `flex min-h-14 min-w-0 items-center justify-center rounded-lg border px-0.5 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer disabled:cursor-not-allowed ${color}${selectedRing}`,
      };
    });
  });

  onMonthChange(next: Date): void {
    this.month.set(next);
    this.slotChange.emit({ date: '', shift: 'MR', machine: '' });
  }

  onSlotPicked(slot: IntakeSlot): void {
    this.slotChange.emit(slot);
    this.popupDate.set('');
  }

  selectedSummary(): string {
    const v = this.value();
    const dateStr = new Date(`${v.date}T00:00:00`).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const shiftName = CLINICAL_SHIFTS.find(s => s.code === v.shift)?.name || v.shift;
    const bay = this.machines().find(m => m.id === Number(v.machine))?.bay || '';
    return `${dateStr} · ${shiftName} · HD-${String(v.machine).padStart(2, '0')} · Bay ${bay}`;
  }
}

@Component({
  selector: 'app-clinical-scheduling-modal',
  standalone: true,
  imports: [DialogComponent, CleanSchedulingCalendarComponent],
  template: `
    <app-dialog title="Dialysis Slot Reservation" [wide]="true" (close)="close.emit()">
      <form class="mx-auto max-w-3xl space-y-4" (submit)="submit($event)">
        <header class="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 class="text-lg font-semibold">{{ patient().name }}</h3>
          <p class="mt-1 font-mono text-sm text-slate-600">{{ patient().id }}</p>
          <p class="mt-2 text-sm font-semibold text-emerald-800">Doctor's Cleared Pool: {{ poolLabel() }}</p>
          @if (assignment().machineId || assignment().shift) {
            <p class="mt-1 text-xs font-medium text-[#6B1D2F]">
              Assigned default: {{ assignment().machineId ? 'HD-' + String(assignment().machineId!).padStart(2, '0') : 'No machine yet' }}{{ assignment().shift ? ' · ' + defaultShiftName() + ' Shift' : '' }}
            </p>
          }
        </header>
        <app-clean-scheduling-calendar
          [pool]="patient().pool"
          [machines]="machines()"
          [bookings]="bookings()"
          [patientName]="patient().name"
          [defaultMachineId]="assignment().machineId"
          [defaultShift]="assignment().shift"
          [suggestedDate]="suggestedNextDate()"
          [value]="slot()"
          (slotChange)="onSlotChange($event)"
        />
        @if (error()) {
          <p role="alert" class="text-sm text-red-800">{{ error() }}</p>
        }
        <button
          type="submit"
          [disabled]="!slot().date || !slot().machine || !isDemographicsValid() || !isVitalsValid()"
          [class]="primaryCls"
        >
          Confirm & Submit Schedule
        </button>
      </form>
    </app-dialog>
  `,
})
export class ClinicalSchedulingModalComponent {
  readonly patient = input.required<ClinicalRecord>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();
  readonly close = output<void>();
  readonly reserve = output<{ record: ClinicalRecord; booking: Booking }>();

  readonly slot = signal<IntakeSlot>({ date: '', shift: 'MR', machine: '' });
  readonly error = signal('');
  readonly primaryCls = PRIMARY_CLS;
  protected readonly String = String;

  readonly assignment = computed(() => resolvePatientAssignment(this.patient(), this.bookings()));
  readonly suggestedNextDate = computed(
    () => patientNextSchedules(this.patient(), this.bookings(), this.machines()).find(s => s.source !== 'Confirmed')?.isoDate || ''
  );

  defaultShiftName(): string {
    const code = this.assignment().shift;
    return CLINICAL_SHIFTS.find(s => s.code === code)?.name || code || '';
  }

  poolLabel = () => schedulingPoolLabel(this.patient().pool);
  isDemographicsValid = () => validDemographics(this.patient());
  isVitalsValid = () => validVitals(this.patient().vitals);

  onSlotChange(next: IntakeSlot): void {
    this.slot.set(next);
    this.error.set('');
  }

  submit(event: Event): void {
    event.preventDefault();
    const p = this.patient();
    const s = this.slot();
    const machine = freeSchedulingMachines(p.pool, this.machines(), this.bookings(), p.name, s.date, s.shift).find(
      m => m.id === Number(s.machine)
    );
    if (!validDemographics(p) || !validVitals(p.vitals)) {
      this.error.set('Complete age, sex and Doctor-entered vitals before scheduling.');
      return;
    }
    if (!machine || p.status !== 'Pending Schedule') {
      this.error.set('This slot is no longer available. Choose another date, shift, or ready machine.');
      return;
    }
    const shiftObj = CLINICAL_SHIFTS.find(sh => sh.code === s.shift)!;
    const sessionId = createSessionId(p.uhid || p.id, machine, s.date, s.shift, nextSessionSequence(this.bookings()));
    const dateLabel = new Date(`${s.date}T00:00:00`).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    this.reserve.emit({
      record: {
        ...p,
        status: 'Scheduled',
        sessionId,
        assignedMachineId: machine.id,
        assignedShift: shiftObj.code as ShiftCode,
        scheduledAt: new Date().toISOString(),
        schedule: `${dateLabel} · ${shiftObj.time} (${shiftObj.name} Shift) · Machine HD-${String(machine.id).padStart(2, '0')} · Bay ${machine.bay} · ${p.pool}`,
      },
      booking: {
        id: sessionId,
        patient: p.name,
        date: s.date,
        shift: s.shift,
        machine: machine.id,
        status: 'Confirmed',
      },
    });
  }
}
