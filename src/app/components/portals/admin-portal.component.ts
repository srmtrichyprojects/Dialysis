import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  HISTORY_DEMOS,
  HistoryEvent,
  HistoryPerson,
  HistoryPhoto,
  INITIAL_USERS,
  INPUT_CLS,
  JR_DOCTOR_OPTIONS,
  MACHINE_GROUP_NAMES,
  MAINTENANCE_CYCLES,
  Machine,
  NURSE_STAFF_OPTIONS,
  PANEL_CLS,
  PG_DOCTOR_OPTIONS,
  PRIMARY_CLS,
  PortalUser,
  ROLES,
  Role,
  SOPConfig,
  Status,
  TECHNICIAN_OPTIONS,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
  TONES,
  WorkHistoryRecord,
  addMaintenanceCycleToIso,
  categoryForPool,
  defaultMachineStaff,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  localDateKey,
  machineMaintenanceSummary,
  machinePoolName,
  machineStatusGroup,
  machineStatusLabel,
  machineStatusText,
  roleLabel,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { BadgeComponent } from '../shared/badge.component';
import { DialogComponent } from '../shared/dialog.component';
import { EmptyStateArtComponent } from '../shared/empty-state-art.component';
import { IconComponent } from '../shared/icon.component';
import { MachineHistoryLandingComponent } from './machine-history-landing.component';

@Component({
  selector: 'app-overview-charts',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-semibold">Unit performance</h2>
        <label class="flex items-center gap-3 text-sm text-slate-600">
          Reporting pool
          <select
            aria-label="Filter overview charts by pool"
            [ngModel]="scope()"
            (ngModelChange)="scope.set($event)"
            [class]="inputCls + ' w-auto!'"
          >
            <option value="All pools">All pools</option>
            @for (p of pools(); track p) {
              <option [value]="p">{{ poolDisplayName(p) }}</option>
            }
          </select>
        </label>
      </div>

      <div class="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <section [class]="panelCls + ' p-4 md:p-5'">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-semibold">Fleet status distribution</h3>
              <p class="mt-1 text-xs text-slate-600">{{ scope() }} · Current machine status</p>
            </div>
            <span class="rounded-xl border border-[#f0e0e6] bg-linear-to-br from-[#faf2f5] to-[#f3e3e9] p-2.5 text-[#6B1D2F]">
              <app-icon name="chart" />
            </span>
          </div>

          <div class="mt-5 flex flex-col items-center gap-5 md:flex-row xl:flex-col 2xl:flex-row">
            <div
              role="img"
              [attr.aria-label]="donutAria()"
              class="relative flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
              [style.background]="donutBackground()"
            >
              <div class="flex h-[120px] w-[120px] flex-col items-center justify-center rounded-full bg-white">
                <span class="text-3xl font-semibold tracking-tight">{{ total() }}</span>
                <span class="mt-1 text-xs text-slate-600">Total machines</span>
              </div>
            </div>
            <div class="w-full min-w-0 flex-1 space-y-3">
              @for (s of segments; track s.status) {
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="flex min-w-0 items-center gap-2 text-slate-600">
                    <span class="h-2 w-2 shrink-0 rounded-full" [style.background]="s.color"></span>
                    {{ s.label }}
                  </span>
                  <span class="flex shrink-0 items-center gap-3">
                    <strong class="font-semibold">{{ countStatus(s.status) }}</strong>
                    <span class="w-10 text-right text-xs text-slate-600">{{ percent(countStatus(s.status)) }}%</span>
                  </span>
                </div>
              }
            </div>
          </div>

          <div class="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <span class="text-sm text-slate-600">Operational availability</span>
            <strong class="text-lg text-[#6B1D2F]">{{ operationalPercent() }}%</strong>
          </div>

          <section class="mt-5 border-t border-slate-100 pt-4">
            <h4 class="mb-4 text-sm font-semibold">Pool allocation analysis</h4>
            <div class="space-y-3">
              @for (p of displayPools(); track p) {
                @let c = poolCount(p);
                <div class="grid grid-cols-[minmax(110px,1fr)_2fr_24px] items-center gap-3">
                  <span class="text-xs text-slate-600">{{ poolDisplayName(p) }}</span>
                  <span class="h-4 overflow-hidden rounded bg-slate-100">
                    <span class="block h-full rounded bg-[#6B1D2F]" [style.width.%]="(c / maxPoolSize()) * 100"></span>
                  </span>
                  <strong class="text-xs">{{ c }}</strong>
                </div>
              }
            </div>
          </section>
        </section>

        <section [class]="panelCls + ' p-4 md:p-5'">
          <h3 class="font-semibold">Machine utilization by pool</h3>
          <p class="mt-1 text-xs text-slate-600">Machine count by status · Active / total at right</p>
          <div class="mb-4 mt-5 flex flex-wrap gap-x-4 gap-y-2">
            @for (s of segments; track s.status) {
              <span class="flex items-center gap-1.5 text-xs text-slate-600">
                <span class="h-2 w-2 rounded-full" [style.background]="s.color"></span>
                {{ s.label }}
              </span>
            }
          </div>
          <div class="space-y-4">
            @for (p of displayPools(); track p) {
              @let pm = machinesInPool(p);
              @let running = runningInPool(pm);
              <div>
                <div class="mb-2 flex items-center justify-between gap-3">
                  <span class="text-sm font-medium">{{ poolDisplayName(p) }}</span>
                  <span class="text-xs text-slate-600">
                    {{ running }} active / {{ pm.length }} total · {{ percent(running, pm.length) }}%
                  </span>
                </div>
                <div class="flex h-5 overflow-hidden rounded-md bg-slate-100">
                  @for (s of segments; track s.status) {
                    @let n = statusCountIn(pm, s.status);
                    @if (n > 0) {
                      <div [title]="s.label + ': ' + n" [style.width.%]="(n / maxPoolSize()) * 100" [style.background]="s.color"></div>
                    }
                  }
                </div>
              </div>
            }
          </div>
          <div class="mt-4 flex justify-between border-t border-slate-100 pt-2 text-xs text-slate-600">
            <span>0 machines</span>
            <span>{{ maxPoolSize() }} machines</span>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class OverviewChartsComponent {
  readonly state = inject(DialysisStateService);
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly scope = signal('All pools');

  readonly segments: { status: Status; label: string; color: string }[] = [
    { status: 'IN-SESSION', label: 'In-session', color: '#3B82F6' },
    { status: 'READY', label: 'Ready', color: '#10B981' },
    { status: 'HOLD', label: 'Locked', color: '#EF4444' },
    { status: 'PENDING VERIFICATION', label: 'Review Cleaning', color: '#F59E0B' },
    { status: 'MAINTENANCE', label: 'Maintenance', color: '#64748B' },
  ];

  readonly pools = computed(() =>
    MACHINE_GROUP_NAMES.filter(name => this.state.machines().some(m => machinePoolName(m.pool) === name))
  );

  readonly scoped = computed(() =>
    this.state.machines().filter(m => this.scope() === 'All pools' || machinePoolName(m.pool) === this.scope())
  );

  readonly total = computed(() => this.scoped().length);

  readonly displayPools = computed(() =>
    this.pools().filter(p => this.scope() === 'All pools' || p === this.scope())
  );

  readonly maxPoolSize = computed(() =>
    Math.max(1, ...this.displayPools().map(p => this.poolCount(p)))
  );

  readonly operationalPercent = computed(() => {
    const active = this.countStatus('IN-SESSION');
    const ready = this.countStatus('READY');
    return this.percent(ready + active);
  });

  readonly donutAria = computed(() =>
    `${this.total()} machines: ${this.segments.map(s => `${this.countStatus(s.status)} ${s.label}`).join(', ')}`
  );

  readonly donutBackground = computed(() => {
    const t = this.total();
    if (!t) return '#e5e7eb';
    let acc = 0;
    const slices = this.segments.map(s => {
      const start = acc;
      acc += (this.countStatus(s.status) / t) * 100;
      return `${s.color} ${start}% ${acc}%`;
    });
    return `conic-gradient(${slices.join(', ')})`;
  });

  poolDisplayName(pool: string): string {
    return machinePoolName(pool);
  }

  countStatus(status: Status): number {
    return this.scoped().filter(m => machineStatusGroup(m.status) === status).length;
  }

  percent(n: number, d = this.total()): number {
    return d ? Math.round((n / d) * 100) : 0;
  }

  poolCount(pool: string): number {
    return this.state.machines().filter(m => machinePoolName(m.pool) === pool).length;
  }

  machinesInPool(pool: string): Machine[] {
    return this.state.machines().filter(m => machinePoolName(m.pool) === pool);
  }

  runningInPool(list: Machine[]): number {
    return list.filter(m => m.status === 'IN-SESSION').length;
  }

  statusCountIn(list: Machine[], status: Status): number {
    return list.filter(m => machineStatusGroup(m.status) === status).length;
  }
}

@Component({
  selector: 'app-machine-floor',
  standalone: true,
  imports: [FormsModule, BadgeComponent, IconComponent, MachineHistoryLandingComponent],
  template: `
    @if (historyMachine(); as hm) {
      <app-machine-history-landing [machine]="hm" (back)="state.historyMachineId.set(null)" />
    } @else {
    <section [class]="panelCls">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div>
          <button type="button" [class]="primaryCls + ' mb-3'" (click)="state.modal.set('Add New Machine')">
            <app-icon name="plus" />
            Add New Machine
          </button>
          <h2 class="font-semibold">Live machine bay map</h2>
        </div>
        <select
          aria-label="Filter machine status"
          [class]="inputCls + ' w-auto!'"
          [ngModel]="state.statusFilter()"
          (ngModelChange)="state.statusFilter.set($event)"
        >
          @for (s of statuses; track s) {
            <option [value]="s">{{ s === 'All' ? 'All statuses' : statusLabel(s) }}</option>
          }
        </select>
      </div>

      <div
        role="tablist"
        aria-label="Machine pools"
        class="flex min-w-0 flex-nowrap gap-2 overflow-x-auto p-4 [&>button]:flex-1 [&>button]:shrink-0 [&>button]:whitespace-nowrap [&>button]:px-3"
      >
        @for (p of poolTabs; track p) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="state.pool() === p"
            (click)="state.pool.set(p)"
            [class]="btnCls + (state.pool() === p ? ' border-[#6B1D2F]! bg-[#f7edf0]! text-[#6B1D2F]' : '')"
          >
            {{ p === 'All' ? 'All ' + state.machines().length + ' Machines' : p + ' (' + poolCount(p) + ')' }}
          </button>
        }
      </div>

      <div class="grid gap-3 px-4 pb-5 md:grid-cols-3 xl:grid-cols-4">
        @for (m of filteredMachines(); track m.id) {
          <article
            tabindex="0"
            [attr.aria-label]="'Select HD-' + m.id + ' machine tile'"
            (click)="openStaffDetails(m.id)"
            (keydown.enter)="openStaffDetails(m.id)"
            [class]="
              'min-w-0 cursor-pointer rounded-2xl border bg-white p-4 shadow-sm transition-all duration-200 hover:border-[#cdb2bd] hover:shadow-surface ' +
              (activeTileId() === m.id ? 'border-[#6B1D2F]! ring-1 ring-[#6B1D2F]' : 'border-[#e7e1e6]')
            "
          >
            <div class="mb-4 flex items-center justify-between gap-2">
              <span [class]="'rounded-lg border p-2 ' + statusTone(m.status)">
                <app-icon name="machine" />
              </span>
              <div class="flex items-center gap-1.5">
                @if (activeTileId() === m.id) {
                  <button
                    type="button"
                    title="Open full machine history report"
                    [attr.aria-label]="'Open full history for HD-' + pad(m.id)"
                    (click)="$event.stopPropagation(); openHistoryLanding(m.id)"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#6B1D2F] bg-[#6B1D2F] text-white shadow-xs transition hover:bg-[#541624] cursor-pointer"
                  >
                    <app-icon name="clock" className="h-4 w-4" />
                  </button>
                }
                <span [title]="poolCategoryLabel(m.pool)" class="rounded-md bg-[#f7edf0] px-2 py-1 text-xs font-semibold text-[#6B1D2F]">
                  {{ poolDisplayName(m.pool) }}
                </span>
              </div>
            </div>
            <h3 class="font-semibold">HD-{{ pad(m.id) }}-6TRV</h3>
            <p class="mt-1 text-sm font-medium text-slate-700">{{ poolShort(m.pool) }}</p>
            <p class="mb-3 mt-1 text-sm text-slate-600">Bay {{ m.bay }}{{ m.id === 19 ? ' · Strict isolation' : '' }}</p>
            <div class="flex min-h-8 flex-wrap items-center gap-1.5">
              <app-badge [status]="m.status" />
              @if (maintenanceSummary(m).pending) {
                <span
                  [title]="'Maintenance due since ' + maintenanceSummary(m).nextDueDate"
                  class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 shadow-[0_1px_2px_rgba(30,20,25,0.03)]"
                >
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current"></span>
                  Maintenance Due
                </span>
              }
              @if (m.wcLocked) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-[#e6cdd5] bg-[#f7edf0] px-2.5 py-1.5 text-xs font-semibold text-[#6B1D2F] shadow-[0_1px_2px_rgba(30,20,25,0.03)]">
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current"></span>
                  WC Lock
                </span>
              }
            </div>
            <p class="mt-4 min-h-5 text-xs text-slate-600">{{ machineSubtitle(m) }}</p>
            <p class="mt-1.5 truncate text-xs text-slate-500">
              {{ m.technician || defaultStaff(m.id).technician }} · {{ m.nurse || defaultStaff(m.id).nurse }}
            </p>
            <button type="button" [class]="btnCls + ' mt-4 w-full justify-between'" (click)="$event.stopPropagation(); openStaffDetails(m.id)">
              <span>View assigned staff</span>
              <app-icon name="arrow" className="h-4 w-4" />
            </button>
          </article>
        }
      </div>

      @if (!filteredMachines().length) {
        <p class="p-5 text-sm text-slate-600">No machines match these filters.</p>
      }
    </section>

    <details [class]="panelCls + ' mt-4 overflow-hidden'">
      <summary class="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold text-[#6B1D2F] focus-visible:ring-2 focus-visible:ring-[#6B1D2F]">
        Machine category allocation · {{ state.machines().length }} machines across {{ groupNames.length }} groups
      </summary>
      <div class="overflow-x-auto">
        <table class="w-full text-center text-sm">
          <caption class="sr-only">Machine categories, allocated counts, functional group codes, and designated assets</caption>
          <thead class="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              @for (h of ['MACHINE CATEGORY', 'COUNT', 'GROUP', 'DESIGNATED ASSETS', 'PURPOSE']; track h) {
                <th scope="col" class="whitespace-nowrap px-4 py-3 font-medium">{{ h }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of allocationRows(); track row.key) {
              <tr class="border-b border-slate-100">
                <td class="px-2 py-3 text-center font-medium">{{ row.label }}</td>
                <td class="px-4 py-3 font-semibold">{{ row.count }}</td>
                <td class="whitespace-nowrap px-4 py-3">
                  <span class="rounded-md bg-[#f7edf0] px-2 py-1 font-mono text-xs font-semibold text-[#6B1D2F]">{{ row.code }}</span>
                </td>
                <td class="min-w-40 px-4 py-3 text-slate-700">{{ row.assets }}</td>
                <td class="min-w-48 px-4 py-3 text-slate-600">{{ row.purpose }}</td>
              </tr>
            }
          </tbody>
          <tfoot class="bg-slate-50 font-semibold">
            <tr>
              <td class="px-4 py-3">Total fleet</td>
              <td class="px-4 py-3">{{ state.machines().length }}</td>
              <td colspan="3" class="px-4 py-3 text-sm font-normal text-slate-600">
                Names are simplified for display only. Infection-specific restrictions, including the dedicated HD-19 allocation, remain unchanged.
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
    }
  `,
})
export class MachineFloorComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly groupNames = MACHINE_GROUP_NAMES;
  readonly poolTabs = ['All', ...MACHINE_GROUP_NAMES];
  readonly statuses = ['All', 'READY', 'IN-SESSION', 'HOLD', 'PENDING VERIFICATION', 'MAINTENANCE'];
  readonly activeTileId = signal<number | null>(null);

  readonly historyMachine = computed(() => {
    const id = this.state.historyMachineId();
    return id ? this.state.machines().find(m => m.id === id) || null : null;
  });

  readonly filteredMachines = computed(() => {
    const p = this.state.pool();
    const s = this.state.statusFilter();
    return this.state.machines().filter(
      m => (p === 'All' || machinePoolName(m.pool) === p) && (s === 'All' || machineStatusGroup(m.status) === s)
    );
  });

  readonly allocationRows = computed(() => {
    const machines = this.state.machines();
    return MACHINE_GROUP_NAMES.map(name => {
      const ids = machines.filter(m => machinePoolName(m.pool) === name).map(m => m.id);
      return {
        key: name,
        label: name,
        code: name,
        count: ids.length,
        assets: ids.map(id => `HD-${this.pad(id)}`).join(', '),
        purpose:
          name === 'Positive'
            ? 'Infection-specific machine allocation remains enforced.'
            : name === 'Negative'
              ? 'Assigned negative-group machines.'
              : 'Assigned bridge-group machines; existing eligibility restrictions remain enforced.',
      };
    });
  });

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolCount(pool: string): number {
    return this.state.machines().filter(m => machinePoolName(m.pool) === pool).length;
  }

  poolDisplayName(pool: string): string {
    return machinePoolName(pool);
  }

  poolCategoryLabel(pool: string): string {
    return categoryForPool(pool).label;
  }

  poolShort(pool: string): string {
    return categoryForPool(pool).short;
  }

  statusLabel(status: string): string {
    return machineStatusLabel(status as Status);
  }

  statusTone(status: Status): string {
    return TONES[machineStatusGroup(status)];
  }

  machineSubtitle(m: Machine): string {
    if (m.status === 'IN-SESSION') {
      return `${['RK', 'ML', 'SK', 'AF'][m.id % 4]} · ${this.state.countdown()} remaining`;
    }
    if (m.status === 'READY') return 'Verified · Ready to assign';
    if (m.status === 'MAINTENANCE') return 'Scheduled maintenance';
    return 'Locked until cleaning approval';
  }

  defaultStaff(id: number) {
    return defaultMachineStaff(id);
  }

  maintenanceSummary(m: Machine) {
    return machineMaintenanceSummary(m, localDateKey(new Date()));
  }

  selectTile(id: number): void {
    this.activeTileId.set(id);
    this.state.selectedMachineId.set(id);
  }

  openStaffDetails(id: number): void {
    this.activeTileId.set(id);
    this.state.selectedMachineId.set(id);
    this.state.inspections.set([]);
    this.state.modal.set('Machine Staff Details');
  }

  openHistoryLanding(id: number): void {
    this.activeTileId.set(id);
    this.state.selectedMachineId.set(id);
    this.state.historyMachineId.set(id);
  }
}

@Component({
  selector: 'app-machine-history',
  standalone: true,
  imports: [BadgeComponent],
  template: `
    <div>
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-lg font-semibold">HD-{{ pad(machine().id) }}-6TRV</h3>
            <p class="mt-1 text-sm text-slate-600">Bay {{ machine().bay }} · {{ poolShort() }}</p>
          </div>
          <app-badge [status]="machine().status" />
        </div>
        <div class="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-sm">
          <div>
            <p class="text-xs text-slate-600">Latest cycle</p>
            <p class="mt-1 font-medium">26 Nov 2025 · Morning</p>
          </div>
          <div>
            <p class="text-xs text-slate-600">Disinfection result</p>
            <p class="mt-1 font-medium">
              {{ machine().status === 'HOLD' ? 'Cleaning due' : machine().status === 'PENDING VERIFICATION' ? 'Passed · Awaiting review' : 'Passed & verified' }}
            </p>
          </div>
        </div>
      </div>

      <ol class="mt-5">
        @for (stage of stages; track stage.title; let i = $index) {
          @let done = i < completedCount();
          @let active = i === currentIdx();
          <li class="relative grid grid-cols-[28px_1fr] gap-3 pb-5 last:pb-0">
            @if (i < stages.length - 1) {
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
                <span class="text-xs font-bold">✓</span>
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
                <time class="whitespace-nowrap text-xs font-medium" [class.text-[#6B1D2F]]="active" [class.text-slate-600]="!active">
                  {{ done || active ? stage.time : 'Not yet started' }}
                </time>
              </div>
            </div>
          </li>
        }
      </ol>
    </div>
  `,
})
export class MachineHistoryComponent {
  readonly machine = input.required<Machine>();

  readonly stages = [
    { title: 'Treatment cycle finished', detail: 'Bloodlines removed and machine safety-locked.', time: '26 Nov 2025 · 11:06 AM' },
    { title: 'External surfaces cleaned', detail: 'Couch, rails, controls, and patient zone disinfected.', time: '26 Nov 2025 · 11:18 AM' },
    { title: 'Internal disinfection completed', detail: 'Citric heat cycle passed at the required temperature.', time: '26 Nov 2025 · 11:42 AM' },
    { title: 'Cleaning evidence submitted', detail: 'Checklist and three evidence photos sent for review.', time: '26 Nov 2025 · 11:47 AM' },
    { title: 'Doctor verified & unlocked', detail: 'Cleaning approved and machine released for use.', time: '26 Nov 2025 · 11:55 AM' },
  ];

  readonly completedCount = computed(() =>
    this.machine().status === 'HOLD' ? 1 : this.machine().status === 'PENDING VERIFICATION' ? 4 : 5
  );

  readonly currentIdx = computed(() =>
    this.machine().status === 'HOLD' ? 1 : this.machine().status === 'PENDING VERIFICATION' ? 4 : -1
  );

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolShort(): string {
    return categoryForPool(this.machine().pool).short;
  }
}

@Component({
  selector: 'app-machine-staff-details',
  standalone: true,
  imports: [FormsModule, BadgeComponent, IconComponent],
  template: `
    <div class="space-y-5">
      <!-- Machine Header Banner -->
      <section class="rounded-2xl border border-[#e9dfe4] bg-[#fcf9fb] p-4 md:p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3.5">
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#e6cdd5] bg-white text-[#6B1D2F] shadow-sm">
              <app-icon name="machine" className="h-6 w-6" />
            </span>
            <div>
              <h3 class="text-lg font-semibold text-slate-900">HD-{{ pad(machine().id) }}-6TRV</h3>
              <p class="mt-0.5 text-sm text-slate-600">
                Bay {{ machine().bay }} · {{ poolLabel() }} · {{ machine().model || 'Fresenius 4008S' }}
              </p>
              <p class="mt-0.5 font-mono text-xs text-slate-500">
                {{ machine().asset || 'HD-' + pad(machine().id) }} · {{ machine().serial || 'SN-6TRV-' + machine().id }}
              </p>
            </div>
          </div>
          <app-badge [status]="machine().status" />
        </div>
      </section>

      <!-- Staff Section Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h4 class="text-base font-semibold text-slate-900">Assigned Clinical Staff</h4>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" [class]="btnCls" (click)="openHistory.emit()">
            <app-icon name="clock" className="h-4 w-4" />
            Machine History
          </button>
          @if (canEdit() && !editing()) {
            <button type="button" [class]="btnCls" (click)="startEdit()">
              <app-icon name="settings" className="h-4 w-4" />
              Edit Staff
            </button>
          }
        </div>
      </div>

      @if (!editing()) {
        <!-- Clean 2x2 Staff Display Grid -->
        <div class="grid gap-3 sm:grid-cols-2">
          @for (card of staffCards(); track card.role) {
            <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(30,20,25,0.03)]">
              <div class="flex items-center justify-between gap-2">
                <span class="rounded-md bg-[#f7edf0] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#6B1D2F]">
                  {{ card.role }}
                </span>
                <span class="text-xs text-slate-500">{{ card.dept }}</span>
              </div>
              <p class="mt-3 text-base font-semibold text-slate-900">{{ card.name }}</p>
            </article>
          }
        </div>
      } @else {
        <!-- Clean Inline Staff Edit Form -->
        <form class="space-y-4 rounded-2xl border border-[#e3cdd5] bg-[#fcf9fb] p-4 md:p-5" (ngSubmit)="saveChanges()">
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
              Technician *
              <select required name="technician" [class]="inputCls" [ngModel]="draftTech()" (ngModelChange)="draftTech.set($event)">
                @for (option of techOptions(); track option) {
                  <option [value]="option">{{ option }}</option>
                }
              </select>
            </label>
            <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
              Nurse *
              <select required name="nurse" [class]="inputCls" [ngModel]="draftNurse()" (ngModelChange)="draftNurse.set($event)">
                @for (option of nurseOptions(); track option) {
                  <option [value]="option">{{ option }}</option>
                }
              </select>
            </label>
            <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
              PG (Postgraduate) *
              <select required name="pgDoctor" [class]="inputCls" [ngModel]="draftPg()" (ngModelChange)="draftPg.set($event)">
                @for (option of pgOptions(); track option) {
                  <option [value]="option">{{ option }}</option>
                }
              </select>
            </label>
            <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
              JR (Junior Resident) *
              <select required name="jrDoctor" [class]="inputCls" [ngModel]="draftJr()" (ngModelChange)="draftJr.set($event)">
                @for (option of jrOptions(); track option) {
                  <option [value]="option">{{ option }}</option>
                }
              </select>
            </label>
          </div>
          <div class="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" [class]="btnCls" (click)="editing.set(false)">Cancel</button>
            <button type="submit" [class]="primaryCls">
              <app-icon name="check" className="h-4 w-4" />
              Save Staff Assignment
            </button>
          </div>
        </form>
      }

      @if (machine().status === 'HOLD') {
        <div class="flex justify-end border-t border-slate-100 pt-3">
          <button type="button" [class]="btnCls" (click)="viewLockReason.emit()">
            <app-icon name="lock" className="h-4 w-4" />
            View Lock Reason
          </button>
        </div>
      }

      <section class="rounded-2xl border border-[#e7e1e6] bg-[#fcf9fb] p-4 md:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-base font-semibold text-slate-900">Preventive Maintenance</h4>
            @if (maintenance().pending) {
              <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-[0_1px_2px_rgba(30,20,25,0.03)]">
                <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current"></span>
                Maintenance Pending{{ maintenance().daysOverdue > 0 ? ' · ' + maintenance().daysOverdue + 'd overdue' : ' · Due Today' }}
              </span>
            } @else {
              <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 shadow-[0_1px_2px_rgba(30,20,25,0.03)]">
                <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current"></span>
                Up to Date
              </span>
            }
          </div>

          @if (canApproveMaintenance()) {
            <button
              type="button"
              (click)="approveMaintenance.emit()"
              [class]="(maintenance().pending ? primaryCls : btnCls) + ' h-9! px-3.5! text-xs! shrink-0'"
            >
              <app-icon name="check" className="h-4 w-4" />
              {{ maintenance().pending ? 'Approve Maintenance Done' : 'Log Maintenance Service' }}
            </button>
          } @else if (maintenance().pending) {
            <span class="text-xs font-medium text-slate-600">
              Admin approval required to clear status
            </span>
          }
        </div>

        <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-xl border border-slate-200 bg-white p-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Last Maintenance</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ maintenance().lastDate }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Cycle Duration</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">Every {{ maintenance().cycle }}</p>
          </div>
          <div
            [class]="
              'rounded-xl border p-3 ' +
              (maintenance().pending ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-white')
            "
          >
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Next Service Due</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ maintenance().nextDueDate }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Approved By</p>
            <p class="mt-1 truncate text-sm font-semibold text-slate-900">{{ machine().maintenanceApprovedBy || 'Commissioned' }}</p>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class MachineStaffDetailsComponent {
  readonly machine = input.required<Machine>();
  readonly canEdit = input<boolean>(true);
  readonly canApproveMaintenance = input<boolean>(false);
  readonly saveStaff = output<{ technician: string; nurse: string; pgDoctor: string; jrDoctor: string }>();
  readonly viewLockReason = output<void>();
  readonly openHistory = output<void>();
  readonly approveMaintenance = output<void>();

  readonly maintenance = computed(() => machineMaintenanceSummary(this.machine(), localDateKey(new Date())));

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;

  readonly editing = signal(false);
  readonly draftTech = signal('');
  readonly draftNurse = signal('');
  readonly draftPg = signal('');
  readonly draftJr = signal('');
  private lastMachineId = -1;

  ngDoCheck(): void {
    const m = this.machine();
    if (this.lastMachineId !== m.id) {
      this.lastMachineId = m.id;
      this.editing.set(false);
      this.resetDrafts();
    }
  }

  private resolvedStaff() {
    const m = this.machine();
    const d = defaultMachineStaff(m.id);
    return {
      technician: m.technician || d.technician!,
      nurse: m.nurse || d.nurse!,
      pgDoctor: m.pgDoctor || d.pgDoctor!,
      jrDoctor: m.jrDoctor || d.jrDoctor!,
    };
  }

  readonly staffCards = computed(() => {
    const s = this.resolvedStaff();
    return [
      { role: 'TECHNICIAN', dept: 'Dialysis Operations', name: s.technician },
      { role: 'NURSE', dept: 'Renal Care Nursing', name: s.nurse },
      { role: 'PG', dept: 'Nephrology Resident', name: s.pgDoctor },
      { role: 'JR', dept: 'Junior Resident', name: s.jrDoctor },
    ];
  });

  readonly techOptions = computed(() => [...new Set([...TECHNICIAN_OPTIONS, this.resolvedStaff().technician])]);
  readonly nurseOptions = computed(() => [...new Set([...NURSE_STAFF_OPTIONS, this.resolvedStaff().nurse])]);
  readonly pgOptions = computed(() => [...new Set([...PG_DOCTOR_OPTIONS, this.resolvedStaff().pgDoctor])]);
  readonly jrOptions = computed(() => [...new Set([...JR_DOCTOR_OPTIONS, this.resolvedStaff().jrDoctor])]);

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolLabel(): string {
    return categoryForPool(this.machine().pool).label;
  }

  private resetDrafts(): void {
    const s = this.resolvedStaff();
    this.draftTech.set(s.technician);
    this.draftNurse.set(s.nurse);
    this.draftPg.set(s.pgDoctor);
    this.draftJr.set(s.jrDoctor);
  }

  startEdit(): void {
    this.resetDrafts();
    this.editing.set(true);
  }

  saveChanges(): void {
    this.saveStaff.emit({
      technician: this.draftTech(),
      nurse: this.draftNurse(),
      pgDoctor: this.draftPg(),
      jrDoctor: this.draftJr(),
    });
    this.editing.set(false);
  }
}

@Component({
  selector: 'app-add-machine',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <form class="space-y-5" (ngSubmit)="submit()">
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Machine Asset ID *
          <input required name="asset" [ngModel]="asset()" (ngModelChange)="asset.set($event)" [class]="inputCls" [placeholder]="'HD-' + nextId()" />
        </label>
        <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Hardware Serial No. *
          <input required name="serial" [ngModel]="serial()" (ngModelChange)="serial.set($event)" [class]="inputCls" placeholder="Enter unique hardware serial" />
        </label>
        <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Model *
          <input required name="model" [ngModel]="model()" (ngModelChange)="model.set($event)" [class]="inputCls" placeholder="Fresenius 4008S" />
        </label>
        <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Floor Bay *
          <input required name="bay" [ngModel]="bay()" (ngModelChange)="bay.set($event)" [class]="inputCls" placeholder="FS5" />
        </label>
        <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
          Assigned Pool *
          <select name="pool" [ngModel]="pool()" (ngModelChange)="pool.set($event)" [class]="inputCls">
            @for (p of poolKeys; track p) {
              <option [value]="p">{{ poolOptionLabel(p) }}</option>
            }
          </select>
        </label>
      </div>

      <section class="rounded-2xl border border-[#ead8e0] bg-[#fcf9fb] p-4">
        <h3 class="text-sm font-semibold text-[#6B1D2F]">Preventive Maintenance Schedule</h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            Last Maintenance / Cleaning Date *
            <input
              required
              type="date"
              name="maintenanceLastDate"
              [ngModel]="maintenanceLastDate()"
              (ngModelChange)="maintenanceLastDate.set($event)"
              [class]="inputCls"
            />
          </label>
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            Maintenance Cycle Duration *
            <select
              required
              name="maintenanceCycle"
              [ngModel]="maintenanceCycle()"
              (ngModelChange)="maintenanceCycle.set($event)"
              [class]="inputCls"
            >
              @for (c of cycleOptions; track c) {
                <option [value]="c">Every {{ c }}</option>
              }
            </select>
          </label>
        </div>
        <p class="mt-2 text-xs text-slate-600">
          Next Scheduled Maintenance Due: <strong class="text-[#6B1D2F]">{{ nextMaintenanceDue() }}</strong>
        </p>
      </section>

      <section class="rounded-2xl border border-[#ead8e0] bg-[#fcf9fb] p-4">
        <h3 class="text-sm font-semibold text-[#6B1D2F]">Assigned Clinical Staff</h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            Technician *
            <select required name="technician" [ngModel]="technician()" (ngModelChange)="technician.set($event)" [class]="inputCls">
              @for (t of techOptions; track t) {
                <option [value]="t">{{ t }}</option>
              }
            </select>
          </label>
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            Nurse *
            <select required name="nurse" [ngModel]="nurse()" (ngModelChange)="nurse.set($event)" [class]="inputCls">
              @for (n of nurseOptions; track n) {
                <option [value]="n">{{ n }}</option>
              }
            </select>
          </label>
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            PG (Postgraduate) *
            <select required name="pgDoctor" [ngModel]="pgDoctor()" (ngModelChange)="pgDoctor.set($event)" [class]="inputCls">
              @for (pg of pgOptions; track pg) {
                <option [value]="pg">{{ pg }}</option>
              }
            </select>
          </label>
          <label class="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
            JR (Junior Resident) *
            <select required name="jrDoctor" [ngModel]="jrDoctor()" (ngModelChange)="jrDoctor.set($event)" [class]="inputCls">
              @for (jr of jrOptions; track jr) {
                <option [value]="jr">{{ jr }}</option>
              }
            </select>
          </label>
        </div>
      </section>

      <button type="submit" [class]="primaryCls + ' w-full'">
        <app-icon name="plus" />
        Add Machine to Fleet
      </button>
    </form>
  `,
})
export class AddMachineComponent {
  readonly nextId = input.required<number>();
  readonly save = output<Machine>();

  readonly inputCls = INPUT_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly techOptions = TECHNICIAN_OPTIONS;
  readonly nurseOptions = NURSE_STAFF_OPTIONS;
  readonly pgOptions = PG_DOCTOR_OPTIONS;
  readonly jrOptions = JR_DOCTOR_OPTIONS;
  readonly poolKeys = ['Negative', 'HCV', 'HBV', 'Bridging', 'Screening'];
  readonly cycleOptions = MAINTENANCE_CYCLES;

  readonly asset = signal('');
  readonly serial = signal('');
  readonly model = signal('');
  readonly bay = signal('');
  readonly maintenanceLastDate = signal(localDateKey(new Date()));
  readonly maintenanceCycle = signal<string>('3 months');
  readonly nextMaintenanceDue = computed(() =>
    formatDateDDMMYYYY(addMaintenanceCycleToIso(this.maintenanceLastDate() || localDateKey(new Date()), this.maintenanceCycle()))
  );
  readonly technician = signal(TECHNICIAN_OPTIONS[0]);
  readonly nurse = signal(NURSE_STAFF_OPTIONS[0]);
  readonly pgDoctor = signal(PG_DOCTOR_OPTIONS[0]);
  readonly jrDoctor = signal(JR_DOCTOR_OPTIONS[0]);
  readonly pool = signal('Negative');

  poolOptionLabel(p: string): string {
    const label = machinePoolName(p);
    return label === p ? label : `${label} (${p})`;
  }

  submit(): void {
    const lastDate = this.maintenanceLastDate() || localDateKey(new Date());
    const cycle = this.maintenanceCycle() || '3 months';
    this.save.emit({
      id: this.nextId(),
      asset: this.asset().trim(),
      serial: this.serial().trim(),
      model: this.model().trim(),
      bay: this.bay().trim(),
      pool: this.pool(),
      status: 'READY',
      technician: this.technician(),
      nurse: this.nurse(),
      pgDoctor: this.pgDoctor(),
      jrDoctor: this.jrDoctor(),
      maintenanceLastDate: lastDate,
      maintenanceCycle: cycle,
      maintenanceNextDueDate: addMaintenanceCycleToIso(lastDate, cycle),
    });
  }
}

@Component({
  selector: 'app-users-page',
  standalone: true,
  imports: [FormsModule, DialogComponent],
  template: `
    <div class="space-y-4">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        @for (card of summaryCards(); track card[0]) {
          <section [class]="panelCls + ' p-4'">
            <p class="text-sm text-slate-600">{{ card[0] }}</p>
            <p class="mt-3 text-2xl font-semibold">{{ card[1] }}</p>
          </section>
        }
      </div>

      <section [class]="panelCls + ' overflow-hidden'">
        <div class="flex flex-wrap justify-between gap-3 p-4">
          <input
            aria-label="Search users"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            placeholder="Search users..."
            [class]="inputCls + ' max-w-sm'"
          />
          <button type="button" [class]="primaryCls" (click)="openCreate()">Create User</button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[800px] text-center text-sm">
            <thead class="bg-slate-50 text-xs text-slate-600">
              <tr>
                @for (label of ['USER', 'USER ID', 'MOBILE', 'ROLE', 'DEPARTMENT', 'STATUS', 'EDIT']; track label) {
                  <th class="px-3 py-4">{{ label }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (user of filtered(); track user.id) {
                <tr class="border-t border-slate-100">
                  <td class="px-3 py-4">
                    <strong class="block">{{ user.name }}</strong>
                    <span class="mt-1 block break-all text-sm text-slate-600">{{ user.email }}</span>
                  </td>
                  <td class="px-3 py-4 font-mono">{{ user.id }}</td>
                  <td class="px-3 py-4">{{ user.mobile || 'Not recorded' }}</td>
                  <td class="px-3 py-4">{{ roleDisplay(user.role) }}</td>
                  <td class="px-3 py-4">{{ user.department }}</td>
                  <td class="px-3 py-4">
                    <span [class]="'rounded-full px-3 py-1 text-xs font-semibold ' + (user.status === 'Active' ? tones.READY : tones.MAINTENANCE)">
                      {{ user.status }}
                    </span>
                  </td>
                  <td class="px-3 py-4">
                    <button type="button" [class]="btnCls" (click)="openEdit(user)">Edit</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (!filtered().length) {
          <p class="p-5 text-center text-sm text-slate-600">No users match your search.</p>
        }
      </section>

      @if (creating() || editing()) {
        <app-dialog [title]="editing() ? 'Edit User' : 'Create User'" (close)="closeDialog()">
          <form class="space-y-4" (ngSubmit)="submitUser()">
            <div class="grid gap-3 md:grid-cols-2">
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Full name *
                <input required name="name" [ngModel]="formName()" (ngModelChange)="formName.set($event)" [class]="inputCls" />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                User ID *
                <input required name="id" [ngModel]="formId()" (ngModelChange)="formId.set($event)" [class]="inputCls" />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Email address *
                <input required type="email" name="email" [ngModel]="formEmail()" (ngModelChange)="formEmail.set($event)" [class]="inputCls" />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Mobile number *
                <input required type="tel" pattern="[0-9]{10}" name="mobile" [ngModel]="formMobile()" (ngModelChange)="formMobile.set($event)" [class]="inputCls" />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Department *
                <input required name="department" [ngModel]="formDepartment()" (ngModelChange)="formDepartment.set($event)" [class]="inputCls" />
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Role *
                <select name="role" [ngModel]="formRole()" (ngModelChange)="formRole.set($event)" [class]="inputCls">
                  @for (r of roles; track r) {
                    <option [value]="r">{{ roleDisplay(r) }}</option>
                  }
                </select>
              </label>
              @if (editing()) {
                <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                  Account status
                  <select name="status" [ngModel]="formStatus()" (ngModelChange)="formStatus.set($event)" [class]="inputCls">
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
              }
            </div>
            @if (error()) {
              <p role="alert" class="text-sm text-red-800">{{ error() }}</p>
            }
            <div class="flex justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="closeDialog()">Cancel</button>
              <button [class]="primaryCls">{{ editing() ? 'Save Changes' : 'Create User' }}</button>
            </div>
          </form>
        </app-dialog>
      }
    </div>
  `,
})
export class UsersPageComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly roles = ROLES;
  readonly tones = TONES;

  readonly search = signal('');
  readonly editing = signal<PortalUser | null>(null);
  readonly creating = signal(false);
  readonly error = signal('');

  readonly formName = signal('');
  readonly formId = signal('');
  readonly formEmail = signal('');
  readonly formMobile = signal('');
  readonly formDepartment = signal('');
  readonly formRole = signal<Role>('Nurse');
  readonly formStatus = signal<'Active' | 'Inactive'>('Active');

  readonly summaryCards = computed<[string, string | number][]>(() => {
    const u = this.state.users();
    const active = u.filter(x => x.status === 'Active').length;
    const clinical = u.filter(x => ['OPD', 'Nurse', 'Doctor', 'Technician'].includes(x.role)).length;
    const admins = u.filter(x => x.role === 'Admin').length;
    return [
      ['Total / Active users', `${u.length}/${active}`],
      ['Clinical staff / Administrators', `${clinical}/${admins}`],
    ];
  });

  readonly filtered = computed(() => {
    const q = this.search().toLowerCase();
    return this.state
      .users()
      .filter(user => `${user.name} ${user.id} ${user.email} ${roleLabel(user.role)}`.toLowerCase().includes(q));
  });

  roleDisplay(role: Role): string {
    return roleLabel(role);
  }

  openCreate(): void {
    this.editing.set(null);
    this.creating.set(true);
    this.error.set('');
    this.formName.set('');
    this.formId.set('');
    this.formEmail.set('');
    this.formMobile.set('');
    this.formDepartment.set('');
    this.formRole.set('Nurse');
    this.formStatus.set('Active');
  }

  openEdit(user: PortalUser): void {
    this.creating.set(false);
    this.editing.set(user);
    this.error.set('');
    this.formName.set(user.name);
    this.formId.set(user.id);
    this.formEmail.set(user.email);
    this.formMobile.set(user.mobile || '');
    this.formDepartment.set(user.department);
    this.formRole.set(user.role);
    this.formStatus.set(user.status);
  }

  closeDialog(): void {
    this.creating.set(false);
    this.editing.set(null);
    this.error.set('');
  }

  submitUser(): void {
    const editingUser = this.editing();
    const id = this.formId().trim();
    const email = this.formEmail().trim();
    const dup = this.state
      .users()
      .some(u => u.id !== editingUser?.id && (u.id.toLowerCase() === id.toLowerCase() || u.email.toLowerCase() === email.toLowerCase()));
    if (dup) {
      this.error.set('This ID or email is already in use.');
      return;
    }
    const nextUser: PortalUser = {
      id,
      name: this.formName().trim(),
      email,
      mobile: this.formMobile().trim(),
      department: this.formDepartment().trim(),
      role: this.formRole(),
      shift: editingUser?.shift || 'Not assigned',
      status: editingUser && this.formStatus() === 'Inactive' ? 'Inactive' : 'Active',
      created: editingUser?.created || new Date().toISOString(),
    };
    this.state.users.update(curr =>
      editingUser ? curr.map(u => (u.id === editingUser.id ? nextUser : u)) : [...curr, nextUser]
    );
    if (!editingUser) {
      this.state.addLog('User created', `${nextUser.id} · ${nextUser.name} · ${roleLabel(nextUser.role)}`);
      this.state.showToast(`${nextUser.name} added to Users.`);
    }
    this.closeDialog();
  }
}

@Component({
  selector: 'app-audit-work-history',
  standalone: true,
  imports: [FormsModule, DialogComponent, EmptyStateArtComponent, IconComponent],
  template: `
    @if (selected(); as rec) {
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" [class]="btnCls" (click)="selected.set(null)">
            <app-icon name="chevron" className="h-4 w-4" />
            Back to Audit Logs
          </button>
          <span class="rounded-full border border-[#e5d4de] bg-[#faf2f6] px-3 py-1.5 text-xs font-semibold text-[#6B1D2F]">
            {{ rec.demo ? 'DEMONSTRATION RECORD' : 'LOCAL RECORD · LIMITED HISTORY' }}
          </span>
        </div>

        <section [class]="panelCls + ' relative overflow-hidden p-5 md:p-7'">
          <div aria-hidden="true" class="absolute inset-y-0 left-0 w-1 bg-[#6B1D2F]"></div>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0 flex-1">
              <p class="font-mono text-sm font-semibold text-[#8d4760]">
                {{ rec.id }} <span class="px-2 font-sans font-normal text-slate-600">/</span>
                <span class="font-sans text-xs font-medium uppercase tracking-widest text-slate-600">Work History</span>
              </p>
              <h2 class="mt-3 max-w-3xl text-2xl font-semibold tracking-tight outline-none md:text-3xl">{{ rec.title }}</h2>
              <p class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                <span class="flex items-center gap-2"><app-icon name="calendar" className="h-4 w-4" />Raised {{ stamp(firstEvent(rec)?.at) }}</span>
                <span class="flex items-center gap-2"><app-icon name="users" className="h-4 w-4" />{{ rec.raisedBy.name }}</span>
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <span [class]="pillClass(rec.status, false)"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ rec.status }}</span>
              <span [class]="pillClass(rec.priority, true)"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ rec.priority }} priority</span>
            </div>
          </div>
        </section>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          @for (kpi of detailKpis(rec); track kpi[0]) {
            <section [class]="panelCls + ' p-4 md:p-5'">
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-medium text-slate-600">{{ kpi[0] }}</p>
                <span class="rounded-xl bg-[#f8edf2] p-2 text-[#7d344c]"><app-icon [name]="kpi[2]" className="h-4 w-4" /></span>
              </div>
              <p class="mt-4 break-words text-xl font-semibold tracking-tight md:text-2xl">{{ kpi[1] }}</p>
              <p class="mt-2 text-xs leading-5 text-slate-600">{{ kpi[3] }}</p>
            </section>
          }
        </div>

        <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.44fr)]">
          <div class="min-w-0 space-y-5">
            <section [class]="panelCls + ' p-5 md:p-6'">
              <h3 class="flex items-center gap-2 text-lg font-semibold">
                <app-icon name="log" className="h-5 w-5 text-[#7d344c]" />
                {{ rec.category === 'Complaint' ? 'Complaint details' : 'Activity details' }}
              </h3>
              <p class="mt-4 text-sm leading-7 text-slate-700">{{ rec.description }}</p>
              <dl class="mt-5 grid gap-x-5 gap-y-4 border-t border-[#eee7ec] pt-5 sm:grid-cols-2">
                @for (entry of detailMeta(rec); track entry[0]) {
                  <div class="min-w-0">
                    <dt class="text-xs font-medium text-slate-600">{{ entry[0] }}</dt>
                    <dd class="mt-1.5 break-words text-sm font-semibold text-slate-800">{{ entry[1] }}</dd>
                  </div>
                }
              </dl>
              @if (firstEvent(rec)?.photos?.length) {
                <div class="mt-5 border-t border-[#eee7ec] pt-5">
                  <h4 class="mb-3 text-sm font-semibold">Original attachments</h4>
                  <div class="flex flex-wrap gap-3">
                    @for (photo of firstEvent(rec)?.photos || []; track photo.id) {
                      <button
                        type="button"
                        (click)="preview.set({ photo, event: firstEvent(rec)! })"
                        [attr.aria-label]="'Enlarge ' + photo.name"
                        class="group w-full max-w-[240px] overflow-hidden rounded-xl border border-[#e8dde3] bg-white text-left shadow-sm transition hover:border-[#b78094] hover:shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                      >
                        <span class="relative block overflow-hidden">
                          <img [src]="photo.src" [alt]="photo.name" class="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                          <span class="absolute bottom-2 right-2 rounded-lg bg-white p-1.5 text-[#6B1D2F] shadow-sm">
                            <app-icon name="eye" className="h-4 w-4" />
                          </span>
                        </span>
                        <span class="block p-3">
                          <strong class="block text-sm font-semibold">{{ photo.name }}</strong>
                          <span class="mt-1.5 block text-xs text-slate-600">Uploaded by {{ firstEvent(rec)!.actor.name }}</span>
                          <span class="mt-1 block text-xs text-slate-600">{{ stamp(firstEvent(rec)!.at) }}</span>
                        </span>
                      </button>
                    }
                  </div>
                </div>
              }
            </section>

            <section [class]="panelCls + ' overflow-hidden'">
              <header class="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee7ec] p-5 md:px-6">
                <h3 class="flex items-center gap-2 text-lg font-semibold">
                  <app-icon name="clock" className="h-5 w-5 text-[#7d344c]" />
                  Activity Timeline
                </h3>
                <span class="text-xs text-slate-600">
                  {{ recordedEvents(rec).length }} recorded · {{ rec.events.length - recordedEvents(rec).length }} pending
                </span>
              </header>
              <ol [attr.aria-label]="'Chronological work history for ' + rec.id" class="p-4 md:p-6">
                @for (event of rec.events; track event.title + '-' + $index; let i = $index) {
                  @let pending = event.phase === 'pending';
                  @let current = event.phase === 'current';
                  <li class="relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 pb-6 last:pb-0 md:grid-cols-[40px_minmax(0,1fr)] md:gap-4">
                    @if (i < rec.events.length - 1) {
                      <span
                        aria-hidden="true"
                        [class]="'absolute bottom-0 left-[15px] top-9 w-px md:left-[19px] ' + (pending ? 'border-l border-dashed border-slate-300' : 'bg-[#e6d5dd]')"
                      ></span>
                    }
                    <span
                      [class]="
                        'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold md:h-10 md:w-10 ' +
                        (pending ? 'border-dashed border-slate-300 bg-white text-slate-600' : current ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white ring-4 ring-[#f5e8ed]' : 'border-emerald-200 bg-emerald-50 text-emerald-800')
                      "
                    >
                      {{ pad(i + 1) }}
                    </span>
                    <article
                      [class]="
                        'min-w-0 rounded-2xl border p-4 md:p-5 ' +
                        (pending ? 'border-dashed border-slate-200 bg-slate-50/70' : current ? 'border-[#d8b7c5] bg-linear-to-br from-white to-[#fdf6f9] shadow-sm' : 'border-[#eae3e8] bg-white')
                      "
                    >
                      <div class="flex flex-wrap items-start justify-between gap-2">
                        <h4 class="text-base font-semibold">{{ event.title }}</h4>
                        <span
                          [class]="
                            'rounded-full px-2 py-1 text-xs font-medium ' +
                            (pending ? 'bg-slate-100 text-slate-600' : current ? 'bg-[#f4e2e9] text-[#6B1D2F]' : 'bg-emerald-50 text-emerald-800')
                          "
                        >
                          {{ pending ? 'Pending' : current ? 'In progress' : 'Completed' }}
                        </span>
                      </div>
                      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div class="flex min-w-0 items-center gap-2.5">
                          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e7d5de] bg-[#faf2f6] text-xs font-semibold text-[#78344b]">
                            {{ actorInitials(event.actor.name) }}
                          </span>
                          <div>
                            <p class="text-sm font-semibold">{{ event.actor.name }}</p>
                            <p class="text-xs text-slate-600">{{ pending ? 'Assigned ' + event.actor.role : event.actor.role }}</p>
                          </div>
                        </div>
                        <p class="text-xs leading-5 text-slate-600">
                          {{ pending ? 'Awaiting activity · no timestamp' : event.at ? stamp(event.at) : (event.legacyTime || 'Time not recorded') + ' · date not recorded' }}
                        </p>
                      </div>
                      <p class="mt-4 text-sm leading-6 text-slate-700">{{ event.description }}</p>
                      @if (event.from || event.to) {
                        <div class="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-[#faf7f9] px-3 py-2 text-xs font-medium text-slate-700">
                          <span class="text-slate-600">Status</span>
                          @if (event.from) {
                            <span>{{ event.from }}</span>
                          }
                          @if (event.from && event.to) {
                            <app-icon name="arrow" className="h-3.5 w-3.5 text-[#8a4a61]" />
                          }
                          @if (event.to) {
                            <strong class="font-semibold text-[#6B1D2F]">{{ event.to }}</strong>
                          }
                        </div>
                      }
                      @if (event.photos?.length) {
                        <div class="mt-4 flex flex-wrap gap-3">
                          @for (photo of event.photos || []; track photo.id) {
                            <button
                              type="button"
                              (click)="preview.set({ photo, event })"
                              class="group w-full max-w-[240px] overflow-hidden rounded-xl border border-[#e8dde3] bg-white text-left shadow-sm transition hover:border-[#b78094] hover:shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                            >
                              <span class="relative block overflow-hidden">
                                <img [src]="photo.src" [alt]="photo.name" class="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                                <span class="absolute bottom-2 right-2 rounded-lg bg-white p-1.5 text-[#6B1D2F] shadow-sm">
                                  <app-icon name="eye" className="h-4 w-4" />
                                </span>
                              </span>
                              <span class="block p-3">
                                <strong class="block text-sm font-semibold">{{ photo.name }}</strong>
                                <span class="mt-1.5 block text-xs text-slate-600">Uploaded by {{ event.actor.name }}</span>
                                <span class="mt-1 block text-xs text-slate-600">{{ stamp(event.at) }}</span>
                              </span>
                            </button>
                          }
                        </div>
                      }
                    </article>
                  </li>
                }
              </ol>
            </section>
          </div>

          <aside class="min-w-0 space-y-5 xl:sticky xl:top-5">
            <section [class]="panelCls + ' p-5'">
              <h3 class="font-semibold">Workflow overview</h3>
              <div class="mt-5 flex gap-3">
                <span class="mt-1 flex w-3 flex-col items-center">
                  <span class="h-2.5 w-2.5 rounded-full bg-[#8c4b63]"></span>
                  <span class="my-1 h-12 w-px bg-[#e6d5dd]"></span>
                  <span [class]="'h-2.5 w-2.5 rounded-full ' + (isResolved(rec) ? 'bg-emerald-600' : 'bg-amber-600')"></span>
                </span>
                <div class="space-y-5">
                  <div>
                    <p class="text-xs text-slate-600">Created</p>
                    <p class="mt-1 text-sm font-medium">{{ stamp(firstEvent(rec)?.at) }}</p>
                  </div>
                  <div>
                    <p class="text-xs text-slate-600">Last updated</p>
                    <p class="mt-1 text-sm font-medium">{{ stamp(lastEvent(rec)?.at) }}</p>
                  </div>
                </div>
              </div>
              <dl class="mt-5 space-y-3 border-t border-[#eee7ec] pt-4">
                <div class="flex justify-between gap-3 text-sm"><dt class="text-slate-600">Reference</dt><dd class="font-semibold">{{ rec.id }}</dd></div>
                <div class="flex justify-between gap-3 text-sm"><dt class="text-slate-600">Machine</dt><dd class="font-semibold">{{ rec.machine }}</dd></div>
                <div class="flex justify-between gap-3 text-sm"><dt class="text-slate-600">Category</dt><dd class="font-semibold">{{ rec.category }}</dd></div>
              </dl>
            </section>

            <section [class]="panelCls + ' p-5'">
              <h3 class="font-semibold">People involved</h3>
              <ul class="mt-4 space-y-4">
                @for (person of peopleInvolved(rec); track person.id) {
                  <li class="flex items-start gap-3">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f8edf3] text-[#7d344c]">
                      <app-icon name="users" className="h-4 w-4" />
                    </span>
                    <div class="min-w-0">
                      <p class="text-sm font-semibold">{{ person.name }}</p>
                      <p class="mt-1 text-xs text-slate-600">{{ person.role }}</p>
                      <p class="mt-1 break-words font-mono text-xs text-slate-600">{{ person.id }}</p>
                    </div>
                  </li>
                }
              </ul>
            </section>
          </aside>
        </div>

        @if (preview(); as prev) {
          <app-dialog [title]="prev.photo.name" [wide]="true" (close)="preview.set(null)">
            <img [src]="prev.photo.src" [alt]="prev.photo.name" class="max-h-[65vh] w-full rounded-2xl bg-slate-50 object-contain" />
            <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-sm font-semibold">Uploaded by {{ prev.event.actor.name }}</p>
                <p class="mt-1 text-sm text-slate-600">{{ stamp(prev.event.at) }} · {{ prev.event.title }}</p>
                <p class="mt-2 text-xs text-slate-600">Illustrative AI-generated demonstration photograph, not clinical evidence.</p>
              </div>
              <a [href]="prev.photo.src" [download]="rec.id + '-' + prev.photo.id + '.png'" [class]="btnCls">
                <app-icon name="arrow" className="h-4 w-4" />
                Download Photo
              </a>
            </div>
          </app-dialog>
        }
      </div>
    } @else {
      <div class="space-y-4">
        <section [class]="panelCls + ' overflow-hidden'">
          <div class="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 class="font-semibold">Recent audit activity</h2>
              <p class="mt-1 text-sm text-slate-600">{{ visible().length }} records</p>
            </div>
            <div class="flex flex-wrap gap-3">
              <input
                aria-label="Search audit activity"
                placeholder="Search activity, reference, user or machine..."
                [class]="inputCls + ' max-w-xs'"
                [ngModel]="state.search()"
                (ngModelChange)="state.search.set($event)"
              />
              <select
                aria-label="Filter audit status"
                [class]="inputCls + ' w-auto!'"
                [ngModel]="statusFilter()"
                (ngModelChange)="statusFilter.set($event)"
              >
                @for (val of ['All statuses', 'Resolved', 'In progress', 'Submitted', 'Recorded']; track val) {
                  <option [value]="val">{{ val }}</option>
                }
              </select>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[720px] text-center text-sm">
              <thead class="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  @for (label of ['TIMESTAMP', 'USER ID', 'ACTIVITY', 'DETAILS']; track label) {
                    <th class="px-2 py-3 text-center font-medium">{{ label }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (record of visible(); track record.id) {
                  <tr class="border-b border-slate-100 last:border-0">
                    <td class="px-4 py-4 text-sm text-slate-600">
                      {{ record.demo ? stamp(record.events[0].at) : record.events[0].legacyTime }}
                    </td>
                    <td class="px-4 py-4 font-mono text-xs">{{ record.raisedBy.id }}</td>
                    <td class="px-4 py-4">
                      <span class="block text-sm font-semibold">{{ record.demo ? record.category : record.title }}</span>
                      <a
                        [href]="'#work-history-' + record.id"
                        (click)="$event.preventDefault(); selected.set(record)"
                        class="mt-1.5 inline-flex min-h-11 items-center rounded font-mono text-sm text-[#6B1D2F] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]"
                      >
                        {{ record.id }}{{ record.demo ? ' · Demo' : ' · Local' }}
                      </a>
                    </td>
                    <td class="px-4 py-4">
                      <div class="flex items-center justify-between gap-3 text-left">
                        <div class="min-w-0">
                          <p class="text-sm text-slate-700">{{ record.demo ? record.title : record.description }}</p>
                          @if (record.demo) {
                            <div class="mt-2">
                              <span [class]="pillClass(record.status, false)">
                                <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
                                {{ record.status }}
                              </span>
                            </div>
                          }
                        </div>
                        <app-icon name="chevron" className="h-4 w-4 shrink-0 rotate-180 text-[#895067]" />
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (!visible().length) {
            <div class="p-10 text-center">
              <app-empty-state-art />
              <h3 class="mt-3 font-semibold">No matching activity</h3>
              <p class="mt-2 text-sm text-slate-600">Try another search or status.</p>
              <button type="button" [class]="btnCls + ' mt-4'" (click)="state.search.set(''); statusFilter.set('All statuses')">
                Clear filters
              </button>
            </div>
          }
        </section>
      </div>
    }
  `,
})
export class AuditWorkHistoryComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly selected = signal<WorkHistoryRecord | null>(null);
  readonly statusFilter = signal('All statuses');
  readonly preview = signal<{ photo: HistoryPhoto; event: HistoryEvent } | null>(null);

  readonly entries = computed<WorkHistoryRecord[]>(() => {
    const localRecords: WorkHistoryRecord[] = this.state.logs().map((log, index) => {
      const person = INITIAL_USERS.find(u => u.id === log.user);
      const actor: HistoryPerson = {
        name: person?.name || log.user,
        role: person ? roleLabel(person.role) : 'Not recorded',
        id: log.user,
        department: person?.department || 'Not recorded',
      };
      return {
        id: `LOCAL-${String(index + 1).padStart(3, '0')}`,
        title: machineStatusText(log.action),
        description: machineStatusText(log.detail),
        raisedBy: actor,
        machine: log.detail.match(/HD-\d+/i)?.[0] || 'Not recorded',
        priority: 'Not recorded',
        status: 'Recorded',
        category: 'Local activity',
        demo: false,
        events: [
          {
            title: machineStatusText(log.action),
            actor,
            description: machineStatusText(log.detail),
            legacyTime: log.time,
            phase: 'completed',
          },
        ],
      };
    });
    return [...HISTORY_DEMOS, ...localRecords];
  });

  readonly visible = computed(() => {
    const st = this.statusFilter();
    const q = this.state.search().toLowerCase();
    return this.entries().filter(
      record =>
        (st === 'All statuses' || record.status === st) &&
        `${record.id} ${record.title} ${record.description} ${record.raisedBy.name} ${record.raisedBy.id} ${record.raisedBy.department} ${record.machine} ${record.category} ${record.events[0]?.legacyTime || ''}`
          .toLowerCase()
          .includes(q)
    );
  });

  stamp(at?: string): string {
    return at ? formatDateTimeDDMMYYYY(at, true) : 'Not recorded';
  }

  pillClass(value: string, priority: boolean): string {
    const color = priority
      ? value === 'High'
        ? 'border-rose-200 bg-rose-50 text-rose-900'
        : 'border-slate-200 bg-slate-50 text-slate-700'
      : value === 'Resolved' || value === 'Completed'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : value === 'In progress'
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-[#e5cbd5] bg-[#fbf2f6] text-[#6B1D2F]';
    return `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${color}`;
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  recordedEvents(rec: WorkHistoryRecord): HistoryEvent[] {
    return rec.events.filter(e => e.phase !== 'pending');
  }

  firstEvent(rec: WorkHistoryRecord): HistoryEvent | undefined {
    return this.recordedEvents(rec)[0];
  }

  lastEvent(rec: WorkHistoryRecord): HistoryEvent | undefined {
    const list = this.recordedEvents(rec);
    return list[list.length - 1];
  }

  isResolved(rec: WorkHistoryRecord): boolean {
    return ['Resolved', 'Completed'].includes(rec.status);
  }

  peopleInvolved(rec: WorkHistoryRecord): HistoryPerson[] {
    return [...new Map(this.recordedEvents(rec).map(e => [e.actor.id, e.actor])).values()];
  }

  actorInitials(name: string): string {
    return name
      .replace(/^Dr\.\s*/, '')
      .split(' ')
      .map(p => p[0])
      .slice(0, 2)
      .join('');
  }

  detailKpis(rec: WorkHistoryRecord): [string, string, string, string][] {
    const recEvents = this.recordedEvents(rec);
    const first = recEvents[0];
    const last = recEvents[recEvents.length - 1];
    const people = this.peopleInvolved(rec);
    const resolved = this.isResolved(rec);
    const elapsed =
      first?.at && last?.at && resolved
        ? Math.max(0, Math.round((new Date(last.at).getTime() - new Date(first.at).getTime()) / 60000))
        : null;
    const duration =
      elapsed === null ? (rec.demo ? 'Not yet resolved' : 'Not recorded') : `${Math.floor(elapsed / 60)}h ${elapsed % 60}m`;
    const photoCount = recEvents.reduce((sum, event) => sum + (event.photos?.length || 0), 0);
    const rolesSummary = people
      .map(p => p.role)
      .filter((r, i, a) => a.indexOf(r) === i)
      .join(' · ');
    return [
      ['Activities / People', `${recEvents.length}/${people.length}`, 'users', `${rec.events.length - recEvents.length} pending steps · ${rolesSummary}`],
      ['Time to resolve', duration, 'clock', resolved ? 'Raised to resolution' : 'Workflow not completed'],
      ['Current status', rec.status, 'shield', `${photoCount} supporting photographs`],
    ];
  }

  detailMeta(rec: WorkHistoryRecord): [string, string][] {
    const first = this.firstEvent(rec);
    return [
      ['Raised by', `${rec.raisedBy.name} · ${rec.raisedBy.role}`],
      ['Employee ID', rec.raisedBy.id],
      ['Department', rec.raisedBy.department],
      ['Machine ID', rec.machine],
      ['Date & time raised', this.stamp(first?.at)],
      ['Priority', rec.priority],
      ['Current status', rec.status],
      ['Activity category', rec.category],
    ];
  }
}

@Component({
  selector: 'app-clinical-settings',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="space-y-4">
      <section [class]="panelCls + ' mx-auto max-w-4xl p-5'">
        <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
          Configure parameters for
          <select [class]="inputCls" [ngModel]="machine()" (ngModelChange)="selectMachine($event)">
            <option value="all">All machines · default parameters</option>
            @for (m of state.machines(); track m.id) {
              <option [value]="'' + m.id">HD-{{ pad(m.id) }} · Bay {{ m.bay }}</option>
            }
          </select>
        </label>
      </section>

      <form class="mx-auto max-w-4xl space-y-4" (ngSubmit)="saveSop()">
        <div><h2 class="text-xl font-semibold">Disinfection & Cleaning SOP Parameters</h2></div>
        <section [class]="panelCls + ' space-y-4 p-5'">
          <h3 class="flex items-center gap-2 font-semibold">
            <app-icon name="machine" className="text-[#6B1D2F]" />
            Internal Disinfection Standards
          </h3>
          <div class="grid gap-4 md:grid-cols-2">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Default Thermal Cycle
              <select [class]="inputCls" [ngModel]="config().thermal" (ngModelChange)="patchConfig({ thermal: $event })" name="thermal">
                <option value="Thermal Citric Acid 85°C (45 mins)">Thermal Citric Acid 85°C (45 mins)</option>
                <option value="Thermal Citric Acid 90°C (45 mins)">Thermal Citric Acid 90°C (45 mins)</option>
              </select>
            </label>
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Alternate Chemical Cycle
              <select [class]="inputCls" [ngModel]="config().chemical" (ngModelChange)="patchConfig({ chemical: $event })" name="chemical">
                <option value="Peracetic Acid 0.2% (60 mins)">Peracetic Acid 0.2% (60 mins)</option>
                <option value="Peracetic Acid 0.2% (90 mins)">Peracetic Acid 0.2% (90 mins)</option>
              </select>
            </label>
          </div>
        </section>

        <section [class]="panelCls + ' space-y-4 p-5'">
          <h3 class="font-semibold">External Wipe-down SOP</h3>
          <div class="grid gap-4 md:grid-cols-2">
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Mandatory Surface Disinfectant
              <select [class]="inputCls" [ngModel]="config().disinfectant" (ngModelChange)="patchConfig({ disinfectant: $event })" name="disinfectant">
                <option value="Sodium Hypochlorite 1:100 (Bleach)">Sodium Hypochlorite 1:100 (Bleach)</option>
                <option value="Hospital-approved surface disinfectant">Hospital-approved surface disinfectant</option>
              </select>
            </label>
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Mandatory Contact Kill Time (minutes)
              <input
                required
                type="number"
                min="1"
                max="60"
                name="contact"
                [class]="inputCls"
                [ngModel]="config().contact"
                (ngModelChange)="patchConfig({ contact: +$event })"
              />
            </label>
          </div>
        </section>

        <section [class]="panelCls + ' space-y-4 p-5'">
          <h3 class="font-semibold">Weekly Deep-Clean Campaign SOP</h3>
          <div>
            <p class="mb-2 text-sm font-medium text-slate-700">Campaign Duration Window</p>
            <div [class]="toggleGroupCls">
              @for (hours of [12, 16]; track hours) {
                <button
                  type="button"
                  [attr.aria-pressed]="config().duration === hours"
                  [class]="config().duration === hours ? toggleActiveCls : toggleIdleCls"
                  (click)="patchConfig({ duration: hours })"
                >
                  {{ hours }} Hours
                </button>
              }
            </div>
          </div>
          <div class="flex min-h-16 items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
            <div>
              <span class="block text-sm font-semibold text-slate-900">Independent Verifier Policy</span>
              <span class="mt-0.5 block text-sm text-slate-600">Enforce distinct verifier (no self-policing)</span>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="config().distinct"
              aria-label="Independent Verifier Policy"
              (click)="patchConfig({ distinct: !config().distinct })"
              [class]="
                'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] focus-visible:ring-offset-2 ' +
                (config().distinct ? 'border-[#6B1D2F] bg-[#6B1D2F]' : 'border-slate-300 bg-slate-200')
              "
            >
              <span
                [class]="
                  'inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200 ' +
                  (config().distinct ? 'translate-x-6' : 'translate-x-0.5')
                "
              ></span>
            </button>
          </div>
        </section>

        <div class="flex flex-wrap items-center justify-end gap-3">
          @if (saved()) {
            <p role="status" class="mr-auto text-sm font-medium text-emerald-700">Configuration saved.</p>
          }
          <button [class]="primaryCls">
            <app-icon name="check" />
            Save Clinical SOP Configuration
          </button>
        </div>
      </form>
    </div>
  `,
})
export class ClinicalSettingsComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly machine = signal('all');
  readonly saved = signal(false);
  readonly config = signal<SOPConfig>(this.loadSop('tsr-clinical-sop-v1'));

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  storageKey(val: string): string {
    return val === 'all' ? 'tsr-clinical-sop-v1' : `tsr-clinical-sop-machine-${val}`;
  }

  loadSop(key: string): SOPConfig {
    const fallback: SOPConfig = {
      thermal: 'Thermal Citric Acid 85°C (45 mins)',
      chemical: 'Peracetic Acid 0.2% (60 mins)',
      disinfectant: 'Sodium Hypochlorite 1:100 (Bleach)',
      contact: 10,
      photos: true,
      duration: 16,
      distinct: true,
    };
    try {
      const specific = localStorage.getItem(key);
      if (specific) return JSON.parse(specific) as SOPConfig;
      const def = localStorage.getItem('tsr-clinical-sop-v1');
      return def ? (JSON.parse(def) as SOPConfig) : fallback;
    } catch {
      return fallback;
    }
  }

  selectMachine(val: string): void {
    this.machine.set(val);
    this.config.set(this.loadSop(this.storageKey(val)));
    this.saved.set(false);
  }

  patchConfig(patch: Partial<SOPConfig>): void {
    this.config.update(curr => {
      const next = { ...curr, ...patch };
      try {
        localStorage.setItem(this.storageKey(this.machine()), JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    this.saved.set(false);
  }

  saveSop(): void {
    try {
      localStorage.setItem(this.storageKey(this.machine()), JSON.stringify(this.config()));
    } catch {
      // Ignore storage errors
    }
    this.saved.set(true);
    this.state.showToast('Clinical SOP configuration saved locally.');
  }
}
