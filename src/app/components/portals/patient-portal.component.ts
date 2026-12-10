import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  CLINICAL_SHIFTS,
  INPUT_CLS,
  PANEL_CLS,
  PATIENT_PROFILES,
  PRIMARY_CLS,
  PatientReport,
  localDateKey,
  passportPDF,
  validOrderId,
} from '../../models/dialysis.models';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { BrandLogoComponent } from '../shared/brand-logo.component';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';
import { PatientQrDialogComponent } from '../shared/patient-qr-dialog.component';

@Component({
  selector: 'app-patient-passport',
  standalone: true,
  imports: [BrandLogoComponent, IconComponent, PatientQrDialogComponent],
  template: `
    <section class="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#dac1c8] bg-white shadow-sm">
      <div class="bg-[#6B1D2F] px-5 py-4 text-white sm:px-6">
        <p class="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-rose-50">
          <app-brand-logo className="h-6 w-6 text-white" />
          {{ state.pt('EMERGENCY DIALYSIS PASSPORT', 'அவசர டயாலிசிஸ் பாஸ்போர்ட்') }}
        </p>
        <div class="mt-4 flex items-end justify-between gap-4">
          <div>
            <h2 class="text-2xl font-semibold sm:text-3xl">{{ profile.name }}</h2>
            <p class="mt-1.5 text-sm text-rose-100">
              UHID {{ profile.uhid }} · {{ profile.age }} {{ state.pt('years', 'வயது') }} · {{ state.pt(profile.sex, 'ஆண்') }}
            </p>
          </div>
          <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-xl font-bold text-[#6B1D2F] shadow-sm">
            {{ profile.blood }}
          </span>
        </div>
      </div>

      <div class="p-4 sm:p-5">
        <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          @for (entry of entries(); track entry[0]) {
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <dt class="text-xs text-slate-600">{{ entry[0] }}</dt>
              <dd class="mt-1.5 text-sm font-semibold leading-5">{{ entry[1] }}</dd>
            </div>
          }
        </dl>

        <div class="mt-3 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p class="flex items-center gap-2 text-sm font-semibold">
              <app-icon name="shield" />
              {{ state.pt('Hepatitis Negative', 'ஹெபடைடிஸ் இல்லை') }}
            </p>
            <p class="mt-1 text-xs leading-5">
              Anti-HCV, HBsAg, HIV · {{ state.pt('Non-reactive', 'எதிர்வினையற்றது') }} ·
              {{ state.pt('Screened 20 Nov 2025', '20 நவம்பர் 2025 அன்று பரிசோதிக்கப்பட்டது') }}
            </p>
          </div>
          <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button type="button" [class]="btnCls + ' w-full sm:w-auto'" (click)="qrOpen.set(true)">
              <app-icon name="grid" className="h-4 w-4" />
              {{ state.pt('Show QR', 'QR காண்பி') }}
            </button>
            <button type="button" [class]="primaryCls + ' w-full sm:w-auto'" (click)="downloadPassport()">
              {{ state.pt('Download PDF', 'PDF பதிவிறக்கவும்') }}
              <app-icon name="arrow" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    @if (qrOpen()) {
      <app-patient-qr-dialog
        [patientId]="profile.uhid"
        [patientName]="profile.name"
        [age]="profile.age"
        [sex]="profile.sex"
        [bloodGroup]="profile.blood"
        [phone]="profile.phone"
        [diagnosis]="profile.diagnosis"
        [access]="profile.access"
        (close)="qrOpen.set(false)"
      />
    }
  `,
})
export class PatientPassportComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly profile = PATIENT_PROFILES[0];
  readonly qrOpen = signal(false);

  readonly entries = computed<[string, string][]>(() => [
    [this.state.pt('Phone number', 'தொலைபேசி எண்'), this.profile.phone],
    [this.state.pt('Vascular access', 'இரத்த நாள அணுகல்'), this.state.pt('Left forearm AV Fistula', 'இடது முன்கை AV ஃபிஸ்டுலா')],
    [this.state.pt('Dry weight target', 'உலர் எடை இலக்கு'), `${this.profile.dry.toFixed(1)} kg`],
    [
      this.state.pt('Emergency nephrologist', 'அவசர சிறுநீரக மருத்துவர்'),
      `Dr. Meera Raman · ${this.state.pt('Renal Care Desk', 'சிறுநீரக பராமரிப்பு மையம்')}`,
    ],
  ]);

  downloadPassport(): void {
    passportPDF();
  }

}

@Component({
  selector: 'app-patient-pages',
  standalone: true,
  imports: [FormsModule, DialogComponent, IconComponent, SafeUrlPipe],
  template: `
    <div class="space-y-4">
      @if (message()) {
        <p role="status" class="rounded-lg bg-blue-50 p-4 text-sm text-blue-900">{{ message() }}</p>
      }

      @if (state.view() === 'Pending Test') {
        <section [class]="panelCls + ' overflow-hidden'">
          <div class="space-y-3 border-b border-slate-200 p-5">
            <h2 class="font-semibold">{{ state.pt('Doctor-prescribed reports', 'மருத்துவர் பரிந்துரைத்த அறிக்கைகள்') }}</h2>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[640px] text-center text-sm">
              <thead class="bg-slate-50 text-xs text-slate-600">
                <tr>
                  @for (label of ['REPORT', 'ORDER ID *', 'STATUS', 'DOCUMENT']; track label) {
                    <th class="px-3 py-4">{{ label }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (test of tests(); track test) {
                  @let uploaded = uploadedReportFor(test);
                  <tr class="border-t border-slate-100">
                    <td class="px-3 py-4 font-medium">{{ test }}</td>
                    <td class="px-3 py-4">
                      <input
                        [attr.aria-label]="test + ' Order ID'"
                        inputmode="numeric"
                        maxlength="2"
                        pattern="[0-9]{1,2}"
                        [ngModel]="orderValueFor(test, uploaded)"
                        (ngModelChange)="onOrderInput(test, $event)"
                        (blur)="saveOrderId(test, uploaded)"
                        [class]="inputCls + ' max-w-40 text-center'"
                        placeholder="1–2 digits"
                      />
                    </td>
                    <td class="px-3 py-4">{{ uploaded ? 'Uploaded' : 'Awaiting upload' }}</td>
                    <td class="px-3 py-4">
                      <div class="flex flex-wrap justify-center gap-2">
                        @if (uploaded) {
                          <button type="button" [class]="btnCls" (click)="failed.set(false); preview.set(uploaded)">
                            View
                          </button>
                        }
                        <label [class]="btnCls + ' cursor-pointer focus-within:ring-2 focus-within:ring-[#6B1D2F]'">
                          {{ uploaded ? 'Replace' : 'Upload' }}
                          <input
                            class="sr-only"
                            [attr.aria-label]="'Upload ' + test"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            (change)="onFileSelected(test, $event)"
                          />
                        </label>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="p-4 text-sm text-slate-600">
            {{ !tests().length ? 'No reports have been prescribed yet. ' : '' }}
            PDF or image, up to 2 MB per report. Order ID is recorded with every upload. Saved in this browser only.
          </p>
        </section>
      }

      @if (state.view() === 'Scheduled Dialysis') {
        <section [class]="panelCls + ' p-5'">
          <h2 class="mb-4 font-semibold">{{ state.pt('Scheduled sessions', 'திட்டமிடப்பட்ட அமர்வுகள்') }}</h2>
          <div class="space-y-3">
            @for (b of upcomingSessions(); track b.id) {
              <div class="rounded-lg border border-slate-200 p-4">
                <p class="font-semibold">{{ b.date }} · {{ shiftRange(b.shift) }}</p>
                <p class="mt-2 break-all font-mono text-sm">{{ b.id }}</p>
                <p class="mt-2 text-sm">HD-{{ pad(b.machine) }} · {{ machineTechnician(b.machine) }}</p>
              </div>
            }
            @if (!upcomingSessions().length) {
              <p class="text-sm text-slate-600">No upcoming sessions.</p>
            }
          </div>
        </section>
      }

      @if (state.view() === 'History') {
        @if (selectedHistory(); as sel) {
          <button type="button" [class]="btnCls" (click)="historyId.set('')">
            <app-icon name="chevron" />
            {{ state.pt('Back to History', 'வரலாற்றுக்குத் திரும்பு') }}
          </button>
          <section [class]="panelCls + ' overflow-hidden'">
            <header class="bg-[#6B1D2F] p-5 text-white md:p-6">
              <p class="text-xs font-semibold tracking-widest">DIALYSIS SESSION DETAILS</p>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-2xl font-semibold">{{ formatSessionDate(sel.date) }}</h2>
                  <p class="mt-2 text-sm">{{ shiftRange(sel.shift) }}</p>
                </div>
                <span class="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-[#6B1D2F]">Completed</span>
              </div>
            </header>
            <div class="grid gap-6 p-5 md:grid-cols-2">
              <section>
                <h3 class="mb-4 font-semibold">Session & Care Team</h3>
                <dl class="grid gap-4 sm:grid-cols-2">
                  @for (entry of sessionDetails(sel); track entry[0]) {
                    <div class="min-w-0 rounded-lg bg-slate-50 p-3">
                      <dt class="text-sm text-slate-600">{{ entry[0] }}</dt>
                      <dd class="mt-1 break-words text-sm font-semibold">{{ entry[1] }}</dd>
                    </div>
                  }
                </dl>
              </section>
              <section>
                <h3 class="mb-4 font-semibold">Uploaded Reports</h3>
                @if (reportsForSession(sel.id).length) {
                  <div class="grid gap-3 md:grid-cols-2">
                    @for (rep of reportsForSession(sel.id); track rep.id) {
                      <button type="button" [class]="btnCls + ' min-w-0 justify-start p-3 text-left'" (click)="failed.set(false); preview.set(rep)">
                        <app-icon name="log" />
                        <span class="min-w-0">
                          <strong class="block break-words">{{ rep.test }}</strong>
                          <span class="mt-1 block text-xs text-slate-600">Order ID · {{ rep.orderId || 'Needs entry' }}</span>
                        </span>
                      </button>
                    }
                  </div>
                } @else {
                  <p class="text-sm text-slate-600">No patient-uploaded reports for this session.</p>
                }

                <h4 class="mb-3 mt-5 text-sm font-semibold">General patient reports</h4>
                @if (generalReports().length) {
                  <div class="grid gap-3 md:grid-cols-2">
                    @for (rep of generalReports(); track rep.id) {
                      <button type="button" [class]="btnCls + ' min-w-0 justify-start p-3 text-left'" (click)="failed.set(false); preview.set(rep)">
                        <app-icon name="log" />
                        <span class="min-w-0">
                          <strong class="block break-words">{{ rep.test }}</strong>
                          <span class="mt-1 block text-xs text-slate-600">Order ID · {{ rep.orderId || 'Needs entry' }}</span>
                        </span>
                      </button>
                    }
                  </div>
                } @else {
                  <p class="text-sm text-slate-600">No patient-uploaded reports for this session.</p>
                }
              </section>
            </div>
          </section>
        } @else {
          <h2 class="text-lg font-semibold">{{ state.pt('Previous dialysis sessions', 'முந்தைய டயாலிசிஸ் அமர்வுகள்') }}</h2>
          <div class="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            @for (b of completedSessions(); track b.id) {
              <article [class]="panelCls + ' overflow-hidden'">
                <button
                  type="button"
                  class="w-full p-5 text-left transition hover:bg-[#fbf5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6B1D2F]"
                  (click)="historyId.set(b.id)"
                >
                  <span class="mb-4 flex items-center justify-between">
                    <span class="rounded-xl border border-[#f0e0e6] bg-linear-to-br from-[#faf2f5] to-[#f3e3e9] p-2.5 text-[#6B1D2F]">
                      <app-icon name="calendar" />
                    </span>
                    <app-icon name="arrow" className="text-[#6B1D2F]" />
                  </span>
                  <h3 class="font-semibold">{{ formatSessionDate(b.date) }}</h3>
                  <p class="mt-2 text-sm text-slate-600">{{ shiftNameTime(b.shift) }}</p>
                  <p class="mt-1 text-sm text-slate-600">HD-{{ pad(b.machine) }} · Bay {{ machineBay(b.machine) }}</p>
                  <p class="mt-3 break-all font-mono text-xs text-slate-600">Session ID · {{ b.id }}</p>
                  <span class="mt-4 flex items-center justify-between gap-2">
                    <span class="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">Completed</span>
                    <span class="text-xs font-medium text-[#6B1D2F]">View session details</span>
                  </span>
                </button>
              </article>
            }
          </div>
        }
      }

      @if (preview(); as rep) {
        <app-dialog [title]="rep.test" [wide]="true" (close)="preview.set(null)">
          @if (rep.mime === 'application/pdf') {
            <object [attr.data]="rep.data | safeUrl" type="application/pdf" class="h-[65vh] w-full">
              <a [href]="rep.data" [download]="rep.filename">Download PDF</a>
            </object>
          } @else if (failed()) {
            <div class="p-10 text-center">
              <app-icon name="log" className="mx-auto h-10 w-10" />
              <p class="mt-3 text-sm">Image unavailable. Download the original below.</p>
            </div>
          } @else {
            <img [src]="rep.data" [alt]="rep.test + ' report'" (error)="failed.set(true)" class="max-h-[65vh] w-full object-contain" />
          }
          <a [class]="btnCls + ' mt-4'" [href]="rep.data" [download]="rep.filename">Download Report</a>
        </app-dialog>
      }
    </div>
  `,
})
export class PatientPagesComponent {
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;

  readonly orders = signal<Record<string, string>>({});
  readonly message = signal('');
  readonly preview = signal<PatientReport | null>(null);
  readonly failed = signal(false);
  readonly historyId = signal('');

  readonly today = localDateKey(new Date());

  readonly clinicalPatient = computed(() =>
    this.state.clinicalRecords().find(p => p.id === '2563-1024')
  );

  readonly sessionId = computed(() => this.clinicalPatient()?.sessionId || '');

  readonly tests = computed(() => this.clinicalPatient()?.prescribed || []);

  readonly patientReports = computed(() =>
    this.state.patientReports().filter(r => r.group === 'Doctor')
  );

  readonly sessions = computed<Booking[]>(() => [
    ...this.state.bookings().filter(b => b.patient === 'R. Krishnan'),
    ...['2025-11-25', '2025-11-22', '2025-11-19'].map((date, index) => ({
      id: `2563-6TRV-N-${date.replace(/-/g, '')}-MR-${index + 1}`,
      date,
      shift: 'MR',
      machine: 4,
      patient: 'R. Krishnan',
      status: 'Completed' as const,
    })),
  ]);

  readonly upcomingSessions = computed(() => this.sessions().filter(b => b.date >= this.today));
  readonly completedSessions = computed(() => this.sessions().filter(b => b.status === 'Completed'));
  readonly selectedHistory = computed(() => this.sessions().find(b => b.id === this.historyId()));

  uploadedReportFor(test: string): PatientReport | undefined {
    const sess = this.sessionId() || undefined;
    return this.patientReports().find(r => r.test === test && r.sessionId === sess);
  }

  orderValueFor(test: string, uploaded?: PatientReport): string {
    return this.orders()[test] ?? uploaded?.orderId ?? '';
  }

  onOrderInput(test: string, raw: string): void {
    const clean = String(raw || '').replace(/\D/g, '').slice(0, 2);
    this.orders.update(curr => ({ ...curr, [test]: clean }));
  }

  saveOrderId(test: string, report?: PatientReport): void {
    const orderId = this.orders()[test] || report?.orderId || '';
    if (!report || !validOrderId(orderId)) return;
    const next = this.state.patientReports().map(item => (item.id === report.id ? { ...item, orderId } : item));
    try {
      localStorage.setItem('tsr-patient-reports-1024', JSON.stringify(next));
      this.state.patientReports.set(next);
    } catch {
      this.message.set('Unable to save Order ID. Browser storage unavailable.');
      return;
    }
    const cp = this.clinicalPatient();
    if (cp?.uploads[test]) {
      this.state.updateClinical({ ...cp, uploads: { ...cp.uploads, [test]: { ...cp.uploads[test], orderId } } });
    }
  }

  onFileSelected(test: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const uploaded = this.uploadedReportFor(test);
    const orderId = this.orders()[test] || uploaded?.orderId || '';
    if (!validOrderId(orderId)) {
      this.message.set('Enter a one- or two-digit Order ID before uploading.');
      return;
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      this.message.set('Choose a PDF, JPG, PNG or WebP up to 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => this.message.set('Unable to read this report.');
    reader.onload = () => {
      const cp = this.clinicalPatient();
      const sess = this.sessionId() || undefined;
      const report: PatientReport = {
        id: crypto.randomUUID(),
        group: 'Doctor',
        test,
        prescribedBy: cp?.doctor || 'Dr. Meera Raman',
        filename: file.name,
        mime: file.type,
        uploaded: new Date().toISOString(),
        data: String(reader.result),
        orderId,
        sessionId: sess,
      };
      const next = [
        report,
        ...this.state.patientReports().filter(item => !(item.test === test && item.sessionId === report.sessionId)),
      ];
      try {
        localStorage.setItem('tsr-patient-reports-1024', JSON.stringify(next));
        this.state.patientReports.set(next);
      } catch {
        this.message.set('Browser storage unavailable. Report was not saved.');
        return;
      }
      if (cp) {
        this.state.updateClinical({
          ...cp,
          uploads: { ...cp.uploads, [test]: { name: file.name, data: report.data, mime: file.type, orderId } },
        });
      }
      this.message.set('Report and Order ID saved in this browser.');
    };
    reader.readAsDataURL(file);
  }

  reportsForSession(id: string): PatientReport[] {
    return this.patientReports().filter(r => r.sessionId === id);
  }

  generalReports(): PatientReport[] {
    return this.patientReports().filter(r => !r.sessionId);
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  shiftRange(code: string): string {
    return CLINICAL_SHIFTS.find(s => s.code === code)?.range || code;
  }

  shiftNameTime(code: string): string {
    const s = CLINICAL_SHIFTS.find(item => item.code === code);
    return s ? `${s.name} · ${s.time}` : code;
  }

  machineBay(id: number): string {
    return this.state.machines().find(m => m.id === id)?.bay || 'Not recorded';
  }

  machineTechnician(id: number): string {
    return this.state.machines().find(m => m.id === id)?.technician || 'Technician not assigned';
  }

  formatSessionDate(date: string): string {
    return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  sessionDetails(sel: Booking): [string, string][] {
    const cp = this.clinicalPatient();
    return [
      ['Session ID', sel.id],
      ['Patient / UHID', 'R. Krishnan · 2563-1024'],
      ['Machine / Bay', `HD-${this.pad(sel.machine)} · ${this.machineBay(sel.machine)}`],
      ['Technician', this.machineTechnician(sel.machine)],
      ['Nephrologist', cp?.doctor || 'Not recorded'],
      ['Duration / Dialyzer', `${sel.duration ? `${sel.duration} hours` : 'Not recorded'} · ${sel.dialyzer || 'Not recorded'}`],
    ];
  }
}
