import { Component, ElementRef, OnDestroy, OnInit, ViewChild, input, output, signal } from '@angular/core';
import { BTN_CLS, PRIMARY_CLS, PhotoRecord, formatDateTimeDDMMYYYY } from '../../models/dialysis.models';
import { DialogComponent } from './dialog.component';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-photo-proof',
  standalone: true,
  template: `
    <figure>
      @if (source() && !failed()) {
        <img
          [src]="source()"
          (error)="failed.set(true)"
          alt="Uploaded cleaning evidence of couch and machine"
          class="max-h-52 w-full rounded-lg border border-slate-200 object-contain"
        />
      } @else {
        <div class="flex h-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#d8c3cd] bg-[#fcf9fb] text-slate-600">
          <svg role="img" aria-label="Illustration of couch and dialysis machine" viewBox="0 0 220 80" class="h-20 w-56">
            <g fill="#f2e7eb" stroke="#6B1D2F" stroke-width="2">
              <rect x="140" y="5" width="40" height="62" rx="5" />
              <rect x="148" y="13" width="24" height="21" rx="2" />
              <path d="M145 72h30 M50 49h75v13H50z M50 62v12 M120 62v12 M43 32l14 17" />
              <circle cx="153" cy="45" r="3" />
            </g>
          </svg>
          <p class="text-sm font-medium">{{ failed() ? 'Cleaning photo unavailable' : 'Disinfected couch & machine' }}</p>
          <p class="text-xs">Cleaning image</p>
        </div>
      }
      @if (record(); as rec) {
        <figcaption class="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p class="font-medium">{{ rec.source === 'camera' ? 'Camera capture requested' : 'Existing file selected' }}</p>
          <p class="mt-1">{{ rec.capturedAt ? 'Device capture return: ' + formatDate(rec.capturedAt) : 'Capture time unknown' }}</p>
          <p class="mt-1">Added locally: {{ formatDate(rec.receivedAt) }}</p>
          <p class="mt-1 text-xs text-slate-600">Device time · Read-only · Not server verified</p>
        </figcaption>
      }
    </figure>
  `,
})
export class PhotoProofComponent {
  readonly source = input<string | undefined>();
  readonly record = input<PhotoRecord | undefined>();
  readonly failed = signal(false);

  formatDate(iso: string): string {
    return formatDateTimeDDMMYYYY(iso);
  }
}

@Component({
  selector: 'app-live-camera',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="space-y-4">
      <video #videoEl muted autoplay playsinline aria-hidden="true" class="pointer-events-none absolute h-px w-px opacity-0"></video>
      <div class="flex min-h-48 items-center justify-center overflow-hidden rounded-xl bg-slate-950">
        <canvas
          #canvasEl
          role="img"
          aria-label="Live camera view with continuously updating device date and time"
          [class]="'max-h-[60vh] w-full object-contain ' + (ready() && !error() ? '' : 'hidden')"
        ></canvas>
        @if (!ready() && !error()) {
          <p role="status" class="p-8 text-sm text-slate-200">Starting camera… Please allow camera access.</p>
        }
        @if (error()) {
          <p role="alert" class="p-6 text-sm leading-6 text-white">{{ error() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-slate-600">Live device date and time · Visible in camera view</p>
        @if (error()) {
          <button type="button" [class]="primaryCls" (click)="retry()">Retry Camera</button>
        } @else {
          <button type="button" [disabled]="!ready()" [class]="ready() ? primaryCls : btnCls" (click)="capture()">
            <app-icon name="camera" />Capture Photo
          </button>
        }
      </div>
    </div>
  `,
})
export class LiveCameraComponent implements OnInit, OnDestroy {
  @ViewChild('videoEl', { static: true }) videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('canvasEl', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly captured = output<{ data: string; record: PhotoRecord }>();
  readonly ready = signal(false);
  readonly error = signal('');
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;

  private stream?: MediaStream;
  private frameId = 0;
  private frameTime = '';
  private destroyed = false;

  ngOnInit(): void {
    this.startCamera();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanup();
  }

  retry(): void {
    this.cleanup();
    this.startCamera();
  }

  private cleanup(): void {
    cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = undefined;
    if (this.videoRef?.nativeElement) {
      this.videoRef.nativeElement.srcObject = null;
    }
  }

  private async startCamera(): Promise<void> {
    this.ready.set(false);
    this.error.set('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires a secure connection and a supported browser.');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      if (this.destroyed) {
        this.cleanup();
        return;
      }
      const element = this.videoRef.nativeElement;
      element.srcObject = this.stream;
      await element.play();
      const draw = () => {
        if (this.destroyed) return;
        const target = this.canvasRef.nativeElement;
        const context = target.getContext('2d');
        if (target && context && element.videoWidth && element.videoHeight) {
          const scale = Math.min(1, 1280 / element.videoWidth);
          const width = Math.round(element.videoWidth * scale);
          const height = Math.round(element.videoHeight * scale);
          if (target.width !== width || target.height !== height) {
            target.width = width;
            target.height = height;
          }
          context.drawImage(element, 0, 0, width, height);
          const now = new Date();
          this.frameTime = now.toISOString();
          const font = Math.max(16, Math.round(width / 38));
          const padding = Math.round(font * 0.7);
          const stamp = formatDateTimeDDMMYYYY(now, true);
          context.font = `600 ${font}px sans-serif`;
          const boxWidth = Math.min(width, context.measureText(stamp).width + padding * 2);
          const boxHeight = font + padding * 2;
          context.fillStyle = 'rgba(15,23,42,0.88)';
          context.fillRect(0, height - boxHeight, boxWidth, boxHeight);
          context.fillStyle = '#ffffff';
          context.textBaseline = 'middle';
          context.fillText(stamp, padding, height - boxHeight / 2, width - padding * 2);
          this.ready.set(true);
        }
        this.frameId = requestAnimationFrame(draw);
      };
      draw();
    } catch (cause) {
      this.cleanup();
      if (this.destroyed) return;
      const name = cause instanceof Error ? cause.name : '';
      this.error.set(
        name === 'NotAllowedError'
          ? 'Camera permission was denied or blocked. Allow camera access in browser settings.'
          : name === 'NotFoundError'
            ? 'No camera found. Connect or enable a camera and try again.'
            : name === 'NotReadableError'
              ? 'The camera is busy. Close other camera applications and try again.'
              : 'Unable to start the camera. Allow camera access and try again in a supported browser.'
      );
    }
  }

  capture(): void {
    if (!this.ready() || !this.frameTime) return;
    try {
      const data = this.canvasRef.nativeElement.toDataURL('image/jpeg', 0.86);
      const capturedAt = this.frameTime;
      this.captured.emit({
        data,
        record: {
          source: 'camera',
          capturedAt,
          receivedAt: new Date().toISOString(),
          filename: `cleaning-${capturedAt.replace(/[:.]/g, '-')}.jpg`,
          mime: 'image/jpeg',
          size: Math.round((data.length - data.indexOf(',') - 1) * 0.75),
        },
      });
    } catch {
      this.error.set('Could not capture the image. Please restart the camera and try again.');
    }
  }
}

@Component({
  selector: 'app-upload-control',
  standalone: true,
  imports: [IconComponent, DialogComponent, LiveCameraComponent],
  template: `
    @if (cameraMode()) {
      <div>
        <button type="button" [attr.aria-label]="'Take photo: ' + label()" [class]="btnCls + ' w-full text-[#6B1D2F]'" (click)="cameraOpen.set(true)">
          <app-icon name="camera" />{{ fileName() ? 'Retake Photo' : 'Take Photo' }}
        </button>
        @if (cameraOpen()) {
          <app-dialog title="Take Photo" [wide]="true" (close)="cameraOpen.set(false)">
            <app-live-camera (captured)="onCameraCapture($event)" />
          </app-dialog>
        }
      </div>
    } @else {
      <div>
        <label class="relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#d8c3cd] bg-[#fcf9fb] p-4 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-[#6B1D2F]">
          <app-icon name="upload" className="text-[#6B1D2F]" />
          <span>{{ busy() ? 'Reading photo…' : fileName() || label() }}{{ required() && !fileName() ? ' *' : '' }}</span>
          <span class="text-xs text-slate-600">Choose a file · Maximum 3 MB</span>
          <input
            [disabled]="busy()"
            [required]="required() && !fileName()"
            [attr.aria-label]="label()"
            type="file"
            accept="image/*"
            class="absolute inset-0 w-full cursor-pointer opacity-0"
            (change)="onFileSelected($event)"
          />
        </label>
        @if (error()) {
          <p role="alert" class="mt-2 text-sm text-red-800">{{ error() }}</p>
        }
      </div>
    }
  `,
})
export class UploadControlComponent {
  readonly label = input.required<string>();
  readonly required = input<boolean>(false);
  readonly cameraMode = input<boolean>(true);
  readonly fileUploaded = output<{ data: string; record: PhotoRecord }>();

  readonly fileName = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly cameraOpen = signal(false);
  readonly btnCls = BTN_CLS;

  onCameraCapture(ev: { data: string; record: PhotoRecord }): void {
    this.fileUploaded.emit(ev);
    this.fileName.set(ev.record.filename || 'Captured photo');
    this.cameraOpen.set(false);
  }

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    this.error.set('');
    if (!file.type.startsWith('image/')) {
      this.error.set('Choose a supported photo, not a document.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      this.error.set('Please choose a photo smaller than 3 MB.');
      return;
    }
    this.busy.set(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        this.fileUploaded.emit({
          data: String(reader.result),
          record: {
            source: 'file',
            receivedAt: new Date().toISOString(),
            filename: file.name,
            mime: file.type,
            size: file.size,
          },
        });
        this.fileName.set(file.name);
        this.busy.set(false);
      };
      img.onerror = () => {
        this.error.set('This image format cannot be displayed. Please use JPG or PNG.');
        this.busy.set(false);
      };
      img.src = String(reader.result);
    };
    reader.onerror = () => {
      this.error.set('Unable to read this photo. Please try again.');
      this.busy.set(false);
    };
    reader.readAsDataURL(file);
  }
}
