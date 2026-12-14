import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  CleaningQueryAction,
  CleaningQueryPhoto,
  INPUT_CLS,
  PANEL_CLS,
  PRIMARY_CLS,
  QueryMessage,
  ROLES,
  Role,
  StaffQuery,
  TONES,
  formatDateTimeDDMMYYYY,
  roleLabel,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { DialogComponent } from '../shared/dialog.component';
import { EmptyStateArtComponent } from '../shared/empty-state-art.component';
import { IconComponent } from '../shared/icon.component';

function cleaningQueryImage(file: File): Promise<CleaningQueryPhoto> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      reject(new Error('Choose JPG, PNG, or WebP photographs up to 5 MB each.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read photograph.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('This photograph cannot be displayed.'));
      image.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Photo processing is unavailable.'));
          return;
        }
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve({ id: crypto.randomUUID(), name: file.name, data: canvas.toDataURL('image/jpeg', 0.84) });
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

@Component({
  selector: 'app-cleaning-query-conversation',
  standalone: true,
  imports: [FormsModule, IconComponent, DialogComponent],
  template: `
    <section class="space-y-4 rounded-xl border border-[#e6cdd5] bg-white p-4 md:p-5">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 class="font-semibold">Cleaning Complaint · HD-{{ pad2(query().cleaning!.machineId) }}</h3>
          <p class="mt-1 text-sm text-slate-600">Bay {{ query().cleaning!.bay }} · Cleaned by {{ query().recipientName }}</p>
        </div>
        <span
          [class]="
            'rounded-full border px-3 py-1 text-xs font-semibold ' +
            (query().cleaning!.status === 'Awaiting correction'
              ? tones.HOLD
              : query().cleaning!.status === 'Resubmitted'
                ? tones['PENDING VERIFICATION']
                : tones.READY)
          "
        >
          {{ query().cleaning!.status }}
        </span>
      </header>

      <ol aria-label="Cleaning complaint messages and resubmissions" class="max-h-[55vh] space-y-3 overflow-y-auto">
        @for (message of query().messages; track message.id) {
          <li
            [class]="
              'rounded-lg border p-4 ' +
              (message.authorId === actorId() ? 'border-[#e6cdd5] bg-[#fbf5f7]' : 'border-slate-200 bg-slate-50')
            "
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-semibold">{{ message.authorName }} · {{ roleLabelFn(message.authorRole) }}</p>
              <time class="text-xs text-slate-600">{{ formatDate(message.createdAt) }}</time>
            </div>
            @if (message.cleaningAction) {
              <p class="mt-2 text-xs font-semibold text-[#6B1D2F]">{{ message.cleaningAction }}</p>
            }
            <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{{ message.body }}</p>
            @if (message.photos?.length) {
              <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                @for (photo of message.photos; track photo.id) {
                  <button
                    type="button"
                    [attr.aria-label]="'View ' + photo.name"
                    (click)="preview.set(photo)"
                    class="min-w-0 rounded-lg border border-slate-200 p-1 focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer"
                  >
                    <img [src]="photo.data" [alt]="photo.name" class="h-36 w-full rounded-lg bg-slate-100 object-contain" />
                    <span class="block truncate px-2 py-2 text-xs text-slate-600">{{ photo.name }}</span>
                  </button>
                }
              </div>
            }
          </li>
        }
      </ol>

      @if (active()) {
        <p class="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">
          Machine remains locked. Only the Doctor’s existing cleaning verification can authorize unlock.
        </p>
      }

      @if (isTechnician() && query().cleaning!.status === 'Resubmitted') {
        <button type="button" [class]="btnCls" (click)="setMode('Resubmission revoked')">Revoke Resubmission</button>
      }

      @if (isDoctor() && active()) {
        <div class="flex flex-wrap gap-2">
          <button type="button" [class]="btnCls" (click)="setMode('Comment')">Reply</button>
          @if (query().cleaning!.status === 'Resubmitted') {
            <button type="button" [class]="btnCls" (click)="setMode('Returned for correction')">Return for Correction</button>
          }
          <button type="button" [class]="btnCls" (click)="setMode('Complaint revoked')">Revoke Complaint</button>
        </div>
      }

      @if (active() && action() && (isTechnician() || isDoctor())) {
        <form class="space-y-3 border-t border-slate-200 pt-4" (submit)="submit($event)">
          <h4 class="font-semibold">
            {{
              action() === 'Resubmitted'
                ? 'Resubmit Cleaning Evidence'
                : action() === 'Comment'
                  ? 'Reply to Technician'
                  : action()
            }}
          </h4>
          <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
            Comment *
            <textarea
              required
              name="cleaningComment"
              maxlength="3000"
              [class]="inputCls + ' min-h-24 py-3'"
              [ngModel]="comment()"
              (ngModelChange)="comment.set($event)"
            ></textarea>
          </label>

          @if (action() === 'Resubmitted') {
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Clear Photos *
              <input
                aria-label="Upload clear corrective cleaning photos"
                [disabled]="busy() || photos().length >= 3"
                multiple
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                [class]="inputCls + ' py-2 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1'"
                (change)="attachPhotos($event)"
              />
            </label>
            <p class="text-xs text-slate-600">Up to three JPG, PNG, or WebP photos, 5 MB each.</p>
            @for (photo of photos(); track photo.id) {
              <div class="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3">
                <span class="truncate text-sm">{{ photo.name }}</span>
                <button
                  type="button"
                  [disabled]="busy()"
                  [attr.aria-label]="'Remove ' + photo.name"
                  [class]="btnCls + ' my-1 px-3'"
                  (click)="removePhoto(photo.id)"
                >
                  <app-icon name="close" className="h-4 w-4" />
                </button>
              </div>
            }
          }

          @if (busy()) {
            <p role="status" class="text-sm text-slate-600">Preparing photographs…</p>
          }
          @if (error()) {
            <p role="alert" class="text-sm text-red-800">{{ error() }}</p>
          }

          <div class="flex flex-wrap gap-2">
            @if (action() !== 'Resubmitted') {
              <button type="button" [class]="btnCls" (click)="reset()">Cancel</button>
            }
            <button
              type="submit"
              [disabled]="busy() || !comment().trim() || (action() === 'Resubmitted' && !photos().length)"
              [class]="primaryCls"
            >
              {{ action() === 'Resubmitted' ? 'Resubmit with Photos' : action() === 'Comment' ? 'Send' : 'Confirm with Comment' }}
            </button>
            @if (isTechnician() && action() === 'Resubmitted') {
              <button
                type="button"
                [disabled]="busy()"
                [class]="btnCls"
                (click)="mode.set('Revoked by technician'); error.set('')"
              >
                Revoke
              </button>
            }
          </div>
        </form>
      }

      @if (preview(); as pr) {
        <app-dialog title="Cleaning Photograph" [wide]="true" (close)="preview.set(null)">
          <img [src]="pr.data" [alt]="pr.name" class="max-h-[70vh] w-full rounded-lg bg-slate-100 object-contain" />
          <p class="mt-3 text-sm text-slate-600">{{ pr.name }}</p>
        </app-dialog>
      }
    </section>
  `,
})
export class CleaningQueryConversationComponent {
  readonly query = input.required<StaffQuery>();
  readonly actorId = input.required<string>();
  readonly state = inject(DialysisStateService);

  readonly comment = signal('');
  readonly photos = signal<CleaningQueryPhoto[]>([]);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly mode = signal<CleaningQueryAction | ''>('');
  readonly preview = signal<CleaningQueryPhoto | null>(null);

  readonly tones = TONES;
  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly roleLabelFn = roleLabel;

  isTechnician = () => this.actorId() === this.query().recipientId;
  isDoctor = () => this.actorId() === this.query().senderId;
  active = () => ['Awaiting correction', 'Resubmitted'].includes(this.query().cleaning!.status);
  action = (): CleaningQueryAction | '' =>
    this.mode() || (this.isTechnician() && this.query().cleaning!.status === 'Awaiting correction' ? 'Resubmitted' : '');

  pad2 = (v: number) => String(v).padStart(2, '0');
  formatDate = (iso: string) => formatDateTimeDDMMYYYY(iso);

  setMode(next: CleaningQueryAction): void {
    this.reset();
    this.mode.set(next);
  }

  reset(): void {
    this.mode.set('');
    this.comment.set('');
    this.photos.set([]);
    this.error.set('');
  }

  removePhoto(id: string): void {
    this.photos.update(curr => curr.filter(p => p.id !== id));
  }

  async attachPhotos(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files;
    if (!files?.length) return;
    const selected = Array.from(files);
    inputEl.value = '';
    if (selected.length + this.photos().length > 3) {
      this.error.set('Attach up to three clear photographs.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const additions = await Promise.all(selected.map(cleaningQueryImage));
      this.photos.update(curr => [...curr, ...additions]);
    } catch (cause) {
      this.error.set(cause instanceof Error ? cause.message : 'Unable to attach photographs.');
    } finally {
      this.busy.set(false);
    }
  }

  submit(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const act = this.action();
    if (!act || this.busy() || !this.comment().trim() || (act === 'Resubmitted' && !this.photos().length)) return;
    if (this.state.cleaningQueryAction(this.query().id, this.actorId(), act, this.comment().trim(), this.photos())) {
      this.reset();
    }
  }
}

@Component({
  selector: 'app-queries-portal',
  standalone: true,
  imports: [FormsModule, IconComponent, DialogComponent, EmptyStateArtComponent, CleaningQueryConversationComponent],
  template: `
    <div class="space-y-5">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        @for (stat of queryStats(); track stat.label) {
          <button
            type="button"
            [attr.aria-pressed]="filter() === stat.label"
            (click)="filter.set(stat.label)"
            [class]="
              panelCls +
              ' group relative min-h-36 overflow-hidden p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] motion-reduce:transform-none cursor-pointer ' +
              (filter() === stat.label ? 'border-[#b87f92] bg-linear-to-br! from-white! to-[#faf0f4]! ring-1 ring-[#dac0ca]' : 'hover:border-[#d9bdc8]')
            "
          >
            <span class="flex items-start justify-between gap-3">
              <span class="text-sm font-semibold text-slate-600">{{ stat.label }}</span>
              <span class="flex h-11 w-11 items-center justify-center rounded-xl border border-[#eedce4] bg-linear-to-br from-[#fcf5f8] to-[#f0dce5] text-[#6B1D2F]">
                <app-icon [name]="stat.icon" className="h-5 w-5" />
              </span>
            </span>
            <span class="mt-2 flex items-end justify-between gap-3">
              <strong class="text-4xl font-semibold tracking-tight text-slate-800">{{ stat.count }}</strong>
              <span class="mb-1 text-xs font-medium text-slate-600">{{ stat.sub }}</span>
            </span>
          </button>
        }
      </div>

      <div class="flex justify-end">
        @if (state.role() !== 'Patient') {
          <button type="button" [disabled]="!actor()" [class]="primaryCls + ' px-5'" (click)="openCompose()">
            <app-icon name="plus" className="h-4 w-4" />New Query
          </button>
        }
      </div>

      <div class="grid items-stretch gap-5 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.5fr)]">
        <section [class]="panelCls + ' overflow-hidden'" aria-label="Query conversations">
          <div class="space-y-4 border-b border-[#eee7ec] p-5">
            <div class="flex items-center justify-between gap-3">
              <h2 class="flex items-center gap-2 text-base font-semibold">
                <app-icon name="inbox" className="h-5 w-5 text-[#7b3a50]" />Query Inbox
              </h2>
              <span class="rounded-full border border-[#ecdee5] bg-[#faf5f8] px-2.5 py-1 text-xs font-semibold text-[#6b1d2f]">
                {{ visible().length }}
              </span>
            </div>
            <div class="relative">
              <app-icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" />
              <input
                aria-label="Search queries"
                placeholder="Search subject or recipient..."
                [ngModel]="search()"
                (ngModelChange)="search.set($event)"
                [class]="inputCls + ' pl-10'"
              />
            </div>
          </div>

          <div class="max-h-[65vh] overflow-y-auto">
            @for (query of visible(); track query.id) {
              <button
                type="button"
                [attr.aria-pressed]="selected()?.id === query.id"
                (click)="focusThread(query.id)"
                [class]="
                  'block min-h-28 w-full border-b border-slate-100 p-4 text-left last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6B1D2F] cursor-pointer ' +
                  (selected()?.id === query.id ? 'bg-[#fbf5f7]' : 'hover:bg-slate-50')
                "
              >
                <span class="flex items-start justify-between gap-2">
                  <span class="break-words text-sm font-semibold">{{ query.subject }}</span>
                  @if (unreadOf(query) > 0) {
                    <span class="rounded-full bg-[#6B1D2F] px-2 py-0.5 text-xs font-semibold text-white">{{ unreadOf(query) }}</span>
                  }
                </span>
                <span class="mt-1 block text-sm text-slate-600">
                  {{ query.senderId !== actorId() ? 'From ' + query.senderName : 'To ' + query.recipientName }}
                </span>
                <span
                  [class]="
                    'mt-2 inline-block rounded-full px-2 py-1 text-xs font-medium ' +
                    (isAwaiting(query) ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800')
                  "
                >
                  {{ statusBadge(query) }}
                </span>
                <time class="mt-2 block text-xs text-slate-600">{{ formatDate(lastMessage(query).createdAt) }}</time>
              </button>
            }
            @if (!visible().length) {
              <div class="flex min-h-80 flex-col justify-center px-6 py-8 text-center">
                <app-empty-state-art />
                <p class="mt-4 text-base font-semibold text-slate-800">No queries to display</p>
                <p class="mx-auto mt-2 max-w-56 text-sm leading-6 text-slate-600">Send a query or check another filter.</p>
              </div>
            }
          </div>
        </section>

        <section [class]="panelCls + ' overflow-hidden'" aria-label="Selected query and responses">
          @if (selected(); as sel) {
            @if (sel.cleaning) {
              <app-cleaning-query-conversation [query]="sel" [actorId]="actorId()" />
            } @else {
              <header class="border-b border-slate-200 bg-slate-50 p-4 md:p-5">
                <h2 class="break-words text-lg font-semibold">{{ sel.subject }}</h2>
                <p class="mt-2 text-sm text-slate-600">
                  {{ sel.senderName }} ({{ roleLabelFn(sel.senderRole) }}) → {{ sel.recipientName }} ({{ roleLabelFn(sel.recipientRole) }})
                </p>
              </header>
              <ol aria-label="Query message thread" class="max-h-[52vh] space-y-4 overflow-y-auto p-4 md:p-5">
                @for (message of sel.messages; track message.id) {
                  <li
                    [class]="
                      'rounded-xl border p-4 ' +
                      (message.authorId === actorId() ? 'border-[#e6cdd5] bg-[#fbf5f7]' : 'border-slate-200 bg-white')
                    "
                  >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="text-sm font-semibold">
                        {{ message.authorName }} <span class="font-normal text-slate-600">· {{ roleLabelFn(message.authorRole) }}</span>
                      </p>
                      <time class="text-xs text-slate-600">{{ formatDate(message.createdAt) }}</time>
                    </div>
                    <p class="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{{ message.body }}</p>
                  </li>
                }
              </ol>
              <form class="space-y-3 border-t border-slate-200 p-4 md:p-5" (submit)="sendReply($event)">
                <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                  Your response
                  <textarea
                    required
                    name="reply"
                    aria-label="Reply to query"
                    [ngModel]="reply()"
                    (ngModelChange)="reply.set($event)"
                    maxlength="2000"
                    [class]="inputCls + ' min-h-24 py-3'"
                    placeholder="Write your response..."
                  ></textarea>
                </label>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs text-slate-600">{{ reply().length }}/2000 characters</span>
                  <button type="submit" [disabled]="!actor() || !reply().trim()" [class]="primaryCls">
                    <app-icon name="arrow" className="h-4 w-4" />Send Response
                  </button>
                </div>
              </form>
            }
          } @else {
            <header class="flex min-h-20 items-center gap-3 border-b border-[#eee7ec] px-5">
              <span class="rounded-xl bg-[#f7edf2] p-2 text-[#743148]">
                <app-icon name="messages" className="h-5 w-5" />
              </span>
              <h2 class="font-semibold">Queries &amp; Responses</h2>
            </header>
            <div class="flex min-h-[360px] flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,#fcf8fa_0%,white_70%)] p-8 text-center">
              <app-empty-state-art [conversation]="true" />
              <h3 class="mt-5 text-lg font-semibold">A space for better communication</h3>
              <p class="mt-2 max-w-xs text-sm leading-6 text-slate-600">Select a conversation to view its messages and send a response.</p>
              <span class="mt-6 inline-flex items-center gap-2 rounded-full border border-[#eee4ea] bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
                <app-icon name="shield" className="h-3.5 w-3.5 text-[#874458]" />Care team communications
              </span>
            </div>
          }
        </section>
      </div>

      @if (composing()) {
        <app-dialog title="Send a Query" (close)="composing.set(false)">
          <form class="space-y-4" (submit)="sendNewQuery($event)">
            <div class="grid gap-3 md:grid-cols-2">
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Send to role
                <select
                  aria-label="Query recipient role"
                  name="recipientRole"
                  [ngModel]="recipientRole()"
                  (ngModelChange)="recipientRole.set($event); recipientId.set('')"
                  [class]="inputCls"
                >
                  @for (item of availableRecipientRoles(); track item) {
                    <option [value]="item">{{ roleLabelFn(item) }}</option>
                  }
                </select>
              </label>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                {{ recipientRole() === 'Doctor' ? 'Doctor' : 'Recipient' }}
                <select
                  required
                  name="recipientId"
                  aria-label="Query recipient person"
                  [class]="inputCls"
                  [ngModel]="recipientId()"
                  (ngModelChange)="recipientId.set($event)"
                >
                  <option value="">Select {{ recipientRole() === 'OPD' ? 'OPD' : recipientRole().toLowerCase() }}</option>
                  @for (person of contacts(); track person.id) {
                    <option [value]="person.id">{{ person.name }}</option>
                  }
                </select>
              </label>
            </div>
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Subject
              <input
                required
                name="subject"
                aria-label="Query subject"
                maxlength="120"
                [class]="inputCls"
                [ngModel]="subject()"
                (ngModelChange)="subject.set($event)"
                placeholder="Briefly describe your query"
              />
            </label>
            <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
              Query
              <textarea
                required
                name="body"
                aria-label="Query message"
                maxlength="2000"
                [class]="inputCls + ' min-h-32 py-3'"
                [ngModel]="body()"
                (ngModelChange)="body.set($event)"
                placeholder="Enter your query..."
              ></textarea>
            </label>
            @if (error()) {
              <p role="alert" class="text-sm text-red-800">{{ error() }}</p>
            }
            <div class="flex flex-wrap justify-end gap-2">
              <button type="button" [class]="btnCls" (click)="composing.set(false)">Cancel</button>
              <button type="submit" [disabled]="!recipientId() || !subject().trim() || !body().trim()" [class]="primaryCls">
                <app-icon name="arrow" className="h-4 w-4" />Send To
              </button>
            </div>
          </form>
        </app-dialog>
      }
    </div>
  `,
})
export class QueriesPortalComponent {
  readonly state = inject(DialysisStateService);

  readonly composing = signal(false);
  readonly recipientRole = signal<Role>(this.state.role() === 'Doctor' ? 'Admin' : 'Doctor');
  readonly recipientId = signal('');
  readonly subject = signal('');
  readonly body = signal('');
  readonly reply = signal('');
  readonly filter = signal('All queries');
  readonly search = signal('');
  readonly error = signal('');

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly roleLabelFn = roleLabel;

  readonly actorId = computed(() => {
    const r = this.state.role();
    if (!r) return '';
    return this.state.queryIdentity()[r] || this.state.queryPeople().find(p => p.role === r)?.id || '';
  });

  readonly actor = computed(() =>
    this.state.queryPeople().find(p => p.id === this.actorId() && p.role === this.state.role())
  );

  readonly availableRecipientRoles = computed(() =>
    ROLES.filter(r => r !== 'Patient' && this.state.queryPeople().some(p => p.role === r && p.id !== this.actorId()))
  );

  readonly contacts = computed(() =>
    this.state.queryPeople().filter(p => p.role === this.recipientRole() && p.id !== this.actorId())
  );

  readonly inbox = computed(() => {
    const id = this.actorId();
    return this.state
      .queries()
      .filter(q => q.senderId === id || q.recipientId === id)
      .sort((a, b) => b.messages[b.messages.length - 1].createdAt.localeCompare(a.messages[a.messages.length - 1].createdAt));
  });

  readonly selected = computed(() => this.inbox().find(q => q.id === this.state.queryFocus()));

  readonly unreadCount = computed(() => this.inbox().filter(q => this.unreadOf(q) > 0).length);

  readonly visible = computed(() => {
    const term = this.search().toLowerCase();
    const f = this.filter();
    return this.inbox().filter(
      q =>
        `${q.subject} ${q.senderName} ${q.recipientName}`.toLowerCase().includes(term) &&
        (f === 'All queries' || this.unreadOf(q) > 0 || this.isAwaiting(q))
    );
  });

  readonly queryStats = computed<{ label: string; count: string | number; icon: string; sub: string }[]>(() => {
    const unread = this.unreadCount();
    const awaiting = this.inbox().filter(q => this.isAwaiting(q)).length;
    return [
      { label: 'All queries', count: this.inbox().length, icon: 'log', sub: 'All conversations' },
      { label: 'Unread / Awaiting response', count: `${unread}/${awaiting}`, icon: 'bell', sub: 'To be reviewed / Waiting reply' },
    ];
  });

  unreadOf(q: StaffQuery): number {
    const person = this.actorId();
    return q.messages.filter((m, idx) => m.authorId !== person && idx >= (q.readBy[person] || 0)).length;
  }

  isAwaiting(q: StaffQuery): boolean {
    const id = this.actorId();
    return q.senderId === id && q.messages[q.messages.length - 1].authorId === id;
  }

  lastMessage(q: StaffQuery): QueryMessage {
    return q.messages[q.messages.length - 1];
  }

  statusBadge(q: StaffQuery): string {
    if (this.isAwaiting(q)) return 'Awaiting response';
    const last = this.lastMessage(q);
    if (last.authorId === this.actorId()) return 'Response sent';
    return q.senderId !== this.actorId() && q.messages.length === 1 ? 'New query' : 'Response received';
  }

  formatDate = (iso: string) => formatDateTimeDDMMYYYY(iso);

  openCompose(): void {
    this.error.set('');
    this.recipientRole.set(this.state.role() === 'Doctor' ? 'Admin' : 'Doctor');
    this.recipientId.set('');
    this.composing.set(true);
  }

  focusThread(id: string): void {
    const q = this.state.queries().find(item => item.id === id);
    if (q?.cleaning && this.state.role() === 'Doctor') {
      this.state.openQueries(id);
    } else {
      this.state.queryFocus.set(id);
      this.state.markQueryRead(id, this.actorId());
    }
    this.reply.set('');
  }

  sendNewQuery(event: Event): void {
    event.preventDefault();
    const act = this.actor();
    const recipient = this.contacts().find(p => p.id === this.recipientId());
    if (!act || !recipient || !this.subject().trim() || !this.body().trim()) {
      this.error.set('Choose a recipient and enter a subject and query.');
      return;
    }
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const message: QueryMessage = {
      id: crypto.randomUUID(),
      authorId: act.id,
      authorName: act.name,
      authorRole: act.role,
      body: this.body().trim(),
      createdAt: now,
    };
    const newQuery: StaffQuery = {
      id,
      subject: this.subject().trim(),
      senderId: act.id,
      senderName: act.name,
      senderRole: act.role,
      recipientId: recipient.id,
      recipientName: recipient.name,
      recipientRole: recipient.role,
      messages: [message],
      readBy: { [act.id]: 1, [recipient.id]: 0 },
    };
    this.state.queries.update(curr => [newQuery, ...curr]);
    try {
      localStorage.setItem('tsr-staff-queries-v1', JSON.stringify(this.state.queries()));
    } catch { /* ignore */ }
    this.state.addLog('Query sent', `${newQuery.subject} · ${newQuery.recipientName}`);
    this.state.showToast(`Query sent to ${newQuery.recipientName}. Saved in this browser.`);
    this.composing.set(false);
    this.subject.set('');
    this.body.set('');
    this.recipientId.set('');
    this.error.set('');
    this.filter.set('All queries');
    this.search.set('');
    this.state.queryFocus.set(id);
  }

  sendReply(event: Event): void {
    event.preventDefault();
    const act = this.actor();
    const sel = this.selected();
    if (!act || !sel || !this.reply().trim()) return;
    const msg: QueryMessage = {
      id: crypto.randomUUID(),
      authorId: act.id,
      authorName: act.name,
      authorRole: act.role,
      body: this.reply().trim(),
      createdAt: new Date().toISOString(),
    };
    this.state.queries.update(curr =>
      curr.map(q =>
        q.id === sel.id && !q.cleaning && [q.senderId, q.recipientId].includes(msg.authorId)
          ? { ...q, messages: [...q.messages, msg], readBy: { ...q.readBy, [msg.authorId]: q.messages.length + 1 } }
          : q
      )
    );
    try {
      localStorage.setItem('tsr-staff-queries-v1', JSON.stringify(this.state.queries()));
    } catch { /* ignore */ }
    this.state.addLog('Query response sent', sel.id);
    this.state.showToast('Response sent.');
    this.reply.set('');
  }
}
