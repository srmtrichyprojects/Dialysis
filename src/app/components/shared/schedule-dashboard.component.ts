import { Component, ElementRef, HostListener, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  CLINICAL_SEEDS,
  CLINICAL_SHIFTS,
  FLEET,
  INPUT_CLS,
  MACHINE_GROUP_NAMES,
  Machine,
  PANEL_CLS,
  PATIENTS,
  PATIENT_PROFILES,
  PRIMARY_CLS,
  TECHNICIAN_CLINICAL_SEEDS,
  TECHNICIAN_SLOTS,
  TONES,
  VERIFICATION_SEEDS,
  calendarAvailability,
  calendarAvailabilityTone,
  categoryForPool,
  createSessionId,
  localDateKey,
  machinePoolName,
  patientCriticalAlert,
  pendingClinicalFormsForRole,
  saveFile,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { BadgeComponent } from './badge.component';
import { MonthYearSelectorsComponent } from './clean-scheduling-calendar.component';
import { IconComponent } from './icon.component';

interface SessionSlotMeta {
  code: 'MR' | 'AF' | 'EV';
  title: string;
  timeRange: string;
}

function demoBookingsForMonth(month: Date, machines: Machine[]): Booking[] {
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
        patient: PATIENTS[(machine.id + day) % PATIENTS.length],
        status: 'Confirmed' as const,
        duration: 4,
        dialyzer: 'High-flux F6',
      }))
    );
  });
}

@Component({
  selector: 'app-schedule-dashboard',
  standalone: true,
  imports: [FormsModule, BadgeComponent, MonthYearSelectorsComponent, IconComponent],
  template: `
    <div class="space-y-4">
      @if (!selectedDate()) {
        <!-- LEVEL 1 SWITCHER: BOOKINGS CALENDAR vs MONTHLY ATTENDANCE SHEET -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="inline-flex rounded-xl border border-[#e5dfe2] bg-[#f8f5f7] p-1">
            <button
              type="button"
              (click)="dashboardMode.set('calendar')"
              [class]="
                'rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ' +
                (dashboardMode() === 'calendar' ? 'bg-[#6B1D2F] text-white shadow-xs' : 'text-slate-700 hover:text-slate-950')
              "
            >
              Bookings Calendar
            </button>
            <button
              type="button"
              (click)="dashboardMode.set('attendance')"
              [class]="
                'rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ' +
                (dashboardMode() === 'attendance' ? 'bg-[#6B1D2F] text-white shadow-xs' : 'text-slate-700 hover:text-slate-950')
              "
            >
              Monthly Attendance Sheet
            </button>
          </div>
        </div>

        @if (dashboardMode() === 'attendance') {
          <!-- MONTHLY DIALYSIS PATIENT MACHINE ATTENDANCE CALENDAR SHEET -->
          <section [class]="panelCls + ' space-y-5 p-4 md:p-5'">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div class="flex flex-wrap items-end gap-3">
                <app-month-year-selectors [value]="month()" (valueChange)="onMonthChange($event)" />
                <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                  Machine ID &amp; Station
                  <select
                    aria-label="Select machine for monthly attendance sheet"
                    [disabled]="technicianScope()"
                    [class]="inputCls + ' w-auto!'"
                    [ngModel]="attendanceMachineId()"
                    (ngModelChange)="attendanceMachineId.set(+$event)"
                  >
                    @for (m of baseMachines(); track m.id) {
                      <option [value]="m.id">HD-{{ pad(m.id) }} · Bay {{ m.bay }}</option>
                    }
                  </select>
                </label>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" [class]="btnCls" (click)="downloadAttendanceCsv()">
                  <app-icon name="download" className="h-4 w-4" />Download CSV
                </button>
                <button type="button" [class]="primaryCls" (click)="downloadAttendanceHtmlSheet()">
                  <app-icon name="download" className="h-4 w-4" />Download Sheet
                </button>
              </div>
            </div>

            <!-- Paper-Replica Sheet View -->
            <div class="overflow-x-auto rounded-xl border border-slate-300 bg-white p-4">
              <div class="mb-3 text-center">
                <p class="text-sm font-bold tracking-wide text-slate-900">TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE</p>
                <p class="text-[11px] text-slate-600">SRM Nagar, Trichy - Chennai Highway, Irungalur, Trichy - 621 105. (Accredited with NAAC A+ Grade)</p>
                <h3 class="mt-2 text-xs font-bold uppercase tracking-wider text-slate-900">
                  MONTHLY DIALYSIS PATIENT MACHINE ATTENDANCE CALENDAR - {{ month().getFullYear() }}
                </h3>
              </div>

              <div class="grid grid-cols-1 border-x border-t border-slate-700 text-xs font-semibold text-slate-900 sm:grid-cols-2">
                <div class="border-b border-slate-700 px-3 py-2 sm:border-r">
                  MACHINE ID &amp; STATION : <span class="ml-1 font-mono">{{ attendanceSheetHeader().machineStation }}</span>
                </div>
                <div class="border-b border-slate-700 px-3 py-2">
                  AFTER USE CLEANING LOG ID : <span class="ml-1 font-mono">{{ attendanceSheetHeader().cleaningLogId }}</span>
                </div>
              </div>

              <table class="w-full min-w-[1060px] border-collapse border border-slate-700 text-center text-xs">
                <thead class="bg-slate-100 font-semibold text-slate-900">
                  <tr>
                    <th class="border border-slate-700 px-2 py-2">Scheduled date</th>
                    <th class="border border-slate-700 px-2 py-2">Shift</th>
                    <th class="border border-slate-700 px-2 py-2">Patient Name &amp; UHID Label</th>
                    <th class="border border-slate-700 px-2 py-2">Serology Report</th>
                    <th class="border border-slate-700 px-2 py-2">Planned time</th>
                    <th class="border border-slate-700 px-2 py-2">Attendance Status (Yes/No) If Missed Reason</th>
                    <th class="border border-slate-700 px-2 py-2">Arrival Time</th>
                    <th class="border border-slate-700 px-2 py-2">Dialysis Session ID</th>
                    <th class="border border-slate-700 px-2 py-2">Actual machine ID</th>
                    <th class="border border-slate-700 px-2 py-2">HD Start Time</th>
                    <th class="border border-slate-700 px-2 py-2">HD Finish Time</th>
                    <th class="border border-slate-700 px-2 py-2">Technician Sign</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of attendanceRows(); track row.dateIso + '-' + row.shiftCode) {
                    <tr>
                      @if (row.showDateCell) {
                        <td [attr.rowspan]="row.dateRowSpan" class="border border-slate-700 bg-slate-50 px-2 py-2 font-mono font-semibold text-slate-900">
                          {{ row.dateFormatted }}
                        </td>
                      }
                      <td class="border border-slate-700 px-2 py-2 font-semibold">{{ row.shiftCode }}</td>
                      <td class="border border-slate-700 px-2 py-2 text-left">{{ row.patientLabel }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.serology }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.plannedTime }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.attendance }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.arrivalTime }}</td>
                      <td class="border border-slate-700 px-2 py-2 font-mono text-[11px]">{{ row.sessionId }}</td>
                      <td class="border border-slate-700 px-2 py-2 font-mono">{{ row.actualMachine }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.hdStartTime }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.hdFinishTime }}</td>
                      <td class="border border-slate-700 px-2 py-2">{{ row.technicianSign }}</td>
                    </tr>
                  }
                  @if (!attendanceRows().length) {
                    <tr>
                      <td colspan="12" class="border border-slate-700 p-6 text-center text-slate-600">
                        No scheduled dialysis sessions found for HD-{{ pad(attendanceMachineId()) }} in this month.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        } @else {
        <!-- LEVEL 1: MONTHLY BOOKINGS CALENDAR -->
        <section [class]="panelCls + ' p-4 md:p-5'">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-lg font-semibold">
                {{ technicianScope() ? 'HD-04 Machine Schedule Calendar' : 'Dialysis Bookings Calendar' }}
              </h2>
            </div>
            <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
              {{
                technicianScope()
                  ? 'Assigned machine · HD-04-6TRV'
                  : baseMachines().length + ' machines · Month overview'
              }}
            </span>
          </div>

          <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
            <app-month-year-selectors [value]="month()" (valueChange)="onMonthChange($event)" />
            @if (!technicianScope()) {
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Pool filter
                <select
                  aria-label="Filter calendar by machine category"
                  [class]="inputCls + ' w-auto! max-w-full'"
                  [ngModel]="pool()"
                  (ngModelChange)="pool.set($event)"
                >
                  <option value="All categories">All categories</option>
                  @for (name of groupNames; track name) {
                    <option [value]="name">{{ name }}</option>
                  }
                </select>
              </label>
            }
          </div>

          <div class="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
            <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>All / &gt;50% slots available</span>
            <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>Partially booked (≤50% free)</span>
            <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-red-500"></span>Fully booked</span>
          </div>

          <div class="grid grid-cols-7 gap-1.5 md:gap-2">
            @for (d of weekdays; track d) {
              <span class="py-1.5 text-center text-xs font-semibold text-slate-600">{{ d }}</span>
            }
            @for (b of blanks(); track b) {
              <div></div>
            }
            @for (cell of dayCells(); track cell.key) {
              <button
                type="button"
                [attr.aria-label]="cell.key + ', ' + cell.bookedCount + ' bookings, ' + cell.availability.available + ' of ' + cell.availability.total + ' slots available'"
                (click)="openDate(cell.key)"
                [class]="
                  'flex min-h-16 min-w-0 flex-col items-start justify-between rounded-xl border p-2 text-left transition hover:ring-2 hover:ring-[#6B1D2F]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] md:min-h-20 md:p-2.5 cursor-pointer ' +
                  cell.tone +
                  (cell.isToday ? ' ring-2 ring-[#6B1D2F] ring-offset-1' : '')
                "
              >
                <div class="flex w-full items-center justify-between gap-1">
                  <span class="text-sm font-bold">{{ cell.day }}</span>
                  @if (cell.isToday) {
                    <span class="hidden rounded bg-[#6B1D2F] px-1.5 py-0.5 text-[10px] font-semibold text-white sm:inline">Today</span>
                  }
                </div>
                <span class="mt-1 block w-full truncate text-[11px] font-medium">
                  @if (cell.bookedCount > 0) {
                    {{ cell.bookedCount }} {{ cell.bookedCount === 1 ? 'booking' : 'bookings' }}
                  } @else {
                    All free
                  }
                </span>
              </button>
            }
          </div>
        </section>
        }
      } @else if (!selectedMachineId()) {
        <!-- LEVEL 2: MACHINE GRID FOR SELECTED DATE -->
        <section [class]="panelCls">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 md:p-5">
            <div class="flex flex-wrap items-center gap-3">
              <button type="button" [class]="btnCls" (click)="backToCalendar()">
                <app-icon name="chevron" className="h-4 w-4" />
                Back to Calendar
              </button>
              <div>
                <h2 class="text-lg font-semibold">{{ formattedSelectedDate() }}</h2>
                <p class="mt-0.5 text-sm text-slate-600">
                  {{
                    technicianScope()
                      ? 'Assigned machine HD-04 · Click machine to inspect scheduled sessions'
                      : dayTotalBookings() + ' booked ' + (dayTotalBookings() === 1 ? 'session' : 'sessions') + ' across ' + visibleDateMachines().length + ' machines · Click a machine to view patients by session'
                  }}
                </p>
              </div>
            </div>
            <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
              {{ dayTotalBookings() }} scheduled today
            </span>
          </div>

          @if (!technicianScope()) {
            <div class="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
              <div
                role="tablist"
                aria-label="Filter machines by pool"
                class="flex min-w-0 flex-wrap gap-2 [&>button]:shrink-0 [&>button]:whitespace-nowrap [&>button]:px-3.5"
              >
                @for (tab of poolTabs; track tab) {
                  <button
                    type="button"
                    role="tab"
                    [attr.aria-selected]="pool() === tab"
                    (click)="pool.set(tab)"
                    [class]="btnCls + (pool() === tab ? ' border-[#6B1D2F]! bg-[#f7edf0]! text-[#6B1D2F]' : '')"
                  >
                    {{ tab === 'All categories' ? 'All Machines (' + baseMachines().length + ')' : tab + ' (' + countMachinesInGroup(tab) + ')' }}
                  </button>
                }
              </div>

              <div class="relative shrink-0" #bayDropdownWrap>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  [attr.aria-expanded]="bayMenuOpen()"
                  (click)="toggleBayMenu($event)"
                  [class]="btnCls + ' px-3.5' + (bay() !== 'All Bays' ? ' border-[#6B1D2F]! bg-[#f7edf0]! text-[#6B1D2F]' : '')"
                >
                  <span>{{ bay() === 'All Bays' ? 'Bay' : 'Bay · ' + bay() }}</span>
                  <app-icon
                    name="chevron"
                    [className]="'h-4 w-4 transition-transform duration-150 ' + (bayMenuOpen() ? 'rotate-90' : '-rotate-90')"
                  />
                </button>

                @if (bayMenuOpen()) {
                  <div
                    role="listbox"
                    aria-label="Filter machines by bay"
                    class="absolute left-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-[#e5dfe2] bg-white py-1.5 shadow-[0_12px_28px_-6px_rgba(45,25,34,0.16)]"
                  >
                    @for (option of bayOptions; track option) {
                      <button
                        type="button"
                        role="option"
                        [attr.aria-selected]="bay() === option"
                        (click)="selectBay(option)"
                        [class]="
                          'flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer ' +
                          (bay() === option
                            ? 'bg-[#f7edf0] font-semibold text-[#6B1D2F]'
                            : 'font-medium text-slate-700 hover:bg-[#faf6f7] hover:text-[#6B1D2F]')
                        "
                      >
                        <span>{{ option }}</span>
                        @if (bay() === option) {
                          <app-icon name="check" className="h-4 w-4 text-[#6B1D2F]" />
                        }
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          }

          <div class="grid gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:p-5">
            @if (visibleDateMachines().length === 0) {
              <p class="col-span-full rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                No machines match the selected pool and bay filters.
              </p>
            }
            @for (m of visibleDateMachines(); track m.id) {
              @let mBookings = bookingsForMachineOnSelectedDate(m.id);
              <button
                type="button"
                (click)="openMachine(m.id)"
                class="group min-w-0 rounded-2xl border border-[#e7e1e6] bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6B1D2F]/60 hover:shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer"
              >
                <div class="mb-3 flex items-center justify-between gap-2">
                  <span [class]="'rounded-lg border p-2 ' + statusTone(m.status)">
                    <app-icon name="machine" />
                  </span>
                  <span class="rounded-md bg-[#f7edf0] px-2 py-1 text-xs font-semibold text-[#6B1D2F]">
                    {{ poolDisplayName(m.pool) }}
                  </span>
                </div>
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <h3 class="font-semibold text-slate-900 group-hover:text-[#6B1D2F]">HD-{{ pad(m.id) }}-6TRV</h3>
                    <p class="mt-0.5 text-sm text-slate-600">Bay {{ m.bay }} · {{ poolShort(m.pool) }}</p>
                  </div>
                  <span
                    [class]="
                      'rounded-full border px-2.5 py-1 text-xs font-semibold ' +
                      (mBookings.length === 3 ? tones.HOLD : mBookings.length > 0 ? tones['PENDING VERIFICATION'] : tones.READY)
                    "
                  >
                    {{ mBookings.length }}/3 booked
                  </span>
                </div>

                <div class="mt-3">
                  <app-badge [status]="m.status" />
                </div>

                <!-- 3 Shift pills preview -->
                <div class="mt-4 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-3">
                  @for (sh of shifts; track sh.code) {
                    @let hasShift = hasShiftBooking(mBookings, sh.code);
                    <span
                      [class]="
                        'rounded-md px-2 py-1 text-center text-[11px] font-semibold ' +
                        (hasShift ? 'bg-[#f7edf0] text-[#6B1D2F] border border-[#e3c3ce]' : 'bg-emerald-50 text-emerald-800 border border-emerald-200')
                      "
                    >
                      {{ sh.code }} · {{ hasShift ? 'Booked' : 'Free' }}
                    </span>
                  }
                </div>

                <p class="mt-3 flex items-center justify-between text-xs font-semibold text-[#6B1D2F]">
                  <span>View session bookings</span>
                  <app-icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </p>
              </button>
            }
          </div>
        </section>
      } @else {
        <!-- LEVEL 3: DAY BOOKINGS BY SESSION FOR SELECTED MACHINE -->
        @if (selectedMachine(); as m) {
          <div class="space-y-4">

            <section [class]="panelCls + ' flex flex-wrap items-center justify-between gap-4 p-4 md:p-5'">
              <div class="flex items-center gap-3.5">
                <span class="rounded-xl bg-[#f7edf0] p-3 text-[#6B1D2F]">
                  <app-icon name="machine" className="h-7 w-7" />
                </span>
                <div>
                  <h2 class="text-xl font-semibold">HD-{{ pad(m.id) }}-6TRV · Bay {{ m.bay }}</h2>
                  <p class="mt-1 text-sm text-slate-600">
                    {{ poolDisplayName(m.pool) }} ({{ poolShort(m.pool) }}) ·
                    {{ m.technician || (m.id === 4 ? 'Tech Ramesh' : 'Assigned team') }}
                  </p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-3">
                <app-badge [status]="m.status" />
                <span class="rounded-full bg-[#f7edf0] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
                  {{ bookingsForMachineOnSelectedDate(m.id).length }} / 3 sessions booked
                </span>
              </div>
            </section>

            <section class="grid gap-4 md:grid-cols-3">
              @for (sh of shifts; track sh.code) {
                @let sessionBookings = shiftBookingsForSelectedMachine(sh.code);
                <article [class]="panelCls + ' flex h-full flex-col overflow-hidden'">
                  <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
                    <div class="min-w-0">
                      <h3 class="text-base font-semibold text-slate-900">{{ sh.title }}</h3>
                      <p class="mt-0.5 text-xs font-medium text-slate-600">{{ sh.timeRange }} · Code {{ sh.code }}</p>
                    </div>
                    <span
                      [class]="
                        'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ' +
                        (sessionBookings.length ? tones['IN-SESSION'] : tones.READY)
                      "
                    >
                      {{ sessionBookings.length ? 'Scheduled (' + sessionBookings.length + ')' : 'Available' }}
                    </span>
                  </header>

                  <div class="flex flex-1 flex-col p-4">
                    @if (sessionBookings.length) {
                      <div class="space-y-3">
                        @for (b of sessionBookings; track b.id) {
                          @let details = patientDetailsForBooking(b, m);
                          <div
                            [class]="
                              'rounded-xl border bg-white p-3.5 ' +
                              (details.criticalAlert
                                ? 'border-red-700 bg-red-50 ring-2 ring-red-300 shadow-[0_0_0_4px_rgba(185,28,28,0.16)]'
                                : 'border-slate-200')
                            "
                          >
                            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                              <div class="min-w-0">
                                <div class="flex flex-wrap items-baseline gap-1.5">
                                  <span class="font-mono text-sm font-medium text-slate-700">{{ details.uhid }}</span>
                                  <span aria-hidden="true" class="text-slate-400">·</span>
                                  @if (state.role() !== 'Patient') {
                                    <button
                                      type="button"
                                      class="text-left text-base font-semibold text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer"
                                      (click)="openPatientProfile(details.uhidOrKey)"
                                    >
                                      {{ b.patient }}
                                    </button>
                                  } @else {
                                    <span class="text-base font-semibold text-slate-900">{{ b.patient }}</span>
                                  }
                                </div>
                                <p class="mt-1 break-all font-mono text-xs text-slate-600">Session ID · {{ b.id }}</p>
                              </div>
                              <span class="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                                {{ b.status || 'Confirmed' }}
                              </span>
                            </div>

                            <dl class="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                              <div>
                                <dt class="text-xs text-slate-600">Nephrologist</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.nephrologist }}</dd>
                              </div>
                              <div>
                                <dt class="text-xs text-slate-600">Eligible Pool</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.poolLabel }}</dd>
                              </div>
                              <div>
                                <dt class="text-xs text-slate-600">Vascular Access</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.access }}</dd>
                              </div>
                              <div>
                                <dt class="text-xs text-slate-600">Diagnosis</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.diagnosis }}</dd>
                              </div>
                              <div>
                                <dt class="text-xs text-slate-600">Duration / Dialyzer</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.prescription }}</dd>
                              </div>
                              <div>
                                <dt class="text-xs text-slate-600">Attending Doctor</dt>
                                <dd class="mt-0.5 text-sm font-medium">{{ details.doctor }}</dd>
                              </div>
                            </dl>

                            @if (details.criticalAlert) {
                              <div class="mt-3 flex items-start gap-2 rounded-lg border-2 border-red-700 bg-red-100 px-3 py-2.5 text-xs text-red-950 shadow-sm">
                                <app-icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-red-800" />
                                <p class="min-w-0 font-semibold leading-5 break-words">
                                  Critical alert: {{ details.criticalAlert }}
                                </p>
                              </div>
                            }

                            <div class="mt-3 border-t border-slate-100 pt-2.5">
                              <p class="text-xs font-semibold text-slate-600">Pending</p>
                              @if (details.pendingForms.length) {
                                <ul class="mt-1 space-y-0.5 text-xs font-medium text-slate-800">
                                  @for (formTitle of details.pendingForms; track formTitle) {
                                    <li>{{ formTitle }}</li>
                                  }
                                </ul>
                              } @else {
                                <p class="mt-1 text-xs text-slate-500">No pending forms</p>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    } @else {
                      <div class="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center text-sm text-emerald-900">
                        <p class="font-medium">Available</p>
                        <p class="mt-1 text-xs text-emerald-800">No patient scheduled for the {{ sh.title.toLowerCase() }}.</p>
                      </div>
                    }
                  </div>
                </article>
              }
            </section>

            <div class="flex justify-end">
              <button type="button" [class]="btnCls" (click)="backToMachines()">
                <app-icon name="chevron" className="h-4 w-4" />
                Back to Machines
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class ScheduleDashboardComponent {
  readonly state = inject(DialysisStateService);
  readonly technicianScope = input(false);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly tones = TONES;
  readonly groupNames = MACHINE_GROUP_NAMES;
  readonly poolTabs: readonly string[] = ['All categories', ...MACHINE_GROUP_NAMES];
  readonly bayOptions = ['All Bays', 'Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5', 'Bay 6', 'Bay 7'] as const;
  readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  readonly shifts: SessionSlotMeta[] = [
    { code: 'MR', title: 'Morning Session', timeRange: '08:00 AM – 12:00 PM' },
    { code: 'AF', title: 'Afternoon Session', timeRange: '01:00 PM – 05:00 PM' },
    { code: 'EV', title: 'Evening Session', timeRange: '06:00 PM – 10:00 PM' },
  ];

  readonly todayKey = localDateKey(new Date());
  readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly dashboardMode = signal<'calendar' | 'attendance'>('calendar');
  readonly attendanceMachineId = signal(4);
  readonly pool = signal('All categories');
  readonly bay = signal<string>('All Bays');
  readonly bayMenuOpen = signal(false);
  readonly bayDropdownWrap = viewChild<ElementRef<HTMLElement>>('bayDropdownWrap');
  readonly selectedDate = signal('');
  readonly selectedMachineId = signal<number | null>(null);

  /** Machines belonging to this portal scope (only HD-04 for Technician, full fleet otherwise). */
  readonly baseMachines = computed<Machine[]>(() => {
    const all = this.state.machines();
    return this.technicianScope() ? all.filter(m => m.id === 4) : all;
  });

  readonly scopedMachines = computed<Machine[]>(() => {
    const base = this.baseMachines();
    if (this.technicianScope() || this.pool() === 'All categories') return base;
    return base.filter(m => machinePoolName(m.pool) === this.pool());
  });

  readonly sessions = computed<Booking[]>(() => {
    const m = this.month();
    const allMachines = this.state.machines();
    const bookings = this.state.bookings();

    // Sample clinical bookings across dates in the viewed month
    const monthlySamples: Booking[] = [
      { day: 5, shift: 'MR', machine: 4, patient: PATIENTS[0] },
      { day: 9, shift: 'AF', machine: 1, patient: PATIENTS[1] },
      { day: 13, shift: 'MR', machine: 16, patient: PATIENTS[2] },
      { day: 18, shift: 'MR', machine: 4, patient: 'Selvi Kumar' },
      { day: 18, shift: 'AF', machine: 4, patient: 'K. Venkatesh' },
      { day: 18, shift: 'MR', machine: 7, patient: 'S. Anitha' },
      { day: 18, shift: 'EV', machine: 7, patient: PATIENTS[0] },
      { day: 24, shift: 'MR', machine: 19, patient: PATIENTS[3] },
      { day: 28, shift: 'MR', machine: 4, patient: PATIENTS[0] },
      { day: 28, shift: 'AF', machine: 1, patient: PATIENTS[1] },
      { day: 28, shift: 'EV', machine: 16, patient: PATIENTS[2] },
    ].map((s, idx) => {
      const date = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
      const machine = allMachines.find(item => item.id === s.machine) || FLEET[s.machine - 1];
      const profile = PATIENT_PROFILES.find(p => p.name === s.patient);
      return {
        id: createSessionId(profile?.uhid || s.patient, machine, date, s.shift, idx + 1),
        date,
        shift: s.shift,
        machine: s.machine,
        patient: s.patient,
        status: 'Confirmed',
        duration: 4,
        dialyzer: 'High-flux F6',
      };
    });

    // Today's sequential HD-04 slots for Technician & Clinical visibility
    const todaySlots: Booking[] = TECHNICIAN_SLOTS.map((slot, idx) => {
      const shift = idx === 0 ? 'MR' : idx === 1 ? 'AF' : 'EV';
      const machine = allMachines.find(item => item.id === 4) || FLEET[3];
      const rec = this.state.clinicalRecords().find(r => r.id === slot.uhid) || TECHNICIAN_CLINICAL_SEEDS[idx];
      return {
        id: rec?.sessionId || createSessionId(slot.uhid, machine, this.todayKey, shift, idx + 1),
        date: this.todayKey,
        shift,
        machine: 4,
        patient: slot.patient,
        status: (rec?.status === 'Completed' ? 'Completed' : 'Confirmed') as Booking['status'],
        duration: 4,
        dialyzer: 'High-flux F6',
      };
    });

    const demoBookings = demoBookingsForMonth(m, allMachines);
    const merged: Booking[] = [...bookings];
    for (const candidate of [...todaySlots, ...monthlySamples, ...demoBookings]) {
      const clash = merged.some(
        b => b.date === candidate.date && b.machine === candidate.machine && b.shift === candidate.shift
      );
      if (!clash) merged.push(candidate);
    }
    return merged;
  });

  readonly blanks = computed(() => Array.from({ length: (this.month().getDay() + 6) % 7 }, (_, i) => i));

  readonly dayCells = computed(() => {
    const m = this.month();
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const scoped = this.scopedMachines();
    const scopedIds = new Set(scoped.map(item => item.id));
    const sess = this.sessions();
    return Array.from({ length: days }, (_, i) => {
      const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      const availability = calendarAvailability(scoped, sess, key);
      const bookedCount = sess.filter(b => b.date === key && scopedIds.has(b.machine)).length;
      return {
        day: i + 1,
        key,
        bookedCount,
        isToday: key === this.todayKey,
        availability,
        tone: calendarAvailabilityTone(availability),
      };
    });
  });

  readonly visibleDateMachines = computed(() => {
    const list = this.scopedMachines();
    const selectedBay = this.bay();
    if (this.technicianScope() || selectedBay === 'All Bays') return list;
    return list.filter(m => this.machineBayGroup(m.id) === selectedBay);
  });

  readonly dayTotalBookings = computed(() => {
    const date = this.selectedDate();
    if (!date) return 0;
    const ids = new Set(this.visibleDateMachines().map(m => m.id));
    return this.sessions().filter(b => b.date === date && ids.has(b.machine)).length;
  });

  readonly selectedMachine = computed(() =>
    this.baseMachines().find(m => m.id === this.selectedMachineId()) || null
  );

  readonly formattedSelectedDate = computed(() => {
    const d = this.selectedDate();
    if (!d) return '';
    return new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  });

  onMonthChange(next: Date): void {
    this.month.set(next);
  }

  openDate(key: string): void {
    this.selectedDate.set(key);
    this.selectedMachineId.set(null);
    this.bayMenuOpen.set(false);
  }

  backToCalendar(): void {
    this.selectedMachineId.set(null);
    this.selectedDate.set('');
    this.bayMenuOpen.set(false);
  }

  machineBayGroup(machineId: number): string {
    return `Bay ${Math.ceil(machineId / 4)}`;
  }

  toggleBayMenu(event: Event): void {
    event.stopPropagation();
    this.bayMenuOpen.update(open => !open);
  }

  selectBay(option: string): void {
    this.bay.set(option);
    this.bayMenuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.bayMenuOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.bayDropdownWrap()?.nativeElement.contains(target)) {
      this.bayMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.bayMenuOpen()) {
      this.bayMenuOpen.set(false);
    }
  }

  openMachine(machineId: number): void {
    this.selectedMachineId.set(machineId);
  }

  backToMachines(): void {
    this.selectedMachineId.set(null);
  }

  countMachinesInGroup(group: string): number {
    return this.baseMachines().filter(m => machinePoolName(m.pool) === group).length;
  }

  bookingsForMachineOnSelectedDate(machineId: number): Booking[] {
    const date = this.selectedDate();
    return this.sessions().filter(b => b.date === date && b.machine === machineId);
  }

  hasShiftBooking(list: Booking[], shiftCode: string): boolean {
    return list.some(b => b.shift === shiftCode);
  }

  shiftBookingsForSelectedMachine(shiftCode: string): Booking[] {
    const id = this.selectedMachineId();
    if (!id) return [];
    return this.bookingsForMachineOnSelectedDate(id).filter(b => b.shift === shiftCode);
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolDisplayName(pool: string): string {
    return machinePoolName(pool);
  }

  poolShort(pool: string): string {
    return categoryForPool(pool).short;
  }

  statusTone(status: Machine['status']): string {
    return TONES[status];
  }

  patientDetailsForBooking(b: Booking, machine: Machine) {
    const profile = PATIENT_PROFILES.find(p => p.name === b.patient);
    const clinical = this.state
      .clinicalRecords()
      .find(r => r.name === b.patient || r.sessionId === b.id || (profile && (r.id === profile.uhid || r.uhid === profile.uhid)));
    const techSeed = TECHNICIAN_CLINICAL_SEEDS.find(s => s.name === b.patient);
    const seed = CLINICAL_SEEDS.find(s => s.name === b.patient);
    const uhid = clinical?.uhid || clinical?.id || profile?.uhid || techSeed?.id || seed?.id || 'Not recorded';
    const recordForStatus = clinical || techSeed || seed;
    const rawAlert = recordForStatus ? patientCriticalAlert(recordForStatus) : '';
    const criticalAlert = rawAlert ? rawAlert.split(/\r?\n/)[0].trim() : '';
    return {
      uhid,
      uhidOrKey: profile?.uhid || clinical?.id || b.patient,
      nephrologist: clinical ? clinical.doctor || 'Not recorded' : techSeed?.doctor || seed?.doctor || 'Not recorded',
      poolLabel: machinePoolName(clinical?.pool || profile?.pool || machine.pool),
      access: clinical?.access || profile?.access || 'Review patient record',
      diagnosis: clinical?.diagnosis || profile?.diagnosis || seed?.diagnosis || 'Maintenance hemodialysis',
      prescription: `${b.duration || 4} hours · ${b.dialyzer || 'High-flux F6'}`,
      doctor: clinical?.doctor || 'Dr. Meera Raman',
      criticalAlert,
      pendingForms: pendingClinicalFormsForRole(this.state.role(), recordForStatus),
    };
  }

  openPatientProfile(key: string): void {
    this.state.openClinicalPatientByKey(key);
  }

  readonly attendanceSheetHeader = computed(() => {
    const id = this.technicianScope() ? 4 : this.attendanceMachineId();
    const machine = this.state.machines().find(m => m.id === id) || FLEET[id - 1];
    const ev = this.state.evidence()[id];
    const seed = VERIFICATION_SEEDS[id];
    const cleaningLogId = ev?.run || ev?.cycle || seed?.run || seed?.cycle || `CLN-HD${this.pad(id)}`;
    return {
      machineId: id,
      machineStation: `HD-${this.pad(id)} · Bay ${machine?.bay || 'FS1'}`,
      cleaningLogId,
    };
  });

  readonly attendanceRows = computed(() => {
    const m = this.month();
    const prefix = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    const targetMachine = this.technicianScope() ? 4 : this.attendanceMachineId();
    const machine = this.state.machines().find(item => item.id === targetMachine) || FLEET[targetMachine - 1];
    const ev = this.state.evidence()[targetMachine];
    const seed = VERIFICATION_SEEDS[targetMachine];
    const techSignDefault = ev?.cleanedByName || seed?.tech || machine?.technician || 'Assigned Tech';

    const monthBookings = this.sessions().filter(b => b.date.startsWith(prefix) && b.machine === targetMachine);
    const byDate = new Map<string, Booking[]>();
    for (const b of monthBookings) {
      byDate.set(b.date, [...(byDate.get(b.date) || []), b]);
    }
    const sortedDates = [...byDate.keys()].sort();
    const shiftOrder = ['MR', 'AF', 'EV'] as const;

    const rows: {
      dateIso: string;
      dateFormatted: string;
      showDateCell: boolean;
      dateRowSpan: number;
      shiftCode: string;
      patientLabel: string;
      serology: string;
      plannedTime: string;
      attendance: string;
      arrivalTime: string;
      sessionId: string;
      actualMachine: string;
      hdStartTime: string;
      hdFinishTime: string;
      technicianSign: string;
    }[] = [];

    for (const dateIso of sortedDates) {
      const dateFormatted = `${dateIso.slice(8, 10)}.${dateIso.slice(5, 7)}.${dateIso.slice(0, 4)}`;
      const dateBookings = byDate.get(dateIso) || [];
      const activeCodes = shiftOrder.filter(code => dateBookings.some(b => b.shift === code));
      const rowCodes = activeCodes.length ? shiftOrder : [];

      rowCodes.forEach((code, idx) => {
        const b = dateBookings.find(item => item.shift === code);
        const shiftMeta = CLINICAL_SHIFTS.find(s => s.code === code);
        const prof = b ? PATIENT_PROFILES.find(p => p.name === b.patient) : undefined;
        const rec = b
          ? this.state.clinicalRecords().find(r => r.name === b.patient || r.sessionId === b.id || (prof && (r.id === prof.uhid || r.uhid === prof.uhid)))
          : undefined;

        const uhid = rec?.uhid || rec?.id || prof?.uhid || '';
        const hcv = rec?.screening?.['Anti-HCV'] || (rec?.pool === 'HCV' ? 'Pos' : 'Neg');
        const hbv = rec?.screening?.['HBsAg'] || (rec?.pool === 'HBV' ? 'Pos' : 'Neg');
        const serology = b ? `HCV:${hcv || 'Pend'} · HBV:${hbv || 'Pend'}` : '';

        const deviation = rec?.nurseForm?.attendanceDeviations?.find(
          d => d.scheduledDateTime.includes(dateIso) || d.scheduledDateTime.includes(dateFormatted)
        );
        const started = rec?.dialysisStartedAt ? new Date(rec.dialysisStartedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        const finished = rec?.nurseForm?.hdFinished || (rec?.dialysisFinishedAt ? new Date(rec.dialysisFinishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : rec?.completedAt ? new Date(rec.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
        const arrival = rec?.intakeAt ? new Date(rec.intakeAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        const attendance = !b
          ? ''
          : deviation?.reasonContacted
            ? `No · ${deviation.reasonContacted}`
            : rec?.status === 'In Session' || rec?.status === 'Completed' || rec?.dialysisStartedAt
              ? 'Yes'
              : 'Scheduled';

        rows.push({
          dateIso,
          dateFormatted,
          showDateCell: idx === 0,
          dateRowSpan: rowCodes.length,
          shiftCode: code,
          patientLabel: b ? `${b.patient}${uhid ? ' (' + uhid + ')' : ''}` : '—',
          serology,
          plannedTime: b ? shiftMeta?.time || code : '',
          attendance,
          arrivalTime: b ? arrival || '—' : '',
          sessionId: b ? b.id : '',
          actualMachine: b ? `HD-${this.pad(b.machine)}` : '',
          hdStartTime: b ? started || '—' : '',
          hdFinishTime: b ? finished || '—' : '',
          technicianSign: b ? techSignDefault : '',
        });
      });
    }
    return rows;
  });

  downloadAttendanceCsv(): void {
    const hdr = this.attendanceSheetHeader();
    const m = this.month();
    const lines = [
      `"MONTHLY DIALYSIS PATIENT MACHINE ATTENDANCE CALENDAR - ${m.getFullYear()}"`,
      `"MACHINE ID & STATION","${hdr.machineStation}","AFTER USE CLEANING LOG ID","${hdr.cleaningLogId}"`,
      `"Scheduled date","Shift","Patient Name & UHID Label","Serology Report","Planned time","Attendance Status","Arrival Time","Dialysis Session ID","Actual machine ID","HD Start Time","HD Finish Time","Technician Sign"`,
      ...this.attendanceRows().map(r =>
        [
          r.dateFormatted,
          r.shiftCode,
          r.patientLabel,
          r.serology,
          r.plannedTime,
          r.attendance,
          r.arrivalTime,
          r.sessionId,
          r.actualMachine,
          r.hdStartTime,
          r.hdFinishTime,
          r.technicianSign,
        ]
          .map(v => `"${String(v || '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    saveFile(lines.join('\n'), `attendance-calendar-HD${this.pad(hdr.machineId)}-${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}.csv`, 'text/csv;charset=utf-8');
  }

  downloadAttendanceHtmlSheet(): void {
    const hdr = this.attendanceSheetHeader();
    const m = this.month();
    const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const bodyRows = this.attendanceRows()
      .map(
        r => `<tr>
          ${r.showDateCell ? `<td rowspan="${r.dateRowSpan}" class="date-cell">${esc(r.dateFormatted)}</td>` : ''}
          <td>${esc(r.shiftCode)}</td>
          <td style="text-align:left">${esc(r.patientLabel)}</td>
          <td>${esc(r.serology)}</td>
          <td>${esc(r.plannedTime)}</td>
          <td>${esc(r.attendance)}</td>
          <td>${esc(r.arrivalTime)}</td>
          <td class="mono">${esc(r.sessionId)}</td>
          <td class="mono">${esc(r.actualMachine)}</td>
          <td>${esc(r.hdStartTime)}</td>
          <td>${esc(r.hdFinishTime)}</td>
          <td>${esc(r.technicianSign)}</td>
        </tr>`
      )
      .join('\n');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Monthly Dialysis Patient Machine Attendance Calendar - ${m.getFullYear()}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: "Times New Roman", serif; color: #111; margin: 16px; }
  .hdr { text-align: center; margin-bottom: 10px; }
  .hdr h1 { font-size: 15px; margin: 0; letter-spacing: 0.4px; }
  .hdr p { font-size: 11px; margin: 2px 0; }
  .hdr h2 { font-size: 12px; margin: 8px 0 0; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border: 1px solid #222; padding: 5px 6px; text-align: center; vertical-align: middle; }
  th { background: #f3f3f3; font-weight: 700; }
  .meta-row td { text-align: left; font-weight: 700; padding: 6px 8px; }
  .date-cell { writing-mode: vertical-rl; transform: rotate(180deg); font-weight: 700; background: #fafafa; white-space: nowrap; }
  .mono { font-family: monospace; font-size: 10px; }
  @media print { .no-print { display: none; } body { margin: 0; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:10px;text-align:right">
    <button onclick="window.print()" style="padding:6px 14px;font-weight:600;cursor:pointer">Print / Save as PDF</button>
  </div>
  <div class="hdr">
    <h1>TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE</h1>
    <p>SRM Nagar, Trichy - Chennai Highway, Irungalur, Trichy - 621 105. (Accredited with NAAC A+ Grade)</p>
    <p><strong>TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE | DIALYSIS SERVICES</strong></p>
    <h2>MONTHLY DIALYSIS PATIENT MACHINE ATTENDANCE CALENDAR - ${m.getFullYear()}</h2>
  </div>
  <table>
    <tr class="meta-row">
      <td colspan="6">MACHINE ID &amp; STATION : ${esc(hdr.machineStation)}</td>
      <td colspan="6">AFTER USE CLEANING LOG ID : ${esc(hdr.cleaningLogId)}</td>
    </tr>
    <thead>
      <tr>
        <th>Scheduled date</th>
        <th>Shift</th>
        <th>Patient Name &amp; UHID Label</th>
        <th>Serology Report</th>
        <th>Planned time</th>
        <th>Attendance Status (Yes/No) If Missed Reason</th>
        <th>Arrival Time</th>
        <th>Dialysis Session ID</th>
        <th>Actual machine ID</th>
        <th>HD Start Time</th>
        <th>HD Finish Time</th>
        <th>Technician Sign</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows || '<tr><td colspan="12">No bookings recorded for this machine and month.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;
    saveFile(html, `attendance-calendar-HD${this.pad(hdr.machineId)}-${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}.html`, 'text/html;charset=utf-8');
  }
}
