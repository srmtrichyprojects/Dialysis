import { Component, computed, inject, input } from '@angular/core';
import { BTN_CLS, NAVIGATION, PRIMARY_CLS, ROLE_NOTICES, formatDateTimeDDMMYYYY, roleLabel } from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { DialogComponent } from './dialog.component';
import { IconComponent } from './icon.component';

function resolveRoleNotices(state: DialysisStateService, extra: string[]): string[] {
  const r = state.role();
  if (!r) return [];
  if (state.tamil() && r === 'Patient') {
    return [
      'நினைவூட்டல்: நிலுவையில் உள்ள ஹெபடைடிஸ் C RNA அறிக்கையைப் பதிவேற்றவும்',
      'நாளை காலை 07:00 மணிக்கு டயாலிசிஸ் அமர்வு உறுதிசெய்யப்பட்டது',
    ];
  }
  const roleExtra: string[] = [];
  if (r === 'Admin' || r === 'Technician') {
    roleExtra.push(...state.maintenanceNotices());
  }
  if (r === 'Quality' || r === 'Technician' || r === 'Admin') {
    roleExtra.push(...state.weeklyCleaningNotices());
  }
  return [...roleExtra, ...state.editRequestNotices(), ...extra, ...ROLE_NOTICES[r]];
}

function countUnreadNotifications(state: DialysisStateService, notices: string[]): number {
  const r = state.role();
  const noticeUnread = notices.filter(text => !state.isRoleNoticeRead(r, text)).length;
  const queryUnread = state.queryNotices().filter(q => q.unread).length;
  return noticeUnread + queryUnread;
}

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [IconComponent],
  template: `
    <button
      type="button"
      [attr.aria-label]="state.tamil() ? 'அறிவிப்புகள்' : 'Notifications, ' + unreadCount() + ' unread'"
      [attr.aria-expanded]="state.notificationsOpen()"
      (click)="state.notificationsOpen.set(true)"
      [class]="btnCls + ' relative px-3'"
    >
      <app-icon name="bell" />
      @if (unreadCount() > 0) {
        <span class="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-700 px-1 text-xs font-semibold text-white">
          {{ unreadCount() }}
        </span>
      }
    </button>
  `,
})
export class NotificationBellComponent {
  readonly extra = input<string[]>([]);
  readonly state = inject(DialysisStateService);
  readonly btnCls = BTN_CLS;

  readonly notices = computed(() => resolveRoleNotices(this.state, this.extra()));
  readonly unreadCount = computed(() => countUnreadNotifications(this.state, this.notices()));
}

@Component({
  selector: 'app-notification-panel',
  standalone: true,
  imports: [IconComponent, DialogComponent],
  template: `
    @if (state.notificationsOpen()) {
      <app-dialog
        [title]="state.tamil() ? 'அறிவிப்புகள்' : roleLabelFn(state.role()) + ' notifications'"
        [slideOver]="true"
        (close)="state.notificationsOpen.set(false)"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm text-slate-600">
            {{ unreadSummary() }}
          </span>
          <button type="button" [class]="btnCls" [disabled]="!unreadCount()" (click)="markAllRead()">
            Mark all as read
          </button>
        </div>

        @if (hasQueriesPage()) {
          <button type="button" [class]="primaryCls + ' mb-4 w-full'" (click)="openAllQueries()">
            <app-icon name="log" />Open Queries
          </button>
        }

        <div class="space-y-3">
          @if (!state.queryNotices().length && !notices().length) {
            <p class="py-12 text-center text-sm text-slate-500">No notifications yet</p>
          }

          @for (notice of state.queryNotices(); track notice.id) {
            <button
              type="button"
              (click)="openQuery(notice.id)"
              [class]="
                'w-full rounded-xl border p-4 text-left focus-visible:ring-2 focus-visible:ring-[#6B1D2F] cursor-pointer ' +
                (notice.unread ? 'border-[#e6cdd5] bg-[#fbf5f7]' : 'border-slate-200 bg-white')
              "
            >
              <span class="flex items-center gap-2 text-sm font-semibold text-[#6B1D2F]">
                <app-icon name="log" className="h-4 w-4" />
                {{ notice.unread ? 'New query update' : 'Query update' }}
              </span>
              <span class="mt-2 block text-sm font-medium">{{ notice.text }}</span>
              <time class="mt-2 block text-xs text-slate-600">{{ formatTime(notice.time) }}</time>
            </button>
          }

          @for (notice of notices(); track notice + '-' + $index) {
            @let isRead = isNoticeRead(notice);
            <article
              (click)="markNoticeRead(notice)"
              [class]="
                'flex gap-3 rounded-xl border p-4 ' +
                (isRead ? 'border-slate-200 bg-white' : 'border-rose-100 bg-[#fbf5f7] cursor-pointer')
              "
            >
              <span class="h-fit rounded-lg bg-white p-2 text-[#6B1D2F]">
                <app-icon [name]="$index ? 'calendar' : 'bell'" />
              </span>
              <div>
                <p class="text-sm font-medium leading-6">{{ notice }}</p>
                <p class="mt-1 text-xs text-slate-600">
                  {{ state.tamil() ? 'இன்று' : 'Today' }} · {{ $index ? '09:30 AM' : 'Just now' }}
                </p>
              </div>
            </article>
          }
        </div>
      </app-dialog>
    }
  `,
})
export class NotificationPanelComponent {
  readonly extra = input<string[]>([]);
  readonly state = inject(DialysisStateService);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly roleLabelFn = roleLabel;

  readonly notices = computed(() => resolveRoleNotices(this.state, this.extra()));
  readonly unreadCount = computed(() => countUnreadNotifications(this.state, this.notices()));

  readonly unreadSummary = computed(() => {
    const count = this.unreadCount();
    if (!count) return 'No unread updates';
    return count === 1 ? '1 unread update' : `${count} unread updates`;
  });

  readonly hasQueriesPage = computed(() => {
    const r = this.state.role();
    return !!r && NAVIGATION[r].some(([label]) => label === 'Queries');
  });

  isNoticeRead(notice: string): boolean {
    return this.state.isRoleNoticeRead(this.state.role(), notice);
  }

  markNoticeRead(notice: string): void {
    this.state.markRoleNoticeRead(this.state.role(), notice);
  }

  markAllRead(): void {
    this.state.markAllRoleNoticesRead(this.state.role(), this.notices());
  }

  openAllQueries(): void {
    this.state.notificationsOpen.set(false);
    this.state.openQueries();
  }

  openQuery(id: string): void {
    this.state.notificationsOpen.set(false);
    this.state.openQueries(id);
  }

  formatTime(iso: string): string {
    return formatDateTimeDDMMYYYY(iso);
  }
}
