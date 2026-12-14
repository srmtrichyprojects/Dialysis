import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BTN_CLS,
  Booking,
  ClinicalRecord,
  Evidence,
  GREEN_CLS,
  INPUT_CLS,
  NAVIGATION,
  PANEL_CLS,
  PRIMARY_CLS,
  Status,
  VERIFICATION_SEEDS,
  categoryForPool,
  formatDateDDMMYYYY,
  releaseAdminMachineLock,
  roleLabel,
} from './models/dialysis.models';
import { DialysisStateService } from './services/dialysis-state.service';
import { BrandLogoComponent } from './components/shared/brand-logo.component';
import { DecorativeWavesComponent } from './components/shared/decorative-waves.component';
import { DialogComponent } from './components/shared/dialog.component';
import { BadgeComponent } from './components/shared/badge.component';
import { IconComponent } from './components/shared/icon.component';
import { NotificationBellComponent, NotificationPanelComponent } from './components/shared/notification-bell.component';
import { PhotoProofComponent } from './components/shared/photo-proof.component';
import { ScheduleDashboardComponent } from './components/shared/schedule-dashboard.component';
import { LoginComponent } from './components/portals/login.component';
import { QueriesPortalComponent, CleaningQueryConversationComponent } from './components/portals/queries-portal.component';
import { ClinicalPatientDetailComponent } from './components/portals/clinical-patient-detail.component';
import {
  ClinicalIntakeComponent,
  ClinicalWorklistComponent,
  NurseAllPatientsComponent,
  NursePatientQueueComponent,
} from './components/portals/clinical-worklist.component';
import {
  CleaningVerificationViewComponent,
  DoctorPatientsComponent,
  PatientTimelineComponent,
} from './components/portals/doctor-features.component';
import {
  MachineAccessRequestsComponent,
  TechnicianCleaningComponent,
  TechnicianMyMachineComponent,
  TechnicianPatientQueueComponent,
} from './components/portals/technician-portal.component';
import {
  AddMachineComponent,
  AuditWorkHistoryComponent,
  ClinicalSettingsComponent,
  MachineFloorComponent,
  MachineHistoryComponent,
  MachineStaffDetailsComponent,
  OverviewChartsComponent,
  UsersPageComponent,
} from './components/portals/admin-portal.component';
import { PatientPagesComponent, PatientPassportComponent } from './components/portals/patient-portal.component';
import {
  QualityAnalyticsComponent,
  QualityPatientProfilesComponent,
} from './components/portals/quality-portal.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    FormsModule,
    BrandLogoComponent,
    DecorativeWavesComponent,
    DialogComponent,
    BadgeComponent,
    IconComponent,
    NotificationBellComponent,
    NotificationPanelComponent,
    PhotoProofComponent,
    ScheduleDashboardComponent,
    LoginComponent,
    QueriesPortalComponent,
    CleaningQueryConversationComponent,
    ClinicalPatientDetailComponent,
    ClinicalIntakeComponent,
    ClinicalWorklistComponent,
    NurseAllPatientsComponent,
    NursePatientQueueComponent,
    DoctorPatientsComponent,
    PatientTimelineComponent,
    CleaningVerificationViewComponent,
    MachineAccessRequestsComponent,
    TechnicianMyMachineComponent,
    TechnicianPatientQueueComponent,
    TechnicianCleaningComponent,
    OverviewChartsComponent,
    MachineFloorComponent,
    MachineHistoryComponent,
    MachineStaffDetailsComponent,
    AddMachineComponent,
    UsersPageComponent,
    AuditWorkHistoryComponent,
    ClinicalSettingsComponent,
    PatientPassportComponent,
    PatientPagesComponent,
    QualityAnalyticsComponent,
    QualityPatientProfilesComponent,
  ],
  template: `
    @if (!state.role()) {
      <app-login />
    } @else {
      <div class="relative isolate min-h-screen overflow-x-hidden bg-[#f8f7f9] bg-[radial-gradient(ellipse_at_top_right,#f5eaf0_0%,transparent_48%)] font-sans text-[#243040] antialiased">
        <app-decorative-waves />

        <!-- Desktop Sidebar -->
        <aside
          id="desktop-navigation"
          [class]="
            'fixed inset-y-0 z-30 isolate hidden flex-col overflow-hidden border-r border-[#7e3749] bg-[#6B1D2F] bg-linear-to-b from-[#74243a] via-[#631c30] to-[#471423] p-4 text-white shadow-[4px_0_24px_-10px_rgba(70,20,36,0.24)] transition-[width] duration-300 motion-reduce:transition-none lg:flex ' +
            (state.collapsed() ? 'w-[80px]' : 'w-[248px]')
          "
        >
          <app-decorative-waves [sidebar]="true" />
          <div
            [class]="
              'mb-7 flex min-h-[72px] items-center gap-3 border-b border-white/15 pb-4 ' +
              (state.collapsed() ? 'justify-center' : 'px-2')
            "
          >
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/70 bg-linear-to-br from-white to-[#f2e1e8] text-[#6B1D2F] shadow-[0_4px_12px_rgba(35,5,17,0.12)]">
              <app-brand-logo className="h-8 w-8" />
            </span>
            @if (!state.collapsed()) {
              <div>
                <p class="text-sm font-bold tracking-[0.06em]">TSRMMCHRC</p>
                <p class="mt-1 text-xs text-rose-100">
                  {{ state.pt('Dialysis Safety Chain', 'டயாலிசிஸ் பாதுகாப்புச் சங்கிலி') }}
                </p>
              </div>
            }
          </div>

          @if (!state.collapsed()) {
            <p class="mb-4 px-3 text-xs font-semibold tracking-[0.18em] text-rose-100">
              {{ state.role() === 'Patient' ? state.pt('PATIENT', 'நோயாளர்') : roleLabelFn(state.role()).toUpperCase() }}
            </p>
          }

          <div class="min-h-0 flex-1 overflow-y-auto">
            <nav [attr.aria-label]="roleLabelFn(state.role())" class="space-y-2">
              @for (item of navItems(); track item[0]) {
                @let showPendingBadge = state.role() === 'Patient' && item[0] === 'Pending Test' && state.pendingTestCount() > 0;
                @let displayLabel = state.patientNavLabel(item[0]);
                <button
                  type="button"
                  [attr.aria-label]="
                    showPendingBadge
                      ? displayLabel + ', ' + state.pendingTestCount() + ' ' + state.pt('reports required', 'அறிக்கைகள் தேவை')
                      : displayLabel
                  "
                  [attr.aria-current]="state.view() === item[0] ? 'page' : null"
                  [attr.title]="state.collapsed() ? displayLabel : null"
                  (click)="state.go(item[0])"
                  [class]="
                    'relative flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none cursor-pointer ' +
                    (state.view() === item[0]
                      ? 'bg-white font-semibold text-[#6B1D2F] shadow-[0_4px_14px_rgba(25,4,12,0.15)] ring-1 ring-white/70'
                      : 'text-rose-50 hover:bg-white/10 hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]') +
                    (state.collapsed() ? ' justify-center' : '')
                  "
                >
                  <app-icon [name]="item[1]" />
                  @if (!state.collapsed()) {
                    <span>{{ displayLabel }}</span>
                    @if (showPendingBadge) {
                      <span class="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1.5 py-0.5 text-xs font-bold text-[#6B1D2F]">
                        {{ state.pendingTestCount() }}
                      </span>
                    }
                  }
                  @if (state.collapsed() && showPendingBadge) {
                    <span class="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#6B1D2F] bg-white"></span>
                  }
                </button>
              }
            </nav>
          </div>

          <div class="mt-auto shrink-0 pt-5">
            <button
              type="button"
              [attr.aria-label]="state.pt('Log Out', 'வெளியேறு')"
              [attr.title]="state.collapsed() ? state.pt('Log Out', 'வெளியேறு') : null"
              (click)="state.logout()"
              [class]="
                'flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ' +
                (state.collapsed() ? 'justify-center' : 'justify-start')
              "
            >
              <app-icon name="logout" className="h-4 w-4" />
              @if (!state.collapsed()) {
                <span>{{ state.pt('Log Out', 'வெளியேறு') }}</span>
              }
            </button>
          </div>
        </aside>

        <!-- Main Column -->
        <div
          [class]="
            'relative min-w-0 transition-[margin] duration-300 motion-reduce:transition-none ' +
            (state.collapsed() ? 'lg:ml-[80px]' : 'lg:ml-[248px]')
          "
        >
          <header class="flex min-h-20 items-center justify-between gap-3 border-b border-[#ebe4e9] bg-white/95 px-4 shadow-[0_2px_8px_-6px_rgba(54,25,38,0.1)] backdrop-blur-xl md:px-7">
            <div class="flex min-w-0 items-center gap-3">
              <button
                type="button"
                [attr.aria-label]="state.pt('Open navigation', 'வழிசெலுத்தலைத் திற')"
                [class]="btnCls + ' px-3 lg:hidden'"
                (click)="state.drawer.set(true)"
              >
                <app-icon name="menu" />
              </button>
              <button
                type="button"
                [attr.aria-label]="state.collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                aria-controls="desktop-navigation"
                [attr.aria-expanded]="!state.collapsed()"
                [attr.title]="state.collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                (click)="state.collapsed.set(!state.collapsed())"
                class="hidden min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] lg:inline-flex cursor-pointer"
              >
                <app-icon name="menu" className="h-4 w-4" />
              </button>
              <app-brand-logo className="h-8 w-8 text-[#6B1D2F]" />
              <div>
                <div class="text-sm font-semibold">
                  {{ state.role() === 'Patient' ? state.pt('Patient portal', 'நோயாளர் தளம்') : roleLabelFn(state.role()) + ' portal' }}
                </div>
                <div class="mt-1 hidden text-xs text-slate-600 sm:block">
                  {{ state.pt('Renal care', 'சிறுநீரக பராமரிப்பு') }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 md:gap-3">
              <app-notification-bell [extra]="patientNotificationExtras()" />
              @if (state.role() === 'Patient') {
                <label class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700">
                  <span class="hidden sm:inline">English</span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Tamil language"
                    [ngModel]="state.patientLanguage() === 'ta'"
                    (ngModelChange)="state.patientLanguage.set($event ? 'ta' : 'en')"
                    class="peer sr-only"
                  />
                  <span class="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-[#6B1D2F] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4"></span>
                  <span>தமிழ்</span>
                </label>
              }
              <span class="hidden text-xs text-slate-600 xl:block">
                {{ state.pt('Dialysis Safety Chain', 'டயாலிசிஸ் பாதுகாப்புச் சங்கிலி') }}
              </span>
            </div>
          </header>

          <main class="relative mx-auto max-w-[1560px] p-4 md:p-6 lg:p-7 [&_h1]:tracking-tight [&_h2]:tracking-tight [&_h3]:tracking-[-0.015em]">
            @if (showPageHeader()) {
              <div [class]="'flex flex-wrap items-center justify-between gap-3 ' + (dashboardSessionDate() ? 'mb-3' : 'mb-6')">
                <h1 class="text-2xl font-semibold tracking-tight">{{ pageHeading() }}</h1>
                @if (state.role() === 'Admin' || dashboardSessionDate()) {
                  <div class="ml-auto flex flex-wrap items-center justify-end gap-3">
                    @if (state.role() === 'Admin') {
                      <button type="button" [class]="btnCls" (click)="state.exportLogs()">
                        <app-icon name="log" className="h-4 w-4" />
                        Export activity
                      </button>
                    }
                    @if (dashboardSessionDate(); as sessionDate) {
                      <span class="text-xs font-medium text-slate-600">{{ sessionDate }}</span>
                      <button type="button" [class]="btnCls" (click)="scheduleDashboard()?.backToCalendar()">
                        <app-icon name="calendar" className="h-4 w-4" />
                        Calendar
                      </button>
                    }
                  </div>
                }
              </div>
            }

            <!-- UNIFIED CALENDAR DASHBOARD (Admin, OPD/Nurse, Doctor, Technician) -->
            @if (state.role() !== 'Patient' && state.view() === 'Dashboard') {
              <app-schedule-dashboard [technicianScope]="state.role() === 'Technician'" />
            }

            <!-- ADMIN ANALYTICS (formerly Overview) -->
            @if (state.role() === 'Admin' && state.view() === 'Analytics') {
              <div class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                @for (kpi of overviewKpis(); track kpi[0]) {
                  <section [class]="panelCls + ' p-4'">
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="min-w-0 break-words text-sm text-slate-600">{{ kpi[0] }}</h2>
                      <span class="rounded-xl border border-[#f0e0e6] bg-linear-to-br from-[#faf2f5] to-[#f3e3e9] p-2.5 text-[#6B1D2F]">
                        <app-icon [name]="kpi[3]" />
                      </span>
                    </div>
                    <p class="my-3 text-4xl font-semibold tracking-tight">{{ kpi[1] }}</p>
                    <p class="text-xs leading-5 text-slate-600">{{ kpi[2] }}</p>
                  </section>
                }
              </div>

              <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h1 class="text-2xl font-semibold tracking-tight">Analytics</h1>
                <button type="button" [class]="btnCls" (click)="state.exportLogs()">
                  <app-icon name="log" className="h-4 w-4" />
                  Export activity
                </button>
              </div>

              <div class="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <app-icon name="shield" className="h-7 w-7 text-amber-900" />
                <div class="flex-1">
                  <h2 class="font-semibold text-amber-950">{{ state.holds().length }} machines require cleaning clearance</h2>
                  <p class="mt-1 text-sm text-amber-900">Review the cleaning evidence before releasing a machine for treatment.</p>
                </div>
                <button
                  type="button"
                  [class]="btnCls"
                  [disabled]="!state.holds().length"
                  (click)="state.go('Cleaning Verification')"
                >
                  Review Locked Machines
                  <app-icon name="arrow" className="h-4 w-4" />
                </button>
              </div>

              <app-overview-charts />
            }

            <!-- MACHINE FLOOR -->
            @if (state.view() === 'Machine Floor') {
              <app-machine-floor />
            }

            <!-- ADMIN USERS & AUDIT -->
            @if (state.role() === 'Admin' && state.view() === 'Users') {
              <app-users-page />
            }
            @if (state.role() === 'Admin' && state.view() === 'Audit Logs') {
              <app-audit-work-history />
            }

            <!-- OPD -->
            @if (state.role() === 'OPD' && state.view() === 'Patients queue') {
              <app-clinical-worklist worklistRole="OPD" (createBooking)="state.modal.set('Create New Booking')" />
            }
            @if (state.role() === 'Nurse' && state.view() === 'Patient queue') {
              <app-nurse-patient-queue />
            }
            @if ((state.role() === 'OPD' || state.role() === 'Nurse') && state.view() === 'All Patients') {
              <app-nurse-all-patients />
            }

            <!-- CLEANING VERIFICATION -->
            @if (state.view() === 'Cleaning Verification') {
              <app-cleaning-verification-view />
            }

            <!-- QUALITY PORTAL -->
            @if (state.role() === 'Quality' && state.view() === 'Analytics') {
              <app-quality-analytics />
            }
            @if (state.role() === 'Quality' && state.view() === 'Patient Profiles') {
              <app-quality-patient-profiles />
            }

            <!-- DOCTOR PORTAL -->
            @if (state.role() === 'Doctor' && state.view() === 'Patients queue') {
              <app-clinical-worklist worklistRole="Doctor" />
            }
            @if (state.view() === 'Pre-HD Lab Review') {
              <app-doctor-patients [labReview]="true" />
            }
            @if (state.role() === 'Doctor' && state.view() === 'Patient Profiles') {
              <app-clinical-worklist worklistRole="Doctor" [directory]="true" />
            }
            @if (state.role() === 'Admin' && state.view() === 'Patients') {
              <app-doctor-patients [compactHeader]="true" />
            }

            <!-- TECHNICIAN PORTAL -->
            @if (state.role() === 'Technician' && state.view() === 'Patient queue') {
              <app-technician-patient-queue />
            }
            @if (state.role() === 'Technician' && state.view() === 'Dialysis queue') {
              <app-technician-my-machine />
            }
            @if (state.view() === 'Cleaning Submission') {
              <app-technician-cleaning />
            }

            <!-- QUERIES -->
            @if (state.view() === 'Queries') {
              <app-queries-portal />
            }

            <!-- PATIENT PORTAL -->
            @if (state.view() === 'My Passport') {
              <app-patient-passport />
            }
            @if (state.role() === 'Patient' && ['Scheduled Dialysis', 'Pending Test', 'History'].includes(state.view())) {
              <app-patient-pages />
            }

            <!-- ADMIN ACCESS REQUESTS & SOP SETTINGS -->
            @if (state.role() === 'Admin' && ['Analytics', 'Machine Floor'].includes(state.view())) {
              <app-machine-access-requests [admin]="true" (decide)="onAdminLockDecision($event)" />
            }
            @if (state.role() === 'Admin' && state.view() === 'Settings') {
              <app-clinical-settings />
            }

            <!-- FOOTER -->
            @if (state.role() !== 'Patient' || state.view() === 'My Passport') {
              <footer class="mt-6 flex flex-wrap justify-between gap-3 text-xs text-slate-600">
                <span class="flex items-center gap-1.5">
                  <app-brand-logo className="h-5 w-5" />
                  {{ state.pt('Designed for safer dialysis. Connected by care.', 'பாதுகாப்பான டயாலிசிஸுக்காக வடிவமைப்பட்டது. பராமரிப்பால் இணைக்கப்பட்டது.') }}
                </span>
                <span>TSRMMCHRC · {{ state.pt('Renal Care Unit', 'சிறுநீரக பராமரிப்பு பிரிவு') }}</span>
              </footer>
            }
          </main>
        </div>

        <!-- NOTIFICATION PANEL DRAWER (rendered outside header backdrop-blur containing block) -->
        <app-notification-panel [extra]="patientNotificationExtras()" />

        <!-- MOBILE DRAWER -->
        @if (state.drawer()) {
          <app-dialog
            [title]="state.role() === 'Patient' ? state.pt('Patient', 'நோயாளர்') : roleLabelFn(state.role())"
            [drawer]="true"
            (close)="state.drawer.set(false)"
          >
            <div class="mb-5 flex justify-center border-b border-white/15 pb-5">
              <span
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#6B1D2F]"
                role="img"
                aria-label="TSRMMCHRC Dialysis Safety Chain"
              >
                <app-brand-logo className="h-9 w-9" />
              </span>
            </div>
            <div class="min-h-0 flex-1 overflow-y-auto">
              <nav [attr.aria-label]="roleLabelFn(state.role())" class="space-y-2">
                @for (item of navItems(); track item[0]) {
                  @let showPendingBadge = state.role() === 'Patient' && item[0] === 'Pending Test' && state.pendingTestCount() > 0;
                  @let displayLabel = state.patientNavLabel(item[0]);
                  <button
                    type="button"
                    (click)="state.go(item[0])"
                    [class]="
                      'relative flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-all duration-200 cursor-pointer ' +
                      (state.view() === item[0] ? 'bg-white font-semibold text-[#6B1D2F]' : 'text-rose-50 hover:bg-white/10')
                    "
                  >
                    <app-icon [name]="item[1]" />
                    <span>{{ displayLabel }}</span>
                    @if (showPendingBadge) {
                      <span class="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1.5 py-0.5 text-xs font-bold text-[#6B1D2F]">
                        {{ state.pendingTestCount() }}
                      </span>
                    }
                  </button>
                }
              </nav>
            </div>
            <div class="mt-auto shrink-0 pt-5">
              <button
                type="button"
                (click)="state.logout()"
                class="flex min-h-12 w-full items-center justify-start gap-3 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-medium text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                <app-icon name="logout" className="h-4 w-4" />
                <span>{{ state.pt('Log Out', 'வெளியேறு') }}</span>
              </button>
            </div>
          </app-dialog>
        }

        <!-- PATIENT PROFILE MODAL (from clicking patient hyperlinks) -->
        @if (state.profileRecord(); as prof) {
          @if (state.role() !== 'Patient') {
            <app-dialog title="Patient Profile" [wide]="true" (close)="closeProfileModal()">
              <app-clinical-patient-detail
                [patient]="resolvedProfileRecord(prof)"
                [role]="nonPatientRole()"
                [machines]="state.machines()"
                [bookings]="state.bookings()"
                [initialTab]="state.profileInitialTab()"
                (updateRecord)="state.updateClinical($event)"
                (reserve)="state.reserveSlot($event.record, $event.booking)"
                (back)="closeProfileModal()"
              />
            </app-dialog>
          }
        }

        <!-- MACHINE LOCK REASON MODAL -->
        @if (state.modal() === 'Machine lock reason') {
          <app-dialog title="Machine Lock Details" (close)="closeModal()">
            <div class="space-y-5">
              <div class="flex items-center justify-between gap-3">
                <h3 class="font-semibold">HD-{{ pad(state.selectedMachineId()) }}-6TRV · Bay {{ state.selectedMachine().bay }}</h3>
                <app-badge [status]="state.selectedMachine().status" />
              </div>
              <section class="rounded-xl border border-red-200 bg-red-50 p-4">
                <h4 class="text-sm font-semibold text-red-900">Lock reason</h4>
                <p class="mt-2 whitespace-pre-wrap text-sm text-red-800">{{ state.selectedLockReason() }}</p>
              </section>
              @if (state.selectedMachine().cleaningRequired || state.cleaningUnlockBlocked()) {
                <p class="text-sm font-medium text-red-800">
                  Cleaning submission, complaint resolution and Doctor approval remain required before treatment.
                </p>
              }
              @if (state.role() === 'Admin') {
                <button
                  type="button"
                  [class]="primaryCls"
                  [disabled]="state.cleaningUnlockBlocked() || (state.selectedMachine().cleaningRequired && !state.selectedMachine().adminLocked)"
                  (click)="state.releaseSelectedLock()"
                >
                  Unlock Machine
                </button>
              }
            </div>
          </app-dialog>
        }

        <!-- GENERAL MODAL DIALOGS -->
        @if (state.modal() && state.modal() !== 'Machine lock reason') {
          <app-dialog
            [title]="state.modal()"
            [wide]="['Create New Booking', 'Machine Staff Details', 'Add New Machine'].includes(state.modal())"
            (close)="closeModal()"
          >
            @if (state.modal() === 'Create New Booking') {
              <app-clinical-intake (submitted)="onIntakeSubmit($event)" />
            }

            @if (state.modal() === 'Cleaning verification') {
              <div class="space-y-4">
                @if (state.role() === 'Doctor') {
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      [class]="primaryCls"
                      [disabled]="!state.selectedCleaner() || hasActiveComplaintOnSelected()"
                      (click)="complaintDraft.set(''); state.cleaningComplaintOpen.set(true)"
                    >
                      <app-icon name="log" className="h-4 w-4" />
                      Raise Complaint
                    </button>
                    <span class="text-sm text-slate-600">
                      {{ state.selectedCleaner() ? 'To: ' + state.selectedCleaner()!.name : 'Cleaning technician not recorded' }}
                    </span>
                  </div>
                } @else {
                  <p class="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                    View-only audit mode · Evidence can be inspected, but no verification or complaint actions can be taken.
                  </p>
                }

                @if (state.cleaningUnlockBlocked()) {
                  <p role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
                    Awaiting technician correction. Unlock is blocked.
                  </p>
                }

                @for (query of state.linkedCleaningQueries(); track query.id) {
                  <app-cleaning-query-conversation
                    [query]="query"
                    [actorId]="state.queryIdentity().Doctor || 'DOC-003'"
                  />
                }

                <div class="flex items-center justify-between">
                  <h3 class="font-semibold">
                    HD-{{ pad(state.selectedMachineId()) }}-6TRV · Bay {{ state.selectedMachine().bay }}
                  </h3>
                  <app-badge [status]="state.selectedMachine().status" />
                </div>

                <div class="grid gap-3 md:grid-cols-3">
                  <div>
                    <p class="mb-2 text-xs font-semibold text-slate-600">EXTERNAL</p>
                    <app-photo-proof
                      [source]="selectedEvidence()?.photo || selectedSeed()?.photo"
                      [record]="selectedEvidence()?.photoRecords?.['photo']"
                    />
                  </div>
                  <div>
                    <p class="mb-2 text-xs font-semibold text-slate-600">INTERNAL</p>
                    <app-photo-proof
                      [source]="selectedEvidence()?.internalPhoto"
                      [record]="selectedEvidence()?.photoRecords?.['internalPhoto']"
                    />
                  </div>
                  <div>
                    <p class="mb-2 text-xs font-semibold text-slate-600">ENVIRONMENT</p>
                    <app-photo-proof
                      [source]="selectedEvidence()?.environmentPhoto"
                      [record]="selectedEvidence()?.photoRecords?.['environmentPhoto']"
                    />
                  </div>
                </div>

                <p class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                  {{ selectedEvidence()?.cycle || selectedSeed()?.cycle || 'Thermal Citric 85°C' }} · Run #{{ selectedEvidence()?.run || selectedSeed()?.run || '8921' }} · PASSED
                </p>
                <p class="text-sm text-slate-600">
                  @if (selectedEvidence()?.submittedAt) {
                    <span class="mb-2 block">Submitted locally: {{ formatIso(selectedEvidence()!.submittedAt!) }} · Device time, not server verified</span>
                  }
                  {{ cleanerAttributionText() }}
                </p>

                @if (state.role() === 'Doctor') {
                  @for (checkLabel of inspectionChecklist; track checkLabel) {
                    <label class="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        [checked]="state.inspections().includes(checkLabel)"
                        (change)="toggleInspection(checkLabel, $any($event.target).checked)"
                        class="h-5 w-5 accent-emerald-700"
                      />
                      {{ checkLabel }}
                    </label>
                  }

                  <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                    Session ID (automatically fetched)
                    <input readonly [value]="state.generatedUnlockSession()" [class]="inputCls + ' bg-slate-50 font-mono'" />
                  </label>

                  <button
                    type="button"
                    [disabled]="
                      state.role() !== 'Doctor' ||
                      state.cleaningUnlockBlocked() ||
                      state.selectedMachine().status !== 'PENDING VERIFICATION' ||
                      state.inspections().length < 2 ||
                      !state.generatedUnlockSession()
                    "
                    [class]="(state.inspections().length === 2 && state.generatedUnlockSession() ? greenCls : btnCls) + ' w-full'"
                    (click)="state.verifyCleaningMachine()"
                  >
                    <app-icon [name]="state.inspections().length === 2 ? 'check' : 'lock'" />
                    Verify &amp; Unlock Machine
                  </button>
                }
              </div>
            }

            @if (state.modal() === 'Machine Staff Details') {
              <app-machine-staff-details
                [machine]="state.selectedMachine()"
                [canEdit]="state.role() === 'Admin'"
                [canApproveMaintenance]="state.role() === 'Admin'"
                (saveStaff)="onUpdateMachineStaff($event)"
                (approveMaintenance)="state.approveMachineMaintenance(state.selectedMachineId())"
                (viewLockReason)="state.modal.set('Machine lock reason')"
                (openHistory)="openSelectedMachineHistory()"
              />
            }

            @if (state.modal() === 'Machine history') {
              <app-machine-history [machine]="state.selectedMachine()" />
              @if (state.selectedMachine().status === 'HOLD') {
                <button type="button" [class]="btnCls + ' mt-4'" (click)="state.modal.set('Machine lock reason')">
                  View Lock Reason
                </button>
              }
            }

            @if (state.modal() === 'Add New Machine') {
              <app-add-machine [nextId]="nextMachineId()" (save)="onAddMachine($event)" />
            }

            @if (state.modal() === 'Patient timeline' && state.timelinePatient(); as tp) {
              <app-patient-timeline [patient]="tp" />
            }
          </app-dialog>
        }

        <!-- RAISE COMPLAINT DIALOG -->
        @if (state.cleaningComplaintOpen() && state.role() === 'Doctor') {
          <app-dialog
            [title]="'Raise Complaint · HD-' + pad(state.selectedMachineId())"
            (close)="state.cleaningComplaintOpen.set(false)"
          >
            <form class="space-y-4" (ngSubmit)="submitComplaint()">
              <p class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-medium">
                To: {{ state.selectedCleaner()?.name || 'Cleaner not recorded' }} · Bay {{ state.selectedMachine().bay }}
              </p>
              <label class="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Query / Complaint
                <textarea
                  required
                  name="comment"
                  maxlength="3000"
                  [ngModel]="complaintDraft()"
                  (ngModelChange)="complaintDraft.set($event)"
                  [class]="inputCls + ' min-h-32 py-3'"
                  placeholder="Type the cleaning issue and what needs to be corrected."
                ></textarea>
              </label>
              <div class="flex justify-end gap-2">
                <button type="button" [class]="btnCls" (click)="state.cleaningComplaintOpen.set(false)">Cancel</button>
                <button [disabled]="!state.selectedCleaner()" [class]="primaryCls">Send</button>
              </div>
            </form>
          </app-dialog>
        }

        <!-- TOAST -->
        @if (state.toast()) {
          <div
            role="status"
            class="fixed bottom-5 right-5 z-[70] max-w-[calc(100vw-40px)] rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl"
          >
            {{ state.toast() }}
          </div>
        }
      </div>
    }
  `,
})
export class App {
  readonly state = inject(DialysisStateService);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly inputCls = INPUT_CLS;
  readonly panelCls = PANEL_CLS;
  readonly roleLabelFn = roleLabel;

  readonly complaintDraft = signal('');
  readonly inspectionChecklist = [
    'Couch and exterior surfaces physically inspected',
    'Disinfection cycle and pass result verified',
  ];

  readonly navItems = computed(() => {
    const r = this.state.role();
    return r ? NAVIGATION[r] : [];
  });

  readonly patientNotificationExtras = computed(() => {
    if (this.state.role() !== 'Patient') return [];
    return this.state
      .attention()
      .filter(r => r.status === 'Draft' || r.status === 'Missing Docs')
      .map(r => `Please submit missing reports: ${r.missing}`);
  });

  readonly scheduleDashboard = viewChild(ScheduleDashboardComponent);

  readonly dashboardSessionDate = computed(() => {
    if (this.state.role() === 'Patient' || this.state.view() !== 'Dashboard') return '';
    const dash = this.scheduleDashboard();
    return dash?.selectedDate() && dash?.selectedMachineId() ? dash.formattedSelectedDate() : '';
  });

  readonly showPageHeader = computed(() => {
    const r = this.state.role();
    const v = this.state.view();
    return !(r === 'Admin' && v === 'Analytics') && !((r === 'OPD' || r === 'Doctor') && v === 'Patients queue');
  });

  readonly pageHeading = computed(() => {
    const v = this.state.view();
    if (v === 'Analytics') return 'Analytics';
    return this.state.role() === 'Patient' ? this.state.patientNavLabel(v) : v;
  });

  readonly overviewKpis = computed<[string, string | number, string, string][]>(() => {
    const machines = this.state.machines();
    const total = machines.length;
    const count = (status: Status) => machines.filter(m => m.status === status).length;
    const active = count('IN-SESSION');
    const ready = count('READY');
    const locked = count('HOLD');
    return [
      ['Total fleet', total, 'Across all dedicated pools', 'machine'],
      ['Active in-session', active, `${total ? Math.round((active / total) * 100) : 0}% fleet utilization`, 'heart'],
      ['Ready / Locked machines', `${ready}/${locked}`, 'Cleaned & verified / Awaiting clearance', 'shield'],
    ];
  });

  readonly nonPatientRole = computed<'OPD' | 'Nurse' | 'Doctor' | 'Technician' | 'Admin' | 'Quality'>(() => {
    const r = this.state.role();
    return r && r !== 'Patient' ? r : 'Doctor';
  });

  readonly selectedEvidence = computed<Evidence | undefined>(
    () => this.state.evidence()[this.state.selectedMachineId()]
  );
  readonly selectedSeed = computed<{ tech: string; time: string; cycle: string; run: string; session: string; photo: string } | undefined>(
    () => VERIFICATION_SEEDS[this.state.selectedMachineId()]
  );

  readonly hasActiveComplaintOnSelected = computed(() =>
    this.state
      .linkedCleaningQueries()
      .some(q => q.cleaning && ['Awaiting correction', 'Resubmitted'].includes(q.cleaning.status))
  );

  readonly nextMachineId = computed(() => Math.max(0, ...this.state.machines().map(m => m.id)) + 1);

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  formatIso(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  cleanerAttributionText(): string {
    const ev = this.selectedEvidence();
    if (ev?.cleanedByName) return `Cleaned by ${ev.cleanedByName}`;
    const seed = this.selectedSeed();
    if (seed) return `Cleaned by ${seed.tech} at ${seed.time}`;
    return 'Technician-submitted cleaning evidence';
  }

  resolvedProfileRecord(prof: ClinicalRecord): ClinicalRecord {
    return this.state.clinicalRecords().find(p => p.id === prof.id) || prof;
  }

  closeProfileModal(): void {
    this.state.profileRecord.set(null);
    this.state.profileInitialTab.set(0);
  }

  closeModal(): void {
    this.state.modal.set('');
  }

  openSelectedMachineHistory(): void {
    const id = this.state.selectedMachineId();
    this.state.modal.set('');
    this.state.historyMachineId.set(id);
  }

  toggleInspection(label: string, checked: boolean): void {
    this.state.inspections.update(curr => (checked ? [...curr, label] : curr.filter(x => x !== label)));
  }

  submitComplaint(): void {
    this.state.raiseCleaningQuery(this.complaintDraft());
  }

  onIntakeSubmit({ record, booking }: { record: ClinicalRecord; booking?: Booking }): void {
    this.state.clinicalRecords.update(curr =>
      curr.some(p => p.id === record.id) ? curr.map(p => (p.id === record.id ? { ...p, ...record } : p)) : [...curr, record]
    );
    if (booking) {
      this.state.bookings.update(curr => [...curr, booking]);
    }
    this.state.modal.set('');
    this.state.addLog(
      booking
        ? record.pool === 'Isolation Group S'
          ? 'Emergency bypass · Bridge slot allocated'
          : 'Inpatient slot confirmed'
        : 'Clinical intake registered',
      `${record.id} · ${new Date().toLocaleString()}`
    );
    this.state.showToast(
      booking
        ? record.pool === 'Isolation Group S'
          ? `Emergency allocation confirmed for ${record.name}.`
          : `In-Patient booking confirmed for ${record.name}.`
        : 'New Consultation forwarded to the Doctor Dashboard. Saved in this browser.'
    );
  }

  onUpdateMachineStaff(staff: { technician: string; nurse: string; pgDoctor: string; jrDoctor: string }): void {
    const id = this.state.selectedMachineId();
    this.state.storedMachines.update(curr => curr.map(m => (m.id === id ? { ...m, ...staff } : m)));
    this.state.addLog('Machine staff updated', `HD-${this.pad(id)} · ${staff.technician} · ${staff.nurse}`);
    this.state.showToast('Machine staff assignment updated.');
  }

  onAddMachine(machine: {
    id: number;
    bay: string;
    pool: string;
    status: Status;
    asset?: string;
    serial?: string;
    model?: string;
    technician?: string;
    nurse?: string;
    pgDoctor?: string;
    jrDoctor?: string;
    maintenanceLastDate?: string;
    maintenanceCycle?: string;
    maintenanceNextDueDate?: string;
  }): void {
    this.state.storedMachines.update(curr => [...curr, machine]);
    this.state.modal.set('');
    this.state.addLog(
      'New machine added',
      `HD-${this.pad(machine.id)} · Cycle ${machine.maintenanceCycle || '3 months'} · Next due ${machine.maintenanceNextDueDate ? formatDateDDMMYYYY(machine.maintenanceNextDueDate) : '-'}`
    );
    this.state.showToast('New machine added to the fleet.');
  }

  onAdminLockDecision({ id, locked, reason }: { id: number; locked: boolean; reason?: string }): void {
    if (this.state.role() !== 'Admin') return;
    this.state.storedMachines.update(curr =>
      curr.map(m =>
        m.id === id
          ? locked
            ? { ...m, adminLocked: true, lockReason: reason || 'Locked by Admin.' }
            : releaseAdminMachineLock(m)
          : m
      )
    );
    this.state.addLog(locked ? 'Admin machine lock' : 'Admin lock released', `HD-${id}`);
  }
}
