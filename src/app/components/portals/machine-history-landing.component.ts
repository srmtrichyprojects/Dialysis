import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  INPUT_CLS,
  Machine,
  MachineCleaningLogRow,
  MachineHistoryPhoto,
  MachineSessionHistoryRow,
  PANEL_CLS,
  PRIMARY_CLS,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
  buildMachineCleaningLogs,
  buildMachineSessionHistory,
  categoryForPool,
  formatDateDDMMYYYY,
  localDateKey,
  machineMaintenanceSummary,
  machinePoolName,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import {
  PdfDocumentBuilder,
  PdfJpegAsset,
  PdfPageCanvas,
  drawTsrmmchrcHeader,
  loadPdfJpeg,
} from '../../utils/pdf-builder';
import { downloadBrandedExcel } from '../../utils/excel-export';
import { BadgeComponent } from '../shared/badge.component';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';

type HistorySectionTab = 'Sessions' | 'Cleaning';

@Component({
  selector: 'app-machine-history-landing',
  standalone: true,
  imports: [FormsModule, BadgeComponent, DialogComponent, IconComponent],
  template: `
    <div class="space-y-5">
      <!-- Top Header & Toggle Toolbar -->
      <section [class]="panelCls + ' p-5'">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-start gap-3">
            <button
              type="button"
              aria-label="Back to Machine Floor"
              title="Back to Machine Floor"
              [class]="btnCls + ' w-11 px-0!'"
              (click)="back.emit()"
            >
              <app-icon name="chevron" />
            </button>
            <div>
              <div class="flex flex-wrap items-center gap-2.5">
                <h2 class="text-xl font-semibold text-slate-900">HD-{{ pad2(machine().id) }}-6TRV · History</h2>
                <app-badge [status]="machine().status" />
              </div>
              <p class="mt-1 text-sm text-slate-600">
                Bay {{ machine().bay }} · {{ poolLabel() }} Pool · {{ machine().model || 'Fresenius 4008S' }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" [class]="btnCls" [disabled]="exporting()" (click)="exportActiveSectionExcel()">
              <app-icon name="download" className="h-4 w-4" />
              Export Excel
            </button>
            <button type="button" [class]="primaryCls" [disabled]="exporting()" (click)="exportActiveSectionPdf()">
              <app-icon name="download" className="h-4 w-4" />
              {{ exporting() ? 'Generating PDF...' : activeTab() === 'Sessions' ? 'Export Sessions PDF' : 'Export Cleaning PDF' }}
            </button>
          </div>
        </div>

        <!-- Preventive Maintenance Summary Strip -->
        <div class="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-xl border border-slate-200 bg-[#fcf9fb] px-3.5 py-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Last Maintenance</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ maintenance().lastDate }}</p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-[#fcf9fb] px-3.5 py-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Cycle Duration</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">Every {{ maintenance().cycle }}</p>
          </div>
          <div
            [class]="
              'rounded-xl border px-3.5 py-2.5 ' +
              (maintenance().pending ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-[#fcf9fb]')
            "
          >
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Next Service Due</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ maintenance().nextDueDate }}</p>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#fcf9fb] px-3.5 py-2.5">
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Maintenance Status</p>
              <div class="mt-1">
                @if (maintenance().pending) {
                  <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                    <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
                    Pending{{ maintenance().daysOverdue > 0 ? ' (' + maintenance().daysOverdue + 'd)' : '' }}
                  </span>
                } @else {
                  <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
                    Up to Date
                  </span>
                }
              </div>
            </div>
            @if (state.role() === 'Admin' && maintenance().pending) {
              <button
                type="button"
                (click)="state.approveMachineMaintenance(machine().id)"
                class="cursor-pointer rounded-lg bg-[#6B1D2F] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#541624]"
              >
                Approve Done
              </button>
            }
          </div>
        </div>

        <!-- Section Toggle + Date Range & Contextual Filters -->
        <div class="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <div class="grid gap-1">
            <span class="text-xs font-semibold text-slate-600">Section</span>
            <div role="tablist" aria-label="Machine history sections" [class]="toggleGroupCls">
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 'Sessions'"
                (click)="activeTab.set('Sessions')"
                [class]="activeTab() === 'Sessions' ? toggleActiveCls : toggleIdleCls"
              >
                <span>Session History</span>
                <span
                  [class]="
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ' +
                    (activeTab() === 'Sessions' ? 'bg-[#f7edf0] text-[#6B1D2F]' : 'bg-slate-200/80 text-slate-600')
                  "
                >
                  {{ filteredSessions().length }}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 'Cleaning'"
                (click)="activeTab.set('Cleaning')"
                [class]="activeTab() === 'Cleaning' ? toggleActiveCls : toggleIdleCls"
              >
                <span>Cleaning Logs</span>
                <span
                  [class]="
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ' +
                    (activeTab() === 'Cleaning' ? 'bg-[#f7edf0] text-[#6B1D2F]' : 'bg-slate-200/80 text-slate-600')
                  "
                >
                  {{ filteredCleaning().length }}
                </span>
              </button>
            </div>
          </div>

          <label class="grid min-w-[200px] flex-1 gap-1 text-xs font-semibold text-slate-600">
            Search
            <input
              aria-label="Search machine history"
              placeholder="Session ID, patient, UHID, cleaning log..."
              [class]="inputCls + ' h-10'"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
            />
          </label>

          <label class="grid gap-1 text-xs font-semibold text-slate-600">
            From Date
            <input type="date" aria-label="From date" [class]="inputCls + ' h-10 w-auto!'" [ngModel]="fromDate()" (ngModelChange)="fromDate.set($event)" />
          </label>

          <label class="grid gap-1 text-xs font-semibold text-slate-600">
            To Date
            <input type="date" aria-label="To date" [class]="inputCls + ' h-10 w-auto!'" [ngModel]="toDate()" (ngModelChange)="toDate.set($event)" />
          </label>

          @if (activeTab() === 'Sessions') {
            <label class="grid gap-1 text-xs font-semibold text-slate-600">
              Shift
              <select aria-label="Filter sessions by shift" [class]="inputCls + ' h-10 w-auto! text-xs!'" [ngModel]="shiftFilter()" (ngModelChange)="shiftFilter.set($event)">
                <option value="All">All Shifts</option>
                <option value="MR">MR</option>
                <option value="AF">AF</option>
                <option value="EV">EV</option>
              </select>
            </label>
            <label class="grid gap-1 text-xs font-semibold text-slate-600">
              Status
              <select aria-label="Filter sessions by outcome" [class]="inputCls + ' h-10 w-auto! text-xs!'" [ngModel]="outcomeFilter()" (ngModelChange)="outcomeFilter.set($event)">
                <option value="All">All Statuses</option>
                <option value="Completed">Completed</option>
                <option value="In Session">In Session</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Held / Locked">Held / Locked</option>
              </select>
            </label>
          } @else {
            <label class="grid gap-1 text-xs font-semibold text-slate-600">
              Verification
              <select aria-label="Filter cleaning by verification status" [class]="inputCls + ' h-10 w-auto! text-xs!'" [ngModel]="verificationFilter()" (ngModelChange)="verificationFilter.set($event)">
                <option value="All">All Verifications</option>
                <option value="Verified & Unlocked">Verified &amp; Unlocked</option>
                <option value="Pending Verification">Pending Verification</option>
                <option value="Cleaning Due">Cleaning Due</option>
                <option value="Complaint Raised">Complaint Raised</option>
              </select>
            </label>
            <label class="grid gap-1 text-xs font-semibold text-slate-600">
              Lock Status
              <select aria-label="Filter cleaning by lock status" [class]="inputCls + ' h-10 w-auto! text-xs!'" [ngModel]="lockFilter()" (ngModelChange)="lockFilter.set($event)">
                <option value="All">All Lock States</option>
                <option value="LockedAny">Locked / HOLD</option>
                <option value="Unlocked">Unlocked</option>
                <option value="Maintenance Lock">Maintenance Lock</option>
              </select>
            </label>
          }

          @if (hasFilters()) {
            <button type="button" [class]="btnCls + ' h-10 min-h-10 px-3 text-xs'" (click)="resetFilters()">
              <app-icon name="close" className="h-3.5 w-3.5" />Reset
            </button>
          }
        </div>
      </section>

      <!-- ==================== ACTIVE SECTION TABLE ==================== -->
      @if (activeTab() === 'Sessions') {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="border-b border-slate-200 bg-[#f9f6f8] px-5 py-3">
            <h3 class="text-sm font-semibold text-slate-900">Session History</h3>
          </header>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[720px] text-left text-sm">
              <thead class="border-b border-[#e9e3e7] bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                <tr>
                  <th class="px-5 py-3">DATE</th>
                  <th class="px-5 py-3">SESSION ID</th>
                  <th class="px-5 py-3">PATIENT</th>
                  <th class="px-5 py-3">STATUS</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredSessions(); track row.id) {
                  <tr class="border-t border-slate-100 hover:bg-[#faf4f6]">
                    <td class="whitespace-nowrap px-5 py-3 font-medium text-slate-900">{{ row.dateDisplay }}</td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <button
                        type="button"
                        (click)="openSessionDetail(row.sessionId, row)"
                        class="font-mono text-xs font-semibold text-[#6B1D2F] underline decoration-[#6B1D2F]/40 underline-offset-2 hover:text-[#4e1323] hover:decoration-[#6B1D2F] cursor-pointer"
                      >
                        {{ row.sessionId }}
                      </button>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3 font-medium text-slate-800">{{ row.patientName }}</td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <span [class]="'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + outcomeTone(row.sessionOutcome)">
                        {{ row.sessionOutcome }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
            @if (!filteredSessions().length) {
              <p class="p-8 text-center text-sm text-slate-600">No treatment sessions match the selected filters.</p>
            }
          </div>
        </section>
      } @else {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="border-b border-slate-200 bg-[#f9f6f8] px-5 py-3">
            <h3 class="text-sm font-semibold text-slate-900">Cleaning History Logs</h3>
          </header>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[820px] text-left text-sm">
              <thead class="border-b border-[#e9e3e7] bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                <tr>
                  <th class="px-5 py-3">DATE</th>
                  <th class="px-5 py-3">CLEANING LOG ID</th>
                  <th class="px-5 py-3">SESSION ID</th>
                  <th class="px-5 py-3">IMAGES</th>
                  <th class="px-5 py-3">VERIFICATION</th>
                  <th class="px-5 py-3">LOCK STATUS</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredCleaning(); track row.id) {
                  <tr class="border-t border-slate-100 hover:bg-[#faf4f6]">
                    <td class="whitespace-nowrap px-5 py-3 font-medium text-slate-900">{{ row.dateDisplay }}</td>
                    <td class="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-slate-800">{{ row.cleaningLogId }}</td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <button
                        type="button"
                        (click)="openSessionDetail(row.linkedSessionId, undefined, row)"
                        class="font-mono text-xs font-semibold text-[#6B1D2F] underline decoration-[#6B1D2F]/40 underline-offset-2 hover:text-[#4e1323] hover:decoration-[#6B1D2F] cursor-pointer"
                      >
                        {{ row.linkedSessionId }}
                      </button>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3">
                      @if (row.cleaningImages.length) {
                        <button
                          type="button"
                          (click)="previewPhotos.set({ title: row.cleaningLogId + ' · ' + row.linkedSessionId, subtitle: row.dateDisplay + ' · ' + row.disinfectionType, photos: row.cleaningImages })"
                          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#6B1D2F] hover:border-[#c8aeb8] hover:bg-[#faf4f6] cursor-pointer"
                        >
                          <img [src]="row.cleaningImages[0].src" [alt]="row.cleaningImages[0].label" class="h-5 w-7 rounded object-cover" />
                          <span>{{ row.cleaningImages.length }}</span>
                        </button>
                      } @else {
                        <span class="text-xs text-slate-500">None</span>
                      }
                    </td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <span [class]="'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + verificationTone(row.verificationStatus)">
                        {{ row.verificationStatus }}
                      </span>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <span [class]="'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + lockTone(row.lockStatus)">
                        {{ row.lockStatus }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
            @if (!filteredCleaning().length) {
              <p class="p-8 text-center text-sm text-slate-600">No cleaning logs match the selected filters.</p>
            }
          </div>
        </section>
      }

      <!-- Full Session & Cleaning Detail Modal (opened on Session ID hyperlink click) -->
      @if (selectedDetail(); as detail) {
        <app-dialog [title]="'Session Details · ' + detail.sessionId" [wide]="true" (close)="selectedDetail.set(null)">
          <div class="space-y-5 text-sm">
            @if (detail.session; as s) {
              <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f8f5f7] px-4 py-2.5">
                  <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-700">Dialysis Session Summary</h4>
                  <span [class]="'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + outcomeTone(s.sessionOutcome)">
                    {{ s.sessionOutcome }}
                  </span>
                </div>
                <table class="w-full text-left text-sm">
                  <tbody class="divide-y divide-slate-100">
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Patient &amp; UHID</th>
                      <td class="px-4 py-2.5 font-semibold text-slate-900">{{ s.patientName }} ({{ s.uhid }})</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Date &amp; Shift</th>
                      <td class="px-4 py-2.5 font-medium text-slate-900">{{ s.dateDisplay }} · {{ s.shift }} ({{ s.shiftWindow }})</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Treatment Window</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ s.startFinishTime }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Dialyzer &amp; Duration</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ s.dialyzer }} · {{ s.durationHours }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">UF Target / Achieved</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ s.ufSummary }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Technician / Nurse / MO</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ s.technician }} · {{ s.nurse }} · {{ s.doctor }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Session Lock / Outcome Note</th>
                      <td class="px-4 py-2.5 font-medium text-slate-900">{{ s.lockReason }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            }

            @if (detail.cleaning; as c) {
              <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f8f5f7] px-4 py-2.5">
                  <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-700">Linked Cleaning &amp; Verification Record</h4>
                  <span [class]="'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + lockTone(c.lockStatus)">
                    {{ c.lockStatus }}
                  </span>
                </div>
                <table class="w-full text-left text-sm">
                  <tbody class="divide-y divide-slate-100">
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Cleaning Log ID / Run #</th>
                      <td class="px-4 py-2.5 font-mono text-xs font-semibold text-[#6B1D2F]">{{ c.cleaningLogId }} · Run #{{ c.runNumber }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Logged At</th>
                      <td class="px-4 py-2.5 text-slate-900">{{ c.dateDisplay }} · {{ c.timeDisplay }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Cleaned By</th>
                      <td class="px-4 py-2.5 font-medium text-slate-900">{{ c.cleanedBy }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Disinfection Cycle</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ c.disinfectionType }}</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Verification Status</th>
                      <td class="px-4 py-2.5 text-slate-800">{{ c.verificationStatus }} ({{ c.verifiedBy }})</td>
                    </tr>
                    <tr>
                      <th scope="row" class="w-52 bg-[#fcfbfc] px-4 py-2.5 text-xs font-semibold text-slate-600">Lock Reason</th>
                      <td class="px-4 py-2.5 font-medium text-slate-900">{{ c.lockReason }}</td>
                    </tr>
                  </tbody>
                </table>

                @if (c.cleaningImages.length) {
                  <div class="border-t border-slate-100 bg-slate-50/50 p-4">
                    <p class="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600">Cleaning Evidence Photographs</p>
                    <div class="grid gap-3 sm:grid-cols-3">
                      @for (img of c.cleaningImages; track img.label + $index) {
                        <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                          <img [src]="img.src" [alt]="img.label" class="h-36 w-full object-cover" />
                          <p class="px-3 py-1.5 text-xs font-semibold text-slate-700">{{ img.label }}</p>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </app-dialog>
      }

      <!-- Cleaning Images Quick Modal -->
      @if (previewPhotos(); as modalData) {
        <app-dialog [title]="'Cleaning Evidence · ' + modalData.title" [wide]="true" (close)="previewPhotos.set(null)">
          <p class="mb-4 text-sm text-slate-600">
            HD-{{ pad2(machine().id) }}-6TRV · {{ modalData.subtitle }}
          </p>
          <div class="grid gap-4 sm:grid-cols-3">
            @for (img of modalData.photos; track img.label + $index) {
              <div class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img [src]="img.src" [alt]="img.label" class="h-52 w-full object-cover" />
                <p class="px-3 py-2 text-xs font-semibold text-slate-700">{{ img.label }}</p>
              </div>
            }
          </div>
        </app-dialog>
      }
    </div>
  `,
})
export class MachineHistoryLandingComponent {
  readonly state = inject(DialysisStateService);
  readonly machine = input.required<Machine>();
  readonly back = output<void>();

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;

  readonly todayIso = localDateKey(new Date());
  readonly activeTab = signal<HistorySectionTab>('Sessions');
  readonly query = signal('');
  readonly fromDate = signal('');
  readonly toDate = signal(this.todayIso);

  readonly shiftFilter = signal('All');
  readonly outcomeFilter = signal('All');
  readonly verificationFilter = signal('All');
  readonly lockFilter = signal('All');

  readonly exporting = signal(false);
  readonly selectedDetail = signal<{
    sessionId: string;
    session?: MachineSessionHistoryRow;
    cleaning?: MachineCleaningLogRow;
  } | null>(null);
  readonly previewPhotos = signal<{ title: string; subtitle: string; photos: MachineHistoryPhoto[] } | null>(null);

  readonly allSessions = computed(() =>
    buildMachineSessionHistory(
      this.machine(),
      this.state.bookings(),
      this.state.evidence()[this.machine().id],
      this.state.clinicalRecords(),
      this.todayIso
    )
  );

  readonly allCleaning = computed(() =>
    buildMachineCleaningLogs(
      this.machine(),
      this.allSessions(),
      this.state.evidence()[this.machine().id],
      this.state.queries(),
      this.todayIso
    )
  );

  readonly filteredSessions = computed(() => {
    const q = this.query().trim().toLowerCase();
    const sf = this.shiftFilter();
    const of = this.outcomeFilter();
    const from = this.fromDate();
    const to = this.toDate();

    return this.allSessions().filter(row => {
      if (sf !== 'All' && row.shift !== sf) return false;
      if (of !== 'All' && row.sessionOutcome !== of) return false;
      if (from && row.isoDate < from) return false;
      if (to && row.isoDate > to) return false;
      if (
        q &&
        !`${row.sessionId} ${row.patientName} ${row.uhid} ${row.dialyzer} ${row.technician} ${row.nurse} ${row.doctor} ${row.lockReason}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  readonly filteredCleaning = computed(() => {
    const q = this.query().trim().toLowerCase();
    const vf = this.verificationFilter();
    const lf = this.lockFilter();
    const from = this.fromDate();
    const to = this.toDate();

    return this.allCleaning().filter(row => {
      if (vf !== 'All' && row.verificationStatus !== vf) return false;
      if (
        lf === 'LockedAny' &&
        row.lockStatus === 'Unlocked' &&
        !row.lockReason.toLowerCase().includes('hold') &&
        !row.lockReason.toLowerCase().includes('complaint')
      ) {
        return false;
      }
      if (lf === 'Unlocked' && row.lockStatus !== 'Unlocked') return false;
      if (lf === 'Maintenance Lock' && row.lockStatus !== 'Maintenance Lock') return false;
      if (from && row.isoDate < from) return false;
      if (to && row.isoDate > to) return false;
      if (
        q &&
        !`${row.cleaningLogId} ${row.linkedSessionId} ${row.runNumber} ${row.disinfectionType} ${row.cleanedBy} ${row.verifiedBy} ${row.lockReason}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  readonly maintenance = computed(() => machineMaintenanceSummary(this.machine(), this.todayIso));

  openSessionDetail(
    sessionId: string,
    sessionRow?: MachineSessionHistoryRow,
    cleaningRow?: MachineCleaningLogRow
  ): void {
    const matchedSession = sessionRow || this.allSessions().find(s => s.sessionId === sessionId);
    const matchedCleaning = cleaningRow || this.allCleaning().find(c => c.linkedSessionId === sessionId);
    this.selectedDetail.set({
      sessionId,
      session: matchedSession,
      cleaning: matchedCleaning,
    });
  }

  hasFilters(): boolean {
    return Boolean(
      this.query().trim() ||
        this.shiftFilter() !== 'All' ||
        this.outcomeFilter() !== 'All' ||
        this.verificationFilter() !== 'All' ||
        this.lockFilter() !== 'All' ||
        this.fromDate() ||
        this.toDate() !== this.todayIso
    );
  }

  resetFilters(): void {
    this.query.set('');
    this.shiftFilter.set('All');
    this.outcomeFilter.set('All');
    this.verificationFilter.set('All');
    this.lockFilter.set('All');
    this.fromDate.set('');
    this.toDate.set(this.todayIso);
  }

  pad2(n: number): string {
    return String(n).padStart(2, '0');
  }

  poolLabel(): string {
    return machinePoolName(this.machine().pool);
  }

  outcomeTone(outcome: MachineSessionHistoryRow['sessionOutcome']): string {
    if (outcome === 'Completed') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (outcome === 'In Session') return 'border-blue-200 bg-blue-50 text-blue-800';
    if (outcome === 'Scheduled') return 'border-amber-200 bg-amber-50 text-amber-900';
    return 'border-red-200 bg-red-50 text-red-800';
  }

  verificationTone(status: MachineCleaningLogRow['verificationStatus']): string {
    if (status === 'Verified & Unlocked') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (status === 'Pending Verification') return 'border-amber-200 bg-amber-50 text-amber-900';
    return 'border-red-200 bg-red-50 text-red-800';
  }

  lockTone(status: MachineCleaningLogRow['lockStatus']): string {
    if (status === 'Unlocked') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (status === 'Maintenance Lock') return 'border-slate-300 bg-slate-100 text-slate-800';
    return 'border-red-200 bg-red-50 text-red-800';
  }

  private renderSessionsIntoDoc(doc: PdfDocumentBuilder, rows: MachineSessionHistoryRow[], startPageNum: number): number {
    const m = this.machine();
    const colWidths = [88, 128, 110, 152, 144, 160]; // 782
    const rangeLabel = `Range: ${this.fromDate() ? formatDateDDMMYYYY(this.fromDate()) : 'Commissioning'} to ${formatDateDDMMYYYY(this.toDate() || this.todayIso)}`;
    const startPage = (pageNum: number): { p: PdfPageCanvas; y: number } => {
      const p = doc.addPage('landscape');
      let y = drawTsrmmchrcHeader(
        p,
        `MACHINE SESSION HISTORY REPORT - HD-${this.pad2(m.id)}-6TRV`,
        `Bay ${m.bay} | ${this.poolLabel()} Pool (${categoryForPool(m.pool).code}) | ${rangeLabel} | Sessions: ${rows.length}`,
        `Page ${pageNum}`
      );
      y = p.drawTableRow(
        30,
        y,
        colWidths,
        [
          { text: 'Date & Shift', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Session ID', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Patient & UHID', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Treatment & UF Details', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Care Team', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Outcome & Lock Status', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
        ],
        { fontSize: 7.4, minHeight: 20 }
      );
      return { p, y };
    };

    let pageNum = startPageNum;
    let { p, y } = startPage(pageNum);
    if (!rows.length) {
      p.drawTableRow(30, y, [782], [{ text: 'No treatment sessions matched the selected filters.', align: 'center' }]);
      return pageNum;
    }

    for (const row of rows) {
      if (y > 530) {
        pageNum += 1;
        const next = startPage(pageNum);
        p = next.p;
        y = next.y;
      }
      y = p.drawTableRow(
        30,
        y,
        colWidths,
        [
          { text: `${row.dateDisplay}\n${row.shift} (${row.shiftWindow})` },
          { text: row.sessionId, bold: true },
          { text: `${row.patientName}\nUHID: ${row.uhid}` },
          { text: `${row.dialyzer} | ${row.durationHours}\n${row.ufSummary}\n${row.startFinishTime}` },
          { text: `${row.technician}\n${row.nurse}\n${row.doctor}` },
          { text: `${row.sessionOutcome}\n${row.lockReason}` },
        ],
        { fontSize: 7.1, minHeight: 26, padX: 4, padY: 3 }
      );
    }
    return pageNum;
  }

  private async renderCleaningIntoDoc(doc: PdfDocumentBuilder, rows: MachineCleaningLogRow[], startPageNum: number): Promise<number> {
    const m = this.machine();
    const thumbMap = new Map<string, PdfJpegAsset>();
    const uniqueSrcMap = new Map<string, PdfJpegAsset>();

    for (const row of rows) {
      if (!row.cleaningImages.length) continue;
      const src = row.cleaningImages[0].src;
      if (uniqueSrcMap.has(src)) {
        thumbMap.set(row.id, uniqueSrcMap.get(src)!);
        continue;
      }
      const asset = await loadPdfJpeg(src, `cln_${uniqueSrcMap.size + 1}`);
      if (asset) {
        doc.registerImage(asset);
        uniqueSrcMap.set(src, asset);
        thumbMap.set(row.id, asset);
      }
    }

    const colWidths = [74, 92, 122, 152, 66, 124, 152]; // 782
    const rangeLabel = `Range: ${this.fromDate() ? formatDateDDMMYYYY(this.fromDate()) : 'Commissioning'} to ${formatDateDDMMYYYY(this.toDate() || this.todayIso)}`;
    const startPage = (pageNum: number): { p: PdfPageCanvas; y: number } => {
      const p = doc.addPage('landscape');
      let y = drawTsrmmchrcHeader(
        p,
        `MACHINE CLEANING & VERIFICATION LOGS - HD-${this.pad2(m.id)}-6TRV`,
        `Bay ${m.bay} | ${this.poolLabel()} Pool (${categoryForPool(m.pool).code}) | ${rangeLabel} | Logs: ${rows.length}`,
        `Page ${pageNum}`
      );
      y = p.drawTableRow(
        30,
        y,
        colWidths,
        [
          { text: 'Date & Time', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Cleaning Log / Run', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Linked Session ID', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Disinfection & Cleaner', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Cleaning Img', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 }, align: 'center' },
          { text: 'Verification', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
          { text: 'Lock Status & Reason', bold: true, fill: { r: 0.96, g: 0.93, b: 0.95 } },
        ],
        { fontSize: 7.4, minHeight: 20 }
      );
      return { p, y };
    };

    let pageNum = startPageNum;
    let { p, y } = startPage(pageNum);
    if (!rows.length) {
      p.drawTableRow(30, y, [782], [{ text: 'No cleaning logs matched the selected filters.', align: 'center' }]);
      return pageNum;
    }

    for (const row of rows) {
      const thumb = thumbMap.get(row.id);
      if (y > 525) {
        pageNum += 1;
        const next = startPage(pageNum);
        p = next.p;
        y = next.y;
      }
      const rowStartY = y;
      const imgText = thumb ? '' : row.cleaningImages.length ? `${row.cleaningImages.length} photo(s)` : 'None';
      y = p.drawTableRow(
        30,
        y,
        colWidths,
        [
          { text: `${row.dateDisplay}\n${row.timeDisplay}` },
          { text: `${row.cleaningLogId}\nRun #${row.runNumber}`, bold: true },
          { text: row.linkedSessionId },
          { text: `${row.disinfectionType}\nBy: ${row.cleanedBy}` },
          { text: imgText, align: 'center' },
          { text: `${row.verificationStatus}\n${row.verifiedBy}` },
          { text: `${row.lockStatus}\n${row.lockReason}` },
        ],
        { fontSize: 7.1, minHeight: thumb ? 36 : 24, padX: 4, padY: 3 }
      );
      if (thumb) {
        const imgColX = 30 + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3];
        p.image(thumb, imgColX + 4, rowStartY + 3, colWidths[4] - 8, y - rowStartY - 6);
      }
    }
    return pageNum;
  }

  async exportActiveSectionPdf(): Promise<void> {
    this.exporting.set(true);
    try {
      const doc = new PdfDocumentBuilder();
      if (this.activeTab() === 'Sessions') {
        this.renderSessionsIntoDoc(doc, this.filteredSessions(), 1);
        const fname = `machine-sessions-HD-${this.pad2(this.machine().id)}.pdf`;
        doc.download(fname);
        this.state.showToast(`Downloaded ${fname}`);
      } else {
        await this.renderCleaningIntoDoc(doc, this.filteredCleaning(), 1);
        const fname = `machine-cleaning-logs-HD-${this.pad2(this.machine().id)}.pdf`;
        doc.download(fname);
        this.state.showToast(`Downloaded ${fname}`);
      }
    } finally {
      this.exporting.set(false);
    }
  }

  exportActiveSectionExcel(): void {
    const m = this.machine();
    const rangeLabel = `Range: ${this.fromDate() ? formatDateDDMMYYYY(this.fromDate()) : 'Commissioning'} to ${formatDateDDMMYYYY(this.toDate() || this.todayIso)}`;
    if (this.activeTab() === 'Sessions') {
      const rows = this.filteredSessions();
      const fname = `machine-sessions-HD-${this.pad2(m.id)}.xlsx`;
      downloadBrandedExcel({
        filename: fname,
        sheetName: 'Session History',
        title: `MACHINE SESSION HISTORY - HD-${this.pad2(m.id)}-6TRV`,
        subtitle: `Bay ${m.bay} | ${this.poolLabel()} Pool | ${rangeLabel} | Sessions: ${rows.length}`,
        headers: ['Date', 'Shift', 'Session ID', 'Patient Name', 'UHID', 'Dialyzer', 'Duration', 'UF Summary', 'Technician', 'Nurse', 'Doctor', 'Status', 'Lock / Note'],
        rows: rows.map(r => [r.dateDisplay, `${r.shift} (${r.shiftWindow})`, r.sessionId, r.patientName, r.uhid, r.dialyzer, r.durationHours, r.ufSummary, r.technician, r.nurse, r.doctor, r.sessionOutcome, r.lockReason]),
      });
      this.state.showToast(`Downloaded ${fname}`);
    } else {
      const rows = this.filteredCleaning();
      const fname = `machine-cleaning-logs-HD-${this.pad2(m.id)}.xlsx`;
      downloadBrandedExcel({
        filename: fname,
        sheetName: 'Cleaning Logs',
        title: `MACHINE CLEANING LOGS - HD-${this.pad2(m.id)}-6TRV`,
        subtitle: `Bay ${m.bay} | ${this.poolLabel()} Pool | ${rangeLabel} | Logs: ${rows.length}`,
        headers: ['Date', 'Time', 'Cleaning Log ID', 'Run #', 'Linked Session ID', 'Disinfection Cycle', 'Cleaned By', 'Verification', 'Verified By', 'Lock Status', 'Lock Reason'],
        rows: rows.map(r => [r.dateDisplay, r.timeDisplay, r.cleaningLogId, r.runNumber, r.linkedSessionId, r.disinfectionType, r.cleanedBy, r.verificationStatus, r.verifiedBy, r.lockStatus, r.lockReason]),
      });
      this.state.showToast(`Downloaded ${fname}`);
    }
  }
}
