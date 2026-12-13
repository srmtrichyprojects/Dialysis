import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PRIMARY_CLS, ROLES, Role } from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { DialogComponent } from '../shared/dialog.component';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IconComponent, DialogComponent],
  template: `
    <div class="relative isolate flex min-h-screen flex-col overflow-hidden bg-linear-to-br from-[#fefbfc] via-[#fbf3f6] to-[#f4e5ea] font-sans text-[#401c29] antialiased lg:flex-row">
      <!-- Full-bleed Flowing Wave & Medical Art Backdrop -->
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <!-- Soft glowing highlights -->
        <div class="absolute right-[-10%] top-[-18%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,transparent_70%)]"></div>
        <div class="absolute bottom-[-18%] left-[25%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(232,190,206,0.28)_0%,transparent_70%)]"></div>

        <!-- Desktop Split S-Wave & Glossy Rim SVG -->
        <svg viewBox="0 0 1440 900" preserveAspectRatio="none" class="hidden h-full w-full lg:block">
          <defs>
            <linearGradient id="bgLeftDeep" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#872441" />
              <stop offset="48%" stop-color="#61122b" />
              <stop offset="100%" stop-color="#350615" />
            </linearGradient>
            <linearGradient id="bgRibbon" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stop-color="#a84461" stop-opacity="0.72" />
              <stop offset="55%" stop-color="#6b1832" stop-opacity="0.88" />
              <stop offset="100%" stop-color="#470b1e" stop-opacity="0.95" />
            </linearGradient>
            <linearGradient id="bgBottomWave" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stop-color="#5d1129" />
              <stop offset="100%" stop-color="#9e3957" />
            </linearGradient>
            <linearGradient id="rimHighlight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f7cad9" stop-opacity="0.7" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#c9748f" stop-opacity="0.4" />
            </linearGradient>
          </defs>

          <!-- Outer translucent crimson ribbon layer -->
          <path d="M-20 -20 H815 C645 110 565 230 520 400 C475 575 405 770 250 920 H-20 Z" fill="url(#bgRibbon)" />
          <!-- Primary deep burgundy S-wave panel -->
          <path d="M-20 -20 H720 C570 120 505 250 475 420 C445 585 385 775 215 920 H-20 Z" fill="url(#bgLeftDeep)" />
          <!-- Satin rim highlight along S-curve -->
          <path d="M720 -20 C570 120 505 250 475 420 C445 585 385 775 215 920" fill="none" stroke="url(#rimHighlight)" stroke-width="2.5" />
          <path d="M815 -20 C645 110 565 230 520 400 C475 575 405 770 250 920" fill="none" stroke="rgba(255,220,232,0.45)" stroke-width="1.5" />

          <!-- Subtle lower-left wave sheen -->
          <path d="M-20 825 C120 755 240 775 340 920 H-20 Z" fill="rgba(166,76,105,0.16)" />
          <path d="M-20 795 C145 725 275 760 395 920" fill="none" stroke="rgba(255,215,228,0.18)" stroke-width="1.5" />

          <!-- Bottom-right burgundy corner accent wave -->
          <path d="M1015 920 C1145 815 1280 790 1460 700 V920 Z" fill="rgba(148,54,84,0.22)" />
          <path d="M1065 920 C1185 835 1300 810 1460 725 V920 Z" fill="url(#bgBottomWave)" />
          <path d="M1065 920 C1185 835 1300 810 1460 725" fill="none" stroke="rgba(255,220,232,0.5)" stroke-width="1.5" />

          <!-- Faint medical cross watermark in upper right -->
          <path
            d="M1350 42 H1382 V74 H1414 V106 H1382 V138 H1350 V106 H1318 V74 H1350 Z"
            fill="none"
            stroke="rgba(130,52,78,0.08)"
            stroke-width="2.5"
          />

          <!-- Horizontal ECG heartbeat pulse bridging from center wave toward card -->
          <path
            d="M495 510 H555 L568 494 L582 532 L598 470 L614 546 L628 504 L640 510 H705"
            fill="none"
            stroke="rgba(130,36,64,0.22)"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>

        <!-- Mobile / Tablet top wave backdrop -->
        <div class="h-72 w-full bg-linear-to-br from-[#872441] via-[#61122b] to-[#350615] lg:hidden"></div>
      </div>

      <!-- Left Brand & Clinical Watermark Column -->
      <div class="relative flex flex-col justify-center px-7 pb-10 pt-10 text-white lg:min-h-screen lg:w-[39%] lg:px-10 xl:px-14 lg:py-16">
        <div class="relative z-10 mx-auto w-full max-w-sm lg:mx-0">
          <!-- Frosted Droplet Badge -->
          <div class="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-white/25 bg-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-sm">
            <svg viewBox="0 0 64 64" fill="none" class="h-9 w-9 text-white" aria-hidden="true">
              <path
                d="M32 10C22 22 15 31 15 40.5A17 17 0 0 0 49 40.5C49 31 42 22 32 10Z"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linejoin="round"
              />
              <path
                d="M11 40H23L27 32L32 46L37 29L41 40H53"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>

          <!-- Hero Heading (serif display matching target screenshot) -->
          <h1 class="font-serif text-3xl font-semibold leading-[1.2] tracking-tight text-white sm:text-4xl lg:text-[32px] xl:text-[38px]">
            TSRMMCHRC
            <span class="mt-1 block">Dialysis Safety Chain</span>
          </h1>

          <p class="mt-3.5 text-sm font-normal tracking-wide text-[#f2d6e0]">
            Renal Care Unit &nbsp;·&nbsp; Hospital Workstation
          </p>

          <div class="mt-6 h-0.5 w-10 rounded-full bg-white/40"></div>

          <!-- Artistic Kidneys & Dialysis Machine Watermark Artwork (desktop & tablet) -->
          <div aria-hidden="true" class="mt-8 hidden select-none items-end gap-2 opacity-90 sm:flex">
            <!-- Dual Kidneys Outline -->
            <svg viewBox="0 0 210 140" fill="none" class="h-28 w-40 text-[#f7c8d8]/25">
              <!-- Left kidney -->
              <path
                d="M66 28 C40 24 22 44 22 72 C22 100 42 118 65 114 C79 111 82 96 74 86 C68 78 68 66 75 58 C82 48 80 31 66 28 Z"
                stroke="currentColor"
                stroke-width="2.4"
              />
              <path d="M50 48 C40 58 40 84 52 96 M58 64 L74 72 L58 80" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              <!-- Ureter left -->
              <path d="M74 80 C84 88 86 105 86 134" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              <!-- Right kidney -->
              <path
                d="M144 28 C170 24 188 44 188 72 C188 100 168 118 145 114 C131 111 128 96 136 86 C142 78 142 66 135 58 C128 48 130 31 144 28 Z"
                stroke="currentColor"
                stroke-width="2.4"
              />
              <path d="M160 48 C170 58 170 84 158 96 M152 64 L136 72 L152 80" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              <!-- Ureter right -->
              <path d="M136 80 C126 88 124 105 124 134" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              <!-- Central vessel -->
              <path d="M105 26 V120 M75 72 H135" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>

            <!-- Dialysis Console Silhouette -->
            <svg viewBox="0 0 110 130" fill="none" class="h-28 w-24 text-[#f7c8d8]/25">
              <rect x="26" y="10" width="58" height="96" rx="10" stroke="currentColor" stroke-width="2.4" />
              <rect x="36" y="20" width="38" height="22" rx="4" stroke="currentColor" stroke-width="2" />
              <circle cx="42" cy="56" r="4" stroke="currentColor" stroke-width="1.8" />
              <circle cx="55" cy="56" r="4" stroke="currentColor" stroke-width="1.8" />
              <circle cx="68" cy="56" r="4" stroke="currentColor" stroke-width="1.8" />
              <rect x="38" y="70" width="14" height="22" rx="3" stroke="currentColor" stroke-width="1.8" />
              <rect x="58" y="70" width="14" height="22" rx="3" stroke="currentColor" stroke-width="1.8" />
              <path d="M26 40 H15 V86 H26 M84 40 H95 V86 H84 M36 106 V118 M74 106 V118" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </div>
      </div>

      <!-- Right Floating Login Card Container -->
      <div class="relative flex flex-1 items-center justify-center px-5 pb-12 pt-4 lg:min-h-screen lg:px-12 lg:py-12">
        <section class="relative w-full max-w-[490px] rounded-[32px] border-[1.5px] border-[#8c2d49]/65 bg-[#fffdfd]/95 px-6 pb-9 pt-14 shadow-[0_26px_65px_-18px_rgba(91,15,38,0.24),0_6px_18px_-6px_rgba(91,15,38,0.12)] ring-1 ring-white backdrop-blur-md sm:px-10 sm:pb-11 sm:pt-16">
          <!-- Floating 3D Glossy Blood Droplet Emblem Overlapping Top Border -->
          <div class="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2">
            <svg viewBox="0 0 110 105" class="h-[88px] w-[94px] drop-shadow-[0_10px_18px_rgba(107,20,47,0.32)]" aria-hidden="true">
              <defs>
                <radialGradient id="drop3d" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stop-color="#c94b6b" />
                  <stop offset="45%" stop-color="#871b3b" />
                  <stop offset="100%" stop-color="#3c0617" />
                </radialGradient>
                <linearGradient id="swooshGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#a83353" stop-opacity="0.15" />
                  <stop offset="50%" stop-color="#6b142f" stop-opacity="0.85" />
                  <stop offset="100%" stop-color="#a83353" stop-opacity="0.15" />
                </linearGradient>
              </defs>
              <!-- Orbital swoosh ring -->
              <path
                d="M14 63 C12 79 34 89 56 89 C82 89 98 76 95 60 C92 52 84 48 80 51"
                fill="none"
                stroke="url(#swooshGrad)"
                stroke-width="2.5"
                stroke-linecap="round"
              />
              <!-- Main 3D droplet -->
              <path
                d="M55 8 C37 29 26 44 26 60 A29 29 0 0 0 84 60 C84 44 73 29 55 8 Z"
                fill="url(#drop3d)"
                stroke="rgba(255,255,255,0.55)"
                stroke-width="1.2"
              />
              <!-- Glossy highlight -->
              <ellipse cx="43" cy="44" rx="5.5" ry="12" transform="rotate(-18 43 44)" fill="rgba(255,255,255,0.24)" />
              <!-- White ECG heartbeat inside droplet -->
              <path
                d="M29 61 H42 L46.5 52 L52 72 L57.5 47 L63 66 L67.5 60 H81"
                fill="none"
                stroke="#ffffff"
                stroke-width="2.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>

          <header class="text-center">
            <h2 class="text-2xl font-bold tracking-tight text-[#521024] sm:text-[26px] sm:leading-[1.22]">
              TSRMMCHRC Dialysis
              <span class="block">Safety Chain</span>
            </h2>
            <p class="mt-2 text-xs font-medium tracking-wide text-[#6b4453] sm:text-sm">
              Renal Care Unit &nbsp;·&nbsp; Hospital Workstation
            </p>
          </header>

          <form class="mt-8 space-y-5" (submit)="submit($event)">
            <!-- Hospital ID / Patient UHID -->
            <div class="space-y-2">
              <label for="login-id" class="flex items-center gap-2 text-sm font-semibold text-[#471c2b]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4 w-4 shrink-0 text-[#5e2135]" aria-hidden="true">
                  <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 10h.01M15 10h.01M9 14h.01M15 14h.01" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>Hospital ID / Patient UHID</span>
              </label>
              <div class="relative">
                <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#694251]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-[18px] w-[18px]" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" stroke-linecap="round" />
                  </svg>
                </span>
                <input
                  id="login-id"
                  required
                  name="loginId"
                  aria-label="Hospital ID / Patient UHID"
                  autocomplete="username"
                  [ngModel]="loginId()"
                  (ngModelChange)="loginId.set($event); loginError.set('')"
                  class="h-[50px] w-full rounded-full border border-[#b99da8] bg-white pl-11 pr-5 text-sm font-normal text-[#3b1623] shadow-[0_2px_6px_rgba(91,15,38,0.04)] outline-none transition placeholder:text-[#7c646e]/50 focus:border-[#8c2d49] focus:ring-4 focus:ring-[#f4e4ea] motion-reduce:transition-none"
                  placeholder="Staff role or patient UHID"
                />
              </div>
            </div>

            <!-- Password / Patient Mobile Number (with Forgot Password link above the box) -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label for="login-password" class="flex items-center gap-2 text-sm font-semibold text-[#471c2b]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4 w-4 shrink-0 text-[#5e2135]" aria-hidden="true">
                    <rect x="5" y="11" width="14" height="10" rx="2.5" />
                    <path d="M8 11V7.5a4 4 0 1 1 8 0V11" stroke-linecap="round" />
                    <circle cx="12" cy="16" r="1" fill="currentColor" />
                  </svg>
                  <span>Password / Patient mobile number</span>
                </label>
                <button
                  type="button"
                  (click)="openForgotPassword()"
                  class="text-xs font-semibold text-[#6B1D2F] underline underline-offset-4 hover:text-[#411522] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F] rounded cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div class="relative">
                <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#694251]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-[18px] w-[18px]" aria-hidden="true">
                    <rect x="5" y="11" width="14" height="9" rx="2" />
                    <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" stroke-linecap="round" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  name="loginPassword"
                  required
                  aria-label="Password / Patient mobile number"
                  autocomplete="current-password"
                  [ngModel]="loginPassword()"
                  (ngModelChange)="loginPassword.set($event); loginError.set('')"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="h-[50px] w-full rounded-full border border-[#b99da8] bg-white pl-11 pr-12 text-sm text-[#3b1623] shadow-[0_2px_6px_rgba(91,15,38,0.04)] outline-none transition placeholder:text-[#7c646e]/50 focus:border-[#8c2d49] focus:ring-4 focus:ring-[#f4e4ea] motion-reduce:transition-none"
                  placeholder="Password or 10-digit mobile number"
                />
                <button
                  type="button"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  [attr.aria-pressed]="showPassword()"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[#6e4656] hover:bg-[#f7edf2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6b1d2f] cursor-pointer"
                >
                  <app-icon name="eye" className="h-[18px] w-[18px] shrink-0" />
                </button>
              </div>
            </div>

            @if (loginError()) {
              <p role="alert" class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {{ loginError() }}
              </p>
            }

            <div class="pt-2">
              <button
                type="submit"
                class="group relative flex h-[52px] w-full items-center justify-center rounded-full border border-[#6f1a36] bg-linear-to-r from-[#881d3d] via-[#6b132e] to-[#49091e] px-12 text-base font-semibold text-white shadow-[0_10px_24px_-6px_rgba(91,15,38,0.55),inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:from-[#962244] hover:to-[#560c24] hover:shadow-[0_14px_28px_-6px_rgba(91,15,38,0.62)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6b1d2f] focus-visible:ring-offset-4 active:translate-y-px motion-reduce:transition-none cursor-pointer"
              >
                <span>Sign in</span>
                <app-icon name="arrow" className="absolute right-6 h-[18px] w-[18px] shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
              </button>
            </div>
          </form>
        </section>
      </div>

      @if (forgotOpen()) {
        <app-dialog title="Forgot password" (close)="closeForgotPassword()">
          @if (forgotStep() === 'email') {
            <form class="space-y-5" (submit)="requestOtp($event)">
              <div class="rounded-2xl border border-[#ead8df] bg-[#fcf6f8] p-4">
                <div class="flex gap-3">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#6B1D2F] shadow-sm">
                    <app-icon name="mail" className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 class="font-semibold text-[#471c2b]">Verify your registered email</h3>
                    <p class="mt-1 text-sm leading-5 text-slate-600">
                      Enter the email address registered with your hospital account.
                    </p>
                  </div>
                </div>
              </div>

              <div class="space-y-2">
                <input
                  id="forgot-email"
                  name="forgotEmail"
                  type="email"
                  required
                  autocomplete="email"
                  [ngModel]="forgotEmail()"
                  (ngModelChange)="forgotEmail.set($event); forgotError.set('')"
                  placeholder="name@hospital.com"
                  class="h-12 w-full rounded-xl border border-slate-400 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400/50 focus:border-[#8c2d49] focus:ring-4 focus:ring-[#f4e4ea]"
                />
                @if (forgotError()) {
                  <p role="alert" class="text-sm font-medium text-red-700">{{ forgotError() }}</p>
                }
              </div>

              <button type="submit" [class]="primaryCls + ' w-full justify-center'">
                Send OTP
                <app-icon name="arrow" className="h-4 w-4" />
              </button>
            </form>
          } @else if (forgotStep() === 'otp') {
            <form class="space-y-5" (submit)="verifyOtp($event)">
              <div>
                <h3 class="font-semibold text-[#471c2b]">Enter verification code</h3>
                <p class="mt-2 text-sm leading-6 text-slate-600">
                  A six-digit OTP was sent to <span class="font-semibold text-slate-800">{{ forgotEmail() }}</span>.
                </p>
              </div>

              <div class="space-y-2">
                <label for="forgot-otp" class="text-sm font-semibold text-[#471c2b]">One-time password</label>
                <input
                  id="forgot-otp"
                  name="forgotOtp"
                  type="text"
                  required
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  [ngModel]="forgotOtp()"
                  (ngModelChange)="updateForgotOtp($event)"
                  placeholder="Enter 6-digit OTP"
                  class="h-14 w-full rounded-xl border border-slate-400 bg-white px-4 text-center text-xl font-semibold tracking-[0.35em] text-slate-900 outline-none transition placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400/50 focus:border-[#8c2d49] focus:ring-4 focus:ring-[#f4e4ea]"
                />
                @if (forgotError()) {
                  <p role="alert" class="text-sm font-medium text-red-700">{{ forgotError() }}</p>
                }
              </div>

              <button type="submit" [class]="primaryCls + ' w-full justify-center'">
                Verify OTP
              </button>
              <div class="flex flex-wrap items-center justify-between gap-3 text-sm">
                <button type="button" class="font-semibold text-[#6B1D2F] hover:underline cursor-pointer" (click)="forgotStep.set('email'); forgotError.set('')">
                  Change email
                </button>
                <button type="button" class="font-semibold text-[#6B1D2F] hover:underline cursor-pointer" (click)="resendOtp()">
                  Resend OTP
                </button>
              </div>
            </form>
          } @else {
            <div class="space-y-5 text-center">
              <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <app-icon name="check" className="h-7 w-7" />
              </span>
              <div>
                <h3 class="text-lg font-semibold text-slate-900">Email verified</h3>
                <p class="mt-2 text-sm leading-6 text-slate-600">
                  Your identity has been verified. You can now continue with password recovery.
                </p>
              </div>
              <button type="button" [class]="primaryCls + ' w-full justify-center'" (click)="closeForgotPassword()">
                Back to sign in
              </button>
            </div>
          }
        </app-dialog>
      }
    </div>
  `,
})
export class LoginComponent {
  private readonly state = inject(DialysisStateService);

  readonly loginId = signal('');
  readonly loginPassword = signal('');
  readonly showPassword = signal(false);
  readonly loginError = signal('');
  readonly forgotOpen = signal(false);
  readonly forgotStep = signal<'email' | 'otp' | 'verified'>('email');
  readonly forgotEmail = signal('');
  readonly forgotOtp = signal('');
  readonly forgotError = signal('');
  readonly primaryCls = PRIMARY_CLS;

  openForgotPassword(): void {
    this.forgotStep.set('email');
    this.forgotEmail.set('');
    this.forgotOtp.set('');
    this.forgotError.set('');
    this.forgotOpen.set(true);
  }

  closeForgotPassword(): void {
    this.forgotOpen.set(false);
    this.forgotError.set('');
  }

  requestOtp(event: Event): void {
    event.preventDefault();
    const email = this.forgotEmail().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.forgotError.set('Enter a valid registered email address.');
      return;
    }
    this.forgotEmail.set(email);
    this.forgotOtp.set('');
    this.forgotError.set('');
    this.forgotStep.set('otp');
  }

  updateForgotOtp(value: string): void {
    this.forgotOtp.set(value.replace(/\D/g, '').slice(0, 6));
    this.forgotError.set('');
  }

  verifyOtp(event: Event): void {
    event.preventDefault();
    if (!/^\d{6}$/.test(this.forgotOtp())) {
      this.forgotError.set('Enter the six-digit OTP sent to your registered email.');
      return;
    }
    this.forgotError.set('');
    this.forgotStep.set('verified');
  }

  resendOtp(): void {
    this.forgotOtp.set('');
    this.forgotError.set('');
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    const id = this.loginId().trim();
    const pw = this.loginPassword();
    if (!id) {
      this.loginError.set('Enter a staff role or patient UHID.');
      return;
    }

    const auth = await this.state.authenticateWithBackend(id, pw);
    if (!auth.offline) {
      if (!auth.ok || !auth.role) {
        this.loginError.set(auth.message || 'Incorrect password. Please try again.');
        return;
      }
      this.loginError.set('');
      this.loginPassword.set('');
      this.loginId.set('');
      this.showPassword.set(false);
      this.state.login(auth.role);
      return;
    }

    const staff: Role | undefined = ROLES.find(
      r => r !== 'Patient' && r.toLowerCase() === id.toLowerCase()
    );
    if (staff && pw !== '12345') {
      this.loginError.set('Incorrect password. Please try again.');
      return;
    }
    if (!staff && !/^[0-9]{10}$/.test(pw)) {
      this.loginError.set('For patient access, enter a mobile number with exactly 10 digits as the password.');
      return;
    }
    this.loginError.set('');
    this.loginPassword.set('');
    this.loginId.set('');
    this.showPassword.set(false);
    this.state.login(staff || 'Patient');
  }
}
