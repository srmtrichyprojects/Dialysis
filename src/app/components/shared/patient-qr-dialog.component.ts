import { Component, computed, input, output, signal } from '@angular/core';
import { BTN_CLS, createDummyQrSvg, downloadDummyQr } from '../../models/dialysis.models';
import { DialogComponent } from './dialog.component';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-patient-qr-dialog',
  standalone: true,
  imports: [DialogComponent, IconComponent],
  template: `
    <app-dialog title="Patient QR" (close)="close.emit()">
      <div class="space-y-5">
        <button
          type="button"
          aria-label="Show patient demographics"
          class="mx-auto block rounded-2xl border border-slate-300 bg-white p-3 shadow-sm transition hover:border-[#6B1D2F] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer"
          (click)="detailsOpen.set(true)"
        >
          <img [src]="qrDataUrl()" alt="Patient dummy QR code" class="h-60 w-60" />
        </button>

        @if (!detailsOpen()) {
          <p class="text-center text-sm text-slate-600">Click the QR to view the patient’s basic demographics.</p>
        } @else {
          <section class="rounded-2xl border border-slate-300 bg-slate-50 p-4">
            <div class="mb-3 flex justify-end">
              <button
                type="button"
                aria-label="Download QR"
                title="Download QR"
                [class]="btnCls + ' w-11 px-0!'"
                (click)="downloadQr()"
              >
                <app-icon name="download" className="h-4 w-4" />
              </button>
            </div>
            <dl class="grid gap-3 sm:grid-cols-2">
              @for (entry of demographics(); track entry[0]) {
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <dt class="text-xs font-medium text-slate-600">{{ entry[0] }}</dt>
                  <dd class="mt-1 text-sm font-semibold text-slate-900">{{ entry[1] }}</dd>
                </div>
              }
            </dl>
          </section>
        }
      </div>
    </app-dialog>
  `,
})
export class PatientQrDialogComponent {
  readonly patientId = input.required<string>();
  readonly patientName = input.required<string>();
  readonly age = input.required<number>();
  readonly sex = input.required<string>();
  readonly bloodGroup = input.required<string>();
  readonly phone = input<string>('');
  readonly diagnosis = input<string>('');
  readonly access = input<string>('');
  readonly close = output<void>();

  readonly detailsOpen = signal(false);
  readonly btnCls = BTN_CLS;
  readonly qrDataUrl = computed(
    () => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(createDummyQrSvg(this.patientId(), this.patientName()))}`
  );
  readonly demographics = computed<[string, string][]>(() => [
    ['Patient name', this.patientName()],
    ['UHID / Patient ID', this.patientId()],
    ['Age / Sex', `${this.age()} / ${this.sex()}`],
    ['Blood group', this.bloodGroup()],
    ['Phone number', this.phone() || 'Not recorded'],
    ['Diagnosis', this.diagnosis() || 'Not recorded'],
    ['Vascular access', this.access() || 'Not recorded'],
  ]);

  downloadQr(): void {
    downloadDummyQr(this.patientId(), this.patientName());
  }
}
