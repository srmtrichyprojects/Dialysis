import { Injectable, computed, effect, signal } from '@angular/core';
import {
  AttentionRow,
  Booking,
  CLINICAL_POOLS,
  CLINICAL_SEEDS,
  CleaningQueryAction,
  CleaningQueryPhoto,
  ClinicalRecord,
  DEFAULT_WEEKLY_CLEANING_STATE,
  DoctorFormData,
  DoctorHcvChronologyRow,
  DoctorHisLisSnapshot,
  Evidence,
  FLEET,
  INITIAL_LOGS,
  INITIAL_USERS,
  INPATIENT_ADMISSIONS,
  IntakeSubmission,
  Log,
  Machine,
  MachineAccessRequest,
  MaintenanceCycle,
  NurseFormData,
  PATIENT_PROFILES,
  PatientReport,
  PatientTimelineSelection,
  PortalUser,
  QUERY_DIRECTORY,
  QueryMessage,
  QueryNotice,
  QueryPerson,
  Role,
  StaffQuery,
  Status,
  TechnicianAutoFetchSnapshot,
  TechnicianFormData,
  TechnicianTurnoverSnapshot,
  TECHNICIAN_CLINICAL_SEEDS,
  TECHNICIAN_SLOTS,
  VERIFICATION_SEEDS,
  WeeklyCleaningConfig,
  WeeklyCleaningPhoto,
  WeeklyCleaningRun,
  WeeklyCleaningState,
  addMaintenanceCycleToIso,
  categoryForMachine,
  categoryForPool,
  createSessionId,
  defaultMachineStaff,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  machineCleaner,
  machineMaintenanceSummary,
  machinePoolName,
  machinePoolText,
  machineStatusLabel,
  machineStatusText,
  NAVIGATION,
  nextSessionSequence,
  normalizeClinicalRecords,
  normalizePrescribedMedications,
  pendingClinical,
  releaseAdminMachineLock,
  requiredClinicalReports,
  roleLabel,
  shiftCodeFromText,
  validOrderId,
} from '../models/dialysis.models';
import { downloadBrandedExcel } from '../utils/excel-export';

function loadLocal<T>(key: string, initial: T, normalize?: (val: T) => T): T {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? (JSON.parse(saved) as T) : initial;
    return normalize ? normalize(parsed) : parsed;
  } catch {
    return initial;
  }
}

function saveLocal(key: string, val: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class DialysisStateService {
  readonly role = signal<Role | null>(null);
  readonly view = signal<string>('Dashboard');
  readonly collapsed = signal(false);
  readonly drawer = signal(false);
  readonly notificationsOpen = signal(false);
  readonly readRoleNotices = signal<Record<string, boolean>>({});
  readonly modal = signal('');
  readonly selectedMachineId = signal(3);
  readonly historyMachineId = signal<number | null>(null);
  readonly toast = signal('');
  readonly search = signal('');
  readonly pool = signal('All');
  readonly statusFilter = signal('All');
  readonly inspections = signal<string[]>([]);
  readonly patientCalled = signal(false);
  readonly remaining = signal(14280);
  readonly cleaningComplaintOpen = signal(false);
  readonly profileRecord = signal<ClinicalRecord | null>(null);
  readonly profileInitialTab = signal(0);
  readonly timelinePatient = signal<PatientTimelineSelection | null>(null);

  readonly clinicalRecords = signal<ClinicalRecord[]>(
    loadLocal('tsr-clinical-chain-v2', CLINICAL_SEEDS, normalizeClinicalRecords)
  );
  readonly storedMachines = signal<Machine[]>(
    loadLocal('tsr-fleet-v3', FLEET, saved =>
      saved.map(m => {
        const defaults = defaultMachineStaff(m.id);
        return {
          ...m,
          pool: m.id > 27 ? m.pool : categoryForMachine(m.id).key,
          technician: m.technician || defaults.technician,
          nurse: m.nurse || defaults.nurse,
          pgDoctor: m.pgDoctor || defaults.pgDoctor,
          jrDoctor: m.jrDoctor || defaults.jrDoctor,
        };
      })
    )
  );
  readonly logs = signal<Log[]>(loadLocal('tsr-audit-v3', INITIAL_LOGS));
  readonly bookings = signal<Booking[]>(loadLocal('tsr-bookings-v3', []));
  readonly evidence = signal<Record<number, Evidence>>(loadLocal('tsr-evidence-v3', {}));
  readonly cleared = signal<string[]>(loadLocal('tsr-cleared-v3', []));
  readonly intakes = signal<string[]>(loadLocal('tsr-intakes-v3', []));
  readonly patientLanguage = signal<'en' | 'ta'>(loadLocal('tsr-patient-language-v1', 'en'));
  readonly patientReports = signal<PatientReport[]>(
    loadLocal<PatientReport[]>('tsr-patient-reports-1024', []).map(r =>
      validOrderId(r.orderId) ? r : { ...r, previousOrderId: r.previousOrderId || r.orderId, orderId: '' }
    )
  );
  readonly attention = signal<AttentionRow[]>(loadLocal('tsr-nurse-attention-v1', []));
  readonly queries = signal<StaffQuery[]>(loadLocal('tsr-staff-queries-v1', []));
  readonly queryIdentity = signal<Partial<Record<Role, string>>>(loadLocal('tsr-query-identity-v1', {}));
  readonly queryFocus = signal('');
  readonly users = signal<PortalUser[]>(loadLocal('tsr-users-v1', INITIAL_USERS));
  readonly accessRequests = signal<MachineAccessRequest[]>(loadLocal('tsr-machine-access-requests-v1', []));
  readonly weeklyCleaning = signal<WeeklyCleaningState>(
    loadLocal('tsr-weekly-cleaning-v1', DEFAULT_WEEKLY_CLEANING_STATE)
  );

  readonly queryPeople = computed<QueryPerson[]>(() => {
    const active = this.users().filter(u => u.status === 'Active');
    return [
      ...active,
      ...QUERY_DIRECTORY.filter(
        person => !active.some(user => user.id === person.id) && !this.users().some(user => user.id === person.id)
      ),
    ];
  });

  readonly machines = computed<Machine[]>(() => {
    const qs = this.queries();
    const activeWc = this.weeklyCleaning().activeRun;
    const wcIds = new Set(activeWc?.active ? activeWc.targetMachineIds : []);
    return this.storedMachines().map(machine => {
      const linked = qs.filter(q => q.cleaning?.machineId === machine.id);
      const isWcLocked = Boolean(machine.wcLocked || wcIds.has(machine.id));
      const status: Status =
        machine.adminLocked || isWcLocked || linked.some(q => q.cleaning?.status === 'Awaiting correction')
          ? 'HOLD'
          : linked.some(q => q.cleaning?.status === 'Resubmitted')
            ? 'PENDING VERIFICATION'
            : machine.status;
      if (status === machine.status && !isWcLocked) return machine;
      return {
        ...machine,
        status,
        wcLocked: isWcLocked,
        cleaningRequired: isWcLocked || machine.cleaningRequired,
        lockReason: isWcLocked
          ? activeWc?.reason === 'Scheduled Saturday Evening Lock'
            ? 'Saturday evening Weekly Cleaning (WC) lock. Locked until completed & Quality verified.'
            : 'Weekly Cleaning (WC) declared by Quality. Locked until all targeted machines are verified.'
          : machine.lockReason,
      };
    });
  });

  readonly maintenanceDueMachines = computed(() => {
    const today = this.todayIso();
    return this.machines()
      .map(machine => ({ machine, summary: machineMaintenanceSummary(machine, today) }))
      .filter(item => item.summary.pending);
  });

  readonly maintenanceNotices = computed<string[]>(() =>
    this.maintenanceDueMachines().map(
      ({ machine, summary }) =>
        `Maintenance Due: HD-${String(machine.id).padStart(2, '0')} (${machine.bay}) — last maintained ${summary.lastDate}, cycle ${summary.cycle}, due ${summary.nextDueDate}. Admin approval required.`
    )
  );

  readonly weeklyCleaningNotices = computed<string[]>(() => {
    const run = this.weeklyCleaning().activeRun;
    if (!run?.active) return [];
    const total = run.targetMachineIds.length;
    const submitted = Object.keys(run.submissions || {}).length;
    const verified = Object.keys(run.verifications || {}).length;
    return [
      `Weekly Cleaning (WC) Active (${run.reason}): ${verified}/${total} Quality verified, ${submitted}/${total} Technician submitted. Machines stay locked until 100% verified.`,
    ];
  });

  readonly holds = computed(() => this.machines().filter(m => m.status === 'HOLD' || m.status === 'PENDING VERIFICATION'));
  readonly verificationQueue = this.holds;
  readonly selectedMachine = computed(
    () => this.machines().find(m => m.id === this.selectedMachineId()) || this.machines()[0]
  );

  readonly generatedUnlockSession = computed(() => {
    const sel = this.selectedMachineId();
    const ev = this.evidence()[sel];
    if (ev?.sessionId) return ev.sessionId;
    const latestBooking = this.bookings()
      .filter(b => b.machine === sel)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    return latestBooking?.id || VERIFICATION_SEEDS[sel]?.session || '';
  });

  readonly selectedCleaner = computed(() =>
    machineCleaner(this.selectedMachine(), this.evidence()[this.selectedMachineId()], this.queryPeople())
  );

  readonly linkedCleaningQueries = computed(() =>
    this.queries().filter(q => q.cleaning?.machineId === this.selectedMachineId())
  );

  readonly cleaningUnlockBlocked = computed(() =>
    this.linkedCleaningQueries().some(q => q.cleaning?.status === 'Awaiting correction')
  );

  readonly selectedLockReason = computed(() => {
    const m = this.selectedMachine();
    return (
      m.lockReason ||
      this.linkedCleaningQueries()
        .find(q => q.cleaning?.status === 'Awaiting correction')
        ?.messages.slice(-1)[0]?.body ||
      (m.cleaningRequired
        ? 'Dialysis completed. Cleaning evidence must be submitted and approved by the Doctor.'
        : 'Lock reason was not recorded.')
    );
  });

  readonly tamil = computed(() => this.role() === 'Patient' && this.patientLanguage() === 'ta');

  readonly pendingTestCount = computed(() => {
    const krishnan = this.clinicalRecords().find(p => p.id === '2563-1024');
    const prescribed = krishnan?.prescribed || [];
    const reports = this.patientReports();
    return prescribed.filter(
      test => !krishnan?.uploads[test]?.data && !reports.some(r => r.group === 'Doctor' && r.test === test)
    ).length;
  });

  readonly countdown = computed(() => {
    const rem = this.remaining();
    return `${String(Math.floor(rem / 3600)).padStart(2, '0')}h ${String(Math.floor(rem / 60) % 60).padStart(2, '0')}m`;
  });

  readonly activeSlot = computed(() =>
    TECHNICIAN_SLOTS.findIndex(slot => this.clinicalRecords().find(p => p.id === slot.uhid)?.status !== 'Completed')
  );

  readonly activeTechnicianPatient = computed(
    () => TECHNICIAN_SLOTS[this.activeSlot()] || TECHNICIAN_SLOTS[TECHNICIAN_SLOTS.length - 1]
  );

  readonly queryNotices = computed<QueryNotice[]>(() => {
    const r = this.role();
    if (!r) return [];
    return this.queries()
      .filter(q => q.senderRole === r || q.recipientRole === r)
      .map(query => {
        const person = query.recipientRole === r ? query.recipientId : query.senderId;
        const incoming = query.messages.filter((msg, idx) => msg.authorId !== person && idx >= (query.readBy[person] || 0));
        const last = query.messages[query.messages.length - 1];
        return {
          id: query.id,
          text: `${query.recipientRole === r ? 'Query' : 'Query reply'}: ${query.subject}`,
          time: last.createdAt,
          unread: incoming.length > 0,
        };
      })
      .sort((a, b) => b.time.localeCompare(a.time));
  });

  readonly editRequestNotices = computed<string[]>(() => {
    const role = this.role();
    if (role !== 'Doctor' && role !== 'Admin') return [];
    return this.clinicalRecords().flatMap(patient => {
      const notices: string[] = [];
      if (patient.nurseForm?.editRequest?.status === 'pending') {
        notices.push(
          `Nursing form edit request · ${patient.name} (${patient.uhid || patient.id}) · ${patient.nurseForm.editRequest.reason}`
        );
      }
      if (patient.technicianForm?.editRequest?.status === 'pending') {
        notices.push(
          `Technician form edit request · ${patient.name} (${patient.uhid || patient.id}) · ${patient.technicianForm.editRequest.reason}`
        );
      }
      return notices;
    });
  });

  readonly backendConnected = signal(false);
  readonly backendStatus = signal<'connecting' | 'connected' | 'offline'>('connecting');

  private toastTimer?: ReturnType<typeof setTimeout>;
  private countdownTimer?: ReturnType<typeof setInterval>;
  private syncTimer?: ReturnType<typeof setTimeout>;
  private hydratingFromBackend = false;
  private backendReady = false;
  private lastSyncedJson = '';
  private lastClinicalRaw = '';

  constructor() {
    this.seedInitialState();
    this.restoreDeepLinkIfLoggedIn();
    void this.initBackend();

    effect(() => {
      const records = this.clinicalRecords();
      try {
        this.lastClinicalRaw = JSON.stringify(records);
      } catch {
        // Ignore serialization check failure
      }
      saveLocal('tsr-clinical-chain-v2', records);
    });
    effect(() => saveLocal('tsr-fleet-v3', this.storedMachines()));
    effect(() => saveLocal('tsr-audit-v3', this.logs()));
    effect(() => saveLocal('tsr-bookings-v3', this.bookings()));
    effect(() => saveLocal('tsr-evidence-v3', this.evidence()));
    effect(() => saveLocal('tsr-cleared-v3', this.cleared()));
    effect(() => saveLocal('tsr-intakes-v3', this.intakes()));
    effect(() => saveLocal('tsr-patient-language-v1', this.patientLanguage()));
    effect(() => saveLocal('tsr-nurse-attention-v1', this.attention()));
    effect(() => saveLocal('tsr-query-identity-v1', this.queryIdentity()));
    effect(() => saveLocal('tsr-users-v1', this.users()));
    effect(() => saveLocal('tsr-machine-access-requests-v1', this.accessRequests()));
    effect(() => saveLocal('tsr-staff-queries-v1', this.queries()));
    effect(() => saveLocal('tsr-patient-reports-1024', this.patientReports()));
    effect(() => saveLocal('tsr-weekly-cleaning-v1', this.weeklyCleaning()));

    effect(() => {
      const snapshot = this.buildBackendPayload();
      if (this.hydratingFromBackend || !this.backendReady) return;
      this.scheduleBackendSync(snapshot);
    });

    effect(() => {
      const m4Status = this.machines()[3]?.status;
      if (this.countdownTimer) {
        clearInterval(this.countdownTimer);
        this.countdownTimer = undefined;
      }
      if (m4Status === 'IN-SESSION') {
        this.countdownTimer = setInterval(() => {
          this.remaining.update(s => Math.max(0, s - 1));
        }, 1000);
      }
    });
    this.checkSaturdayEveningAutoLock();
  }

  private buildBackendPayload() {
    const evEntries = Object.entries(this.evidence()).map(([k, v]) => [String(k), v]);
    return {
      clinicalRecords: this.clinicalRecords(),
      machines: this.storedMachines(),
      bookings: this.bookings(),
      evidence: Object.fromEntries(evEntries),
      logs: this.logs(),
      users: this.users(),
      queries: this.queries(),
      accessRequests: this.accessRequests(),
      patientReports: this.patientReports(),
      attention: this.attention(),
      cleared: this.cleared(),
      intakes: this.intakes(),
      weeklyCleaning: this.weeklyCleaning(),
    };
  }

  private async initBackend(): Promise<void> {
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data?.seeded) {
        this.hydratingFromBackend = true;
        try {
          if (Array.isArray(data.clinicalRecords)) {
            this.clinicalRecords.set(normalizeClinicalRecords(data.clinicalRecords));
          }
          if (Array.isArray(data.machines) && data.machines.length) {
            this.storedMachines.set(
              data.machines.map((m: Machine) => {
                const defaults = defaultMachineStaff(m.id);
                return {
                  ...m,
                  pool: m.id > 27 ? m.pool : categoryForMachine(m.id).key,
                  technician: m.technician || defaults.technician,
                  nurse: m.nurse || defaults.nurse,
                  pgDoctor: m.pgDoctor || defaults.pgDoctor,
                  jrDoctor: m.jrDoctor || defaults.jrDoctor,
                };
              })
            );
          }
          if (Array.isArray(data.bookings)) this.bookings.set(data.bookings);
          if (data.evidence && typeof data.evidence === 'object') {
            const mapped: Record<number, Evidence> = {};
            for (const [k, v] of Object.entries(data.evidence)) {
              const id = Number(k);
              if (Number.isFinite(id) && v) mapped[id] = v as Evidence;
            }
            this.evidence.set(mapped);
          }
          if (Array.isArray(data.logs)) this.logs.set(data.logs);
          if (Array.isArray(data.users) && data.users.length) this.users.set(data.users);
          if (Array.isArray(data.queries)) this.queries.set(data.queries);
          if (Array.isArray(data.accessRequests)) this.accessRequests.set(data.accessRequests);
          if (Array.isArray(data.patientReports)) this.patientReports.set(data.patientReports);
          if (Array.isArray(data.attention)) this.attention.set(data.attention);
          if (Array.isArray(data.cleared)) this.cleared.set(data.cleared);
          if (Array.isArray(data.intakes)) this.intakes.set(data.intakes);
          if (data.weeklyCleaning && typeof data.weeklyCleaning === 'object') {
            this.weeklyCleaning.set({
              ...DEFAULT_WEEKLY_CLEANING_STATE,
              ...data.weeklyCleaning,
              config: {
                ...DEFAULT_WEEKLY_CLEANING_STATE.config,
                ...(data.weeklyCleaning.config || {}),
              },
            });
          }
        } finally {
          this.hydratingFromBackend = false;
        }
        this.checkSaturdayEveningAutoLock();
        this.lastSyncedJson = JSON.stringify(this.buildBackendPayload());
      } else {
        const seedPayload = this.buildBackendPayload();
        const seedRes = await fetch('/api/bootstrap/seed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(seedPayload),
        });
        if (!seedRes.ok) throw new Error(`Seed HTTP ${seedRes.status}`);
        this.lastSyncedJson = JSON.stringify(seedPayload);
      }
      this.backendReady = true;
      this.backendConnected.set(true);
      this.backendStatus.set('connected');
    } catch {
      this.backendConnected.set(false);
      this.backendStatus.set('offline');
    }
  }

  private scheduleBackendSync(snapshot: ReturnType<DialysisStateService['buildBackendPayload']>): void {
    const serialized = JSON.stringify(snapshot);
    if (serialized === this.lastSyncedJson) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(async () => {
      try {
        const res = await fetch('/api/state/sync', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: serialized,
        });
        if (res.ok) {
          this.lastSyncedJson = serialized;
          this.backendConnected.set(true);
          this.backendStatus.set('connected');
        }
      } catch {
        this.backendStatus.set('offline');
      }
    }, 150);
  }

  async authenticateWithBackend(
    loginId: string,
    password: string
  ): Promise<{ ok: boolean; role?: Role; message?: string; offline?: boolean }> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return { ok: false, message: data?.message || 'Invalid credentials.' };
      }
      return { ok: true, role: data.role as Role };
    } catch {
      return { ok: false, offline: true };
    }
  }

  private seedInitialState(): void {
    const techInit = loadLocal('tsr-technician-call-first-v1', false);
    if (!techInit) {
      this.storedMachines.update(curr => curr.map(m => (m.id === 4 ? { ...m, status: 'READY' } : m)));
      this.evidence.update(curr => {
        const next = { ...curr };
        delete next[4];
        return next;
      });
      this.patientCalled.set(false);
      this.remaining.set(14280);
      saveLocal('tsr-technician-call-first-v1', true);
    }

    const verSeeded = loadLocal('tsr-verification-seed-v1', false);
    if (!verSeeded) {
      this.storedMachines.update(curr =>
        curr.map(m => ([2, 8].includes(m.id) ? { ...m, status: 'PENDING VERIFICATION' } : m))
      );
      saveLocal('tsr-verification-seed-v1', true);
    }
  }

  pt(english: string, tamilText: string): string {
    return this.tamil() ? tamilText : english;
  }

  patientNavLabel(label: string): string {
    const map: Record<string, string> = {
      'My Passport': this.pt('My Passport', 'என் பாஸ்போர்ட்'),
      'Scheduled Dialysis': this.pt('Scheduled Dialysis', 'திட்டமிட்ட டயாலிசிஸ்'),
      'Pending Test': this.pt('Pending Test', 'நிலுவை பரிசோதனைகள்'),
      History: this.pt('History', 'சிகிச்சை வரலாறு'),
    };
    return map[label] || label;
  }

  showToast(msg: string): void {
    this.toast.set(msg);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (msg) {
      this.toastTimer = setTimeout(() => this.toast.set(''), 4500);
    }
  }

  login(r: Role): void {
    this.role.set(r);
    saveLocal('tsr-active-session-role-v1', r);
    this.view.set(NAVIGATION[r][0][0]);
    this.pool.set('All');
    this.search.set('');
    this.modal.set('');
    this.drawer.set(false);
    this.notificationsOpen.set(false);
    this.profileInitialTab.set(0);
  }

  logout(): void {
    this.role.set(null);
    saveLocal('tsr-active-session-role-v1', null);
    this.modal.set('');
    this.drawer.set(false);
    this.notificationsOpen.set(false);
    this.showToast('');
    this.cleaningComplaintOpen.set(false);
    this.profileRecord.set(null);
    this.profileInitialTab.set(0);
    this.historyMachineId.set(null);
  }

  private restoreDeepLinkIfLoggedIn(): void {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const patientKey = params.get('patient') || params.get('uhid') || '';
    const tabParam = params.get('tab') || '';
    const viewParam = params.get('view') || '';
    if (!patientKey || tabParam !== 'vitals') return;

    const sessionRole = loadLocal<Role | null>('tsr-active-session-role-v1', null);
    if (!sessionRole || !NAVIGATION[sessionRole]) return;

    this.role.set(sessionRole);
    const targetView = NAVIGATION[sessionRole].some(([label]) => label === viewParam)
      ? viewParam
      : NAVIGATION[sessionRole][0][0];
    this.view.set(targetView);
    this.profileInitialTab.set(1);
    this.openClinicalPatientByKey(patientKey);
  }

  syncClinicalFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem('tsr-clinical-chain-v2');
      if (!raw || raw === this.lastClinicalRaw) return;
      const parsed = JSON.parse(raw) as ClinicalRecord[];
      if (!Array.isArray(parsed)) return;
      this.lastClinicalRaw = raw;
      this.clinicalRecords.set(normalizeClinicalRecords(parsed));
    } catch {
      // Ignore storage read/parse error
    }
  }

  go(v: string): void {
    this.view.set(v);
    this.search.set('');
    this.drawer.set(false);
    this.notificationsOpen.set(false);
    this.historyMachineId.set(null);
  }

  addLog(action: string, detail: string): void {
    const r = this.role();
    const userCode = r ? `${r.slice(0, 3).toUpperCase()}-001` : 'SYS-001';
    this.logs.update(a => [{ time: new Date().toLocaleTimeString('en-GB'), user: userCode, action, detail }, ...a]);
  }

  updateMachineStatus(id: number, next: Status): boolean {
    const current = this.machines().find(m => m.id === id);
    if (['READY', 'IN-SESSION'].includes(next) && current?.wcLocked) {
      this.showToast('Blocked by Weekly Cleaning (WC). Requires completion & Quality verification for all machines.');
      return false;
    }
    if (['READY', 'IN-SESSION'].includes(next) && current?.adminLocked) {
      this.showToast('Admin lock must be released first.');
      return false;
    }
    if (
      ['READY', 'IN-SESSION'].includes(next) &&
      this.queries().some(q => q.cleaning?.machineId === id && ['Awaiting correction', 'Resubmitted'].includes(q.cleaning.status))
    ) {
      this.showToast('Cleaning complaint unresolved. Doctor verification is required.');
      return false;
    }
    this.storedMachines.update(a =>
      a.map(m =>
        m.id === id
          ? {
              ...m,
              status: next,
              cleaningRequired: next === 'HOLD' || next === 'PENDING VERIFICATION',
              lockReason: next === 'HOLD' ? 'Dialysis completed. Awaiting cleaning submission and Doctor approval.' : undefined,
            }
          : m
      )
    );
    this.addLog('Machine status updated', `HD-${String(id).padStart(2, '0')} → ${machineStatusLabel(next)}`);
    return true;
  }

  updateClinical(record: ClinicalRecord): void {
    const currentRole = this.role();
    if (currentRole === 'Quality') return;
    this.clinicalRecords.update(curr => {
      const existing = curr.find(p => p.id === record.id);
      let safeRecord = record;
      if (currentRole !== 'Doctor' && existing?.doctorForm?.status === 'submitted') {
        safeRecord = { ...safeRecord, doctorForm: existing.doctorForm };
      }
      if (currentRole !== 'Doctor' && existing?.technicianForm?.status === 'submitted') {
        safeRecord = { ...safeRecord, technicianForm: existing.technicianForm };
      }
      safeRecord = {
        ...safeRecord,
        prescribedMedications:
          currentRole === 'Doctor'
            ? normalizePrescribedMedications(safeRecord.prescribedMedications)
            : normalizePrescribedMedications(existing?.prescribedMedications),
      };
      return existing
        ? curr.map(p => (p.id === safeRecord.id ? safeRecord : p))
        : [...curr, safeRecord];
    });
    if (record.status === 'Pending Schedule') {
      this.cleared.update(curr => [...new Set([...curr, record.name])]);
    }
  }

  private toIsoDateInput(raw?: string): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }

  private sortHcvChronology(rows: DoctorHcvChronologyRow[]): DoctorHcvChronologyRow[] {
    return [...rows].sort((a, b) => {
      if (a.specimenDate && b.specimenDate) return a.specimenDate.localeCompare(b.specimenDate);
      if (a.specimenDate) return -1;
      if (b.specimenDate) return 1;
      return 0;
    });
  }

  private mergeHcvChronology(
    existingRows: DoctorHcvChronologyRow[],
    incomingRows: DoctorHcvChronologyRow[]
  ): DoctorHcvChronologyRow[] {
    const merged: DoctorHcvChronologyRow[] = existingRows.map(r => ({ ...r }));
    const seen = new Set(
      merged.map(r =>
        r.id ||
        `${r.source}|${r.specimenDate}|${r.antiHcvAssayResult}|${r.rnaResultIuMlLod}|${r.labReportId}`.toLowerCase()
      )
    );
    for (const row of incomingRows) {
      const key = (
        row.id ||
        `${row.source}|${row.specimenDate}|${row.antiHcvAssayResult}|${row.rnaResultIuMlLod}|${row.labReportId}`
      ).toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push({ ...row });
      }
    }
    return this.sortHcvChronology(merged);
  }

  fetchHisLisByUhid(uhidInput: string, currentPatient?: ClinicalRecord): DoctorHisLisSnapshot {
    const uhid = uhidInput.trim();
    if (!uhid) {
      return { uhid: '', found: false, hisFields: [], sessionFields: [], lisFields: [], hcvRecords: [] };
    }
    const q = uhid.toLowerCase();
    const fromStore = this.clinicalRecords().find(
      r => (r.uhid || r.id).toLowerCase() === q || r.id.toLowerCase() === q
    );
    const matchesCurrent =
      currentPatient &&
      ((currentPatient.uhid || currentPatient.id).toLowerCase() === q || currentPatient.id.toLowerCase() === q);
    const record = fromStore || (matchesCurrent ? currentPatient : undefined);
    const prof = PATIENT_PROFILES.find(p => p.uhid.toLowerCase() === q);
    const adm = INPATIENT_ADMISSIONS.find(a => a.uhid.toLowerCase() === q || a.id.toLowerCase() === q);

    if (!record && !prof && !adm) {
      return { uhid, found: false, hisFields: [], sessionFields: [], lisFields: [], hcvRecords: [] };
    }

    const resolvedUhid = record?.uhid || prof?.uhid || adm?.uhid || record?.id || uhid;
    const patientName = record?.name || prof?.name || adm?.name || '';
    const booking = this.bookings().find(b => b.patient === patientName) || null;
    const hdMatch = /HD-(\d+)/i.exec(record?.schedule || record?.sessionId || '');
    const machine = booking
      ? this.machines().find(m => m.id === booking.machine) || null
      : hdMatch
        ? this.machines().find(m => m.id === Number(hdMatch[1])) || null
        : null;
    const staff = machine
      ? {
          technician: machine.technician || defaultMachineStaff(machine.id).technician,
          nurse: machine.nurse || defaultMachineStaff(machine.id).nurse,
          pgDoctor: machine.pgDoctor || defaultMachineStaff(machine.id).pgDoctor,
          jrDoctor: machine.jrDoctor || defaultMachineStaff(machine.id).jrDoctor,
        }
      : null;

    const age = record?.age || prof?.age || adm?.age || 0;
    const sex = record?.sex || prof?.sex || adm?.sex || '';
    const blood = record?.blood || prof?.blood || adm?.blood || '';
    const demoParts = [
      age > 0 ? `${age} yrs` : '',
      sex && sex !== 'Not recorded' ? sex : '',
      blood && blood !== 'Not recorded' ? blood : '',
    ].filter(Boolean);

    const rawPhone = [record?.phone, prof?.phone].find(v => v && v !== 'Not recorded' && v !== 'Not provided') || '';
    const rawAddr = record?.address?.trim() || '';
    const contactStr = [rawPhone, rawAddr].filter(Boolean).join(' · ');

    const isIp = record?.pathway === 'IP' || record?.id.startsWith('IP-') || Boolean(adm);
    const uhidDisplay = isIp
      ? `UHID ${resolvedUhid} · IPID ${adm?.id || record?.id}`
      : `UHID ${resolvedUhid}`;

    const padId = machine ? String(machine.id).padStart(2, '0') : '';
    const shiftStation = machine
      ? `${booking?.shift || (record?.schedule ? 'Scheduled' : 'Assigned')} · HD-${padId} (Bay ${machine.bay})`
      : adm
        ? `${adm.ward} · ${adm.bed}`
        : record?.schedule
          ? machinePoolText(record.schedule)
          : '';

    const req = record ? requiredClinicalReports(record) : [];
    const pendingCount = record ? pendingClinical(record) : 0;
    const pendingNames = record ? req.filter(t => !record.uploads[t]?.data) : [];

    const hcvScreening =
      record?.screening?.['Anti-HCV'] && record.screening['Anti-HCV'] !== 'Pending'
        ? record.screening['Anti-HCV']
        : record?.pool?.includes('HCV')
          ? 'Positive'
          : record?.pool
            ? 'Negative'
            : prof?.pool === 'HCV'
              ? 'Reactive'
              : prof?.pool
                ? 'Non-reactive'
                : '';
    const hbvScreening =
      record?.screening?.['HBsAg'] && record.screening['HBsAg'] !== 'Pending'
        ? record.screening['HBsAg']
        : record?.pool?.includes('HBV')
          ? 'Positive'
          : record?.pool
            ? 'Negative'
            : prof?.pool === 'HBV'
              ? 'Positive'
              : prof?.pool
                ? 'Negative'
                : '';
    const hivScreening =
      record?.screening?.['HIV'] && record.screening['HIV'] !== 'Pending'
        ? record.screening['HIV']
        : record?.pool
          ? 'Negative'
          : prof
            ? 'Non-reactive'
            : '';

    const hbVal = prof?.hb ? `${prof.hb.toFixed(1)} g/dL` : '';
    const kVal = prof?.potassium ? `${prof.potassium.toFixed(1)} mEq/L` : '';
    const labOrderStatus = !record
      ? ''
      : req.length === 0
        ? ''
        : pendingCount === 0
          ? `All ${req.length} reports verified`
          : `${pendingCount} pending (${pendingNames.join(', ')})`;

    const hcvRows: DoctorHcvChronologyRow[] = [];

    if (record?.uploads) {
      for (const [testName, upload] of Object.entries(record.uploads)) {
        if (!testName.toLowerCase().includes('hcv')) continue;
        const specDate = this.toIsoDateInput(record.reportsSubmittedAt || record.requestedAt || record.clearedAt);
        const reportId = upload.orderId ? `ORD-${upload.orderId}` : upload.name;
        const isRna = testName.toLowerCase().includes('rna') || testName.toLowerCase().includes('pcr');
        hcvRows.push({
          id: `lis-upload-${resolvedUhid}-${testName}-${reportId}`.toLowerCase(),
          specimenDate: specDate,
          antiHcvAssayResult: hcvScreening ? `${testName} · ${hcvScreening}` : testName,
          rnaResultIuMlLod: isRna && hcvScreening ? (hcvScreening === 'Positive' || hcvScreening === 'Reactive' ? 'Detected' : 'Not detected') : '',
          alt: '',
          labReportId: reportId,
          source: 'LIS',
        });
      }
    }

    if (resolvedUhid === '2563-1024') {
      for (const rep of this.patientReports()) {
        if (!rep.test.toLowerCase().includes('hcv')) continue;
        const specDate = this.toIsoDateInput(rep.uploaded);
        const reportId = rep.orderId ? `ORD-${rep.orderId}` : rep.id;
        hcvRows.push({
          id: `lis-report-${resolvedUhid}-${rep.id}`.toLowerCase(),
          specimenDate: specDate,
          antiHcvAssayResult: hcvScreening ? `${rep.test} · ${hcvScreening}` : rep.test,
          rnaResultIuMlLod: '',
          alt: '',
          labReportId: reportId,
          source: 'LIS',
        });
      }
    }

    if (hcvRows.length === 0 && (hcvScreening || prof?.last)) {
      const specDate = this.toIsoDateInput(record?.clearedAt || prof?.last);
      const rnaStatus =
        hcvScreening === 'Positive' || hcvScreening === 'Reactive'
          ? 'Detected'
          : hcvScreening === 'Negative' || hcvScreening === 'Non-reactive'
            ? 'Not detected'
            : '';
      if (hcvScreening) {
        hcvRows.push({
          id: `lis-screen-${resolvedUhid}-${specDate || 'baseline'}-${hcvScreening}`.toLowerCase(),
          specimenDate: specDate,
          antiHcvAssayResult: `Anti-HCV Screening · ${hcvScreening}`,
          rnaResultIuMlLod: rnaStatus,
          alt: '',
          labReportId: record?.sessionId || (specDate ? `LIS-${resolvedUhid}-${specDate}` : ''),
          source: 'LIS',
        });
      }
    }

    return {
      uhid: resolvedUhid,
      found: true,
      hisFields: [
        { label: 'Patient Name', value: patientName },
        { label: 'UHID / IPID', value: uhidDisplay },
        { label: 'Age / Sex / Blood Group', value: demoParts.join(' · ') },
        { label: 'Mobile No. / Address', value: contactStr },
        { label: 'Nephrologist / Consultant', value: record?.doctor || adm?.doctor || '' },
        { label: 'Care Pathway / Ward', value: adm ? `IP · ${adm.ward} · ${adm.bed}` : record?.pathway || (prof ? 'OPD' : '') },
      ],
      sessionFields: [
        {
          label: 'Session ID / Date',
          value: record?.sessionId || (booking ? `${booking.id} (${booking.date})` : record?.schedule ? machinePoolText(record.schedule) : ''),
        },
        { label: 'Machine / Shift / Station', value: shiftStation },
        { label: 'Assigned Team (MO / Nurse / Tech)', value: staff ? `${staff.pgDoctor} · ${staff.nurse} · ${staff.technician}` : '' },
        { label: 'Primary Diagnosis (HIS)', value: record?.diagnosis || prof?.diagnosis || '' },
        {
          label: 'Vascular Access (HIS)',
          value: record?.access && record.access !== 'Not recorded' ? record.access : prof?.access || '',
        },
        { label: 'Isolation Pool', value: record?.pool ? machinePoolName(record.pool) : prof?.pool ? machinePoolName(prof.pool) : '' },
      ],
      lisFields: [
        { label: 'Anti-HCV Status', value: hcvScreening },
        { label: 'HBsAg Status', value: hbvScreening },
        { label: 'HIV Screening Status', value: hivScreening },
        { label: 'Haemoglobin (Hb)', value: hbVal },
        { label: 'Serum Potassium (K+)', value: kVal },
        { label: 'Lab Order Status', value: labOrderStatus },
      ],
      hcvRecords: this.sortHcvChronology(hcvRows),
    };
  }

  saveDoctorForm(
    patient: ClinicalRecord,
    nextForm: DoctorFormData
  ): { ok: boolean; record?: ClinicalRecord; message: string } {
    if (this.role() !== 'Doctor') {
      return { ok: false, message: 'Only a Doctor can save or submit the Doctor clinical form.' };
    }
    const existing = this.clinicalRecords().find(p => p.id === patient.id);
    if (existing?.doctorForm?.status === 'submitted') {
      return { ok: false, message: 'Doctor clinical form is already submitted and permanently locked.' };
    }

    const now = new Date().toISOString();
    const doctorId = this.queryIdentity().Doctor || 'DOC-003';
    const doctorName = this.queryPeople().find(p => p.id === doctorId)?.name || patient.doctor || 'Dr. Meera Raman';

    const existingLisRows = (existing?.doctorForm?.hcvChronology || []).filter(r => r.source === 'LIS');
    const lisSnapshot = this.fetchHisLisByUhid(nextForm.uhidFetched || patient.uhid || patient.id, patient);
    const preservedHcv = this.mergeHcvChronology(
      existingLisRows,
      this.mergeHcvChronology(lisSnapshot.hcvRecords, nextForm.hcvChronology || [])
    );

    const isSubmit = nextForm.status === 'submitted';
    const sanitizedForm: DoctorFormData = {
      ...nextForm,
      status: isSubmit ? 'submitted' : 'draft',
      lastSavedAt: now,
      submittedAt: isSubmit ? now : undefined,
      submittedBy: isSubmit ? `${doctorName} (Doctor)` : undefined,
      hcvChronology: preservedHcv,
    };

    const updatedRecord: ClinicalRecord = {
      ...(existing || patient),
      doctorForm: sanitizedForm,
    };

    this.clinicalRecords.update(curr =>
      curr.some(p => p.id === updatedRecord.id)
        ? curr.map(p => (p.id === updatedRecord.id ? updatedRecord : p))
        : [...curr, updatedRecord]
    );
    this.addLog(
      isSubmit ? 'Doctor clinical form submitted' : 'Doctor clinical form saved',
      `${updatedRecord.name} (${updatedRecord.uhid || updatedRecord.id})`
    );
    return {
      ok: true,
      record: updatedRecord,
      message: isSubmit ? 'Doctor clinical form submitted and permanently locked.' : 'Doctor clinical form saved.',
    };
  }

  fetchTechnicianAutoData(uhidInput: string, currentPatient?: ClinicalRecord): TechnicianAutoFetchSnapshot {
    const hisLis = this.fetchHisLisByUhid(uhidInput, currentPatient);
    const emptyTurnover: TechnicianTurnoverSnapshot = {
      machineAssetStation: '',
      afterUseCleaningLogId: '',
      internalDisinfectionCycleLogId: '',
      releaseStatus: '',
      holdReason: '',
      completedSessionId: '',
      externalDisinfectionTime: '',
      scheduledDeepCleanDueDate: '',
      verifierName: '',
      verifierSign: '',
      clearanceDateTime: '',
    };

    if (!hisLis.found) {
      return {
        hisLis,
        hbvCounsellingPerformedDate: '',
        previousCleaningLogSummary: '',
        turnover: emptyTurnover,
      };
    }

    const q = hisLis.uhid.toLowerCase();
    const record =
      this.clinicalRecords().find(r => (r.uhid || r.id).toLowerCase() === q || r.id.toLowerCase() === q) ||
      (currentPatient && ((currentPatient.uhid || currentPatient.id).toLowerCase() === q || currentPatient.id.toLowerCase() === q)
        ? currentPatient
        : undefined);
    const prof = PATIENT_PROFILES.find(p => p.uhid.toLowerCase() === q);

    // Row 3 AUTOFETCH: HBV immunisation / results counselling (Performed / date) from LIS/HIS
    const hbvVal = hisLis.lisFields.find(f => f.label === 'HBsAg Status')?.value || '';
    const hbvDate = this.toIsoDateInput(record?.reportsSubmittedAt || record?.clearedAt || prof?.last);
    const hbvCounsellingPerformedDate = hbvVal
      ? `HBsAg: ${hbvVal}${hbvDate ? ` · ${hbvDate}` : ''}`
      : '';

    const patientName = record?.name || prof?.name || '';
    const booking = this.bookings().find(b => b.patient === patientName) || null;
    const hdMatch = /HD-(\d+)/i.exec(record?.schedule || record?.sessionId || '');
    const hdShortMatch = /\bHD(\d+)\b/i.exec(record?.sessionId || '');
    const machineId = booking?.machine ?? (hdMatch ? Number(hdMatch[1]) : hdShortMatch ? Number(hdShortMatch[1]) : undefined);
    const machine = machineId ? this.machines().find(m => m.id === machineId) || null : null;

    if (!machine) {
      return {
        hisLis,
        hbvCounsellingPerformedDate,
        previousCleaningLogSummary: '',
        turnover: emptyTurnover,
      };
    }

    const ev = this.evidence()[machine.id];
    const matchedEv = ev && (!ev.sessionId || !record?.sessionId || ev.sessionId === record.sessionId) ? ev : undefined;
    const seed = VERIFICATION_SEEDS[machine.id];

    const linkedQueries = this.queries().filter(item => item.cleaning?.machineId === machine.id);
    const unresolvedComplaint = linkedQueries.find(
      item => item.cleaning && ['Awaiting correction', 'Resubmitted'].includes(item.cleaning.status)
    );
    const verifiedQuery = linkedQueries.find(item =>
      item.messages.some(m => m.cleaningAction === 'Verified & unlocked')
    );
    const verifiedMsg = verifiedQuery?.messages.slice().reverse().find(m => m.cleaningAction === 'Verified & unlocked');

    const padId = String(machine.id).padStart(2, '0');
    const machineAssetStation = `${machine.asset || `HD-${padId}-6TRV`} · Bay ${machine.bay}`;
    const afterUseCleaningLogId = matchedEv?.run || seed?.run || '';
    const internalCycle = matchedEv?.cycle || seed?.cycle || '';
    const internalDisinfectionCycleLogId = [internalCycle, afterUseCleaningLogId].filter(Boolean).join(' · ');

    const isHold =
      machine.adminLocked ||
      machine.status === 'HOLD' ||
      machine.status === 'PENDING VERIFICATION' ||
      Boolean(unresolvedComplaint);
    const releaseStatus: 'Cleared' | 'HOLD' | '' = isHold
      ? 'HOLD'
      : machine.status === 'READY' || machine.status === 'IN-SESSION'
        ? 'Cleared'
        : '';

    const holdReason = isHold
      ? machine.lockReason ||
        unresolvedComplaint?.messages.slice(-1)[0]?.body ||
        (machine.status === 'PENDING VERIFICATION'
          ? 'Cleaning submitted; awaiting Doctor verification & unlock.'
          : machine.cleaningRequired
            ? 'Dialysis completed. Cleaning evidence and Doctor approval required.'
            : machineStatusLabel(machine.status))
      : '';

    const completedSessionId =
      matchedEv?.sessionId ||
      (record?.status === 'Completed' ? record.sessionId || '' : '') ||
      seed?.session ||
      '';

    const externalDisinfectionTime = matchedEv?.submittedAt
      ? formatDateTimeDDMMYYYY(matchedEv.submittedAt)
      : seed?.time || '';

    const verifierName = verifiedMsg?.authorName || machine.technician || '';
    const verifierSign = verifiedMsg
      ? `${verifiedMsg.authorName} (${verifiedMsg.authorId})`
      : machine.technician
        ? `${machine.technician} · Auto-fetched`
        : '';
    const clearanceDateTime = verifiedMsg?.createdAt ? formatDateTimeDDMMYYYY(verifiedMsg.createdAt) : '';

    const previousCleaningLogSummary = [afterUseCleaningLogId, releaseStatus].filter(Boolean).join(' · ');

    return {
      hisLis,
      hbvCounsellingPerformedDate,
      previousCleaningLogSummary,
      turnover: {
        machineAssetStation,
        afterUseCleaningLogId,
        internalDisinfectionCycleLogId,
        releaseStatus,
        holdReason,
        completedSessionId,
        externalDisinfectionTime,
        scheduledDeepCleanDueDate: '',
        verifierName,
        verifierSign,
        clearanceDateTime,
      },
    };
  }

  saveTechnicianForm(
    patient: ClinicalRecord,
    nextForm: TechnicianFormData
  ): { ok: boolean; record?: ClinicalRecord; message: string } {
    if (this.role() !== 'Technician') {
      return { ok: false, message: 'Only a Technician can save or submit the Technician clinical form.' };
    }
    const existing = this.clinicalRecords().find(p => p.id === patient.id);
    if (existing?.technicianForm?.status === 'submitted') {
      return { ok: false, message: 'Technician clinical form is already submitted and permanently locked.' };
    }

    const now = new Date().toISOString();
    const techId = this.queryIdentity().Technician || 'TEC-008';
    const techName = this.queryPeople().find(p => p.id === techId)?.name || 'Arun Raj';

    const autoSnapshot = this.fetchTechnicianAutoData(nextForm.uhidFetched || patient.uhid || patient.id, patient);
    const preservedItems = (nextForm.itemChecks || []).map(row =>
      row.key === 'hbv_counselling' || row.performedDateAuto
        ? {
            ...row,
            performedDate: autoSnapshot.hbvCounsellingPerformedDate,
            performedDateAuto: true,
          }
        : { ...row }
    );

    const isSubmit = nextForm.status === 'submitted';
    const sanitizedForm: TechnicianFormData = {
      ...nextForm,
      status: isSubmit ? 'submitted' : 'draft',
      lastSavedAt: now,
      submittedAt: isSubmit ? now : undefined,
      submittedBy: isSubmit ? `${techName} (Technician)` : undefined,
      itemChecks: preservedItems,
      turnover: { ...autoSnapshot.turnover },
    };

    const updatedRecord: ClinicalRecord = {
      ...(existing || patient),
      technicianForm: sanitizedForm,
    };

    this.clinicalRecords.update(curr =>
      curr.some(p => p.id === updatedRecord.id)
        ? curr.map(p => (p.id === updatedRecord.id ? updatedRecord : p))
        : [...curr, updatedRecord]
    );
    this.addLog(
      isSubmit ? 'Technician clinical form submitted' : 'Technician clinical form saved',
      `${updatedRecord.name} (${updatedRecord.uhid || updatedRecord.id})`
    );
    return {
      ok: true,
      record: updatedRecord,
      message: isSubmit ? 'Technician clinical form submitted and permanently locked.' : 'Technician clinical form saved.',
    };
  }

  saveUnifiedFormPatch(
    patient: ClinicalRecord,
    patch: {
      nurseForm?: NurseFormData;
      doctorForm?: DoctorFormData;
      technicianForm?: TechnicianFormData;
      accessLocation?: string;
    },
    sectionTitle: string
  ): ClinicalRecord {
    const existing = this.clinicalRecords().find(p => p.id === patient.id) || patient;
    const now = new Date().toISOString();
    const currentRole = this.role();
    if (!currentRole || ['Quality', 'Admin', 'Patient'].includes(currentRole)) {
      return existing;
    }
    const role = currentRole || 'Staff';
    const actor = this.actorDisplay(role as Role);

    let nextDoctorForm = currentRole === 'Doctor' ? patch.doctorForm : undefined;
    if (nextDoctorForm) {
      const existingLisRows = (existing.doctorForm?.hcvChronology || []).filter(r => r.source === 'LIS');
      const lisSnapshot = this.fetchHisLisByUhid(nextDoctorForm.uhidFetched || existing.uhid || existing.id, existing);
      nextDoctorForm = {
        ...nextDoctorForm,
        lastSavedAt: now,
        doctorUpdatedBy: actor,
        doctorUpdatedAt: now,
        hcvChronology: this.mergeHcvChronology(
          existingLisRows,
          this.mergeHcvChronology(lisSnapshot.hcvRecords, nextDoctorForm.hcvChronology || [])
        ),
      };
    }

    let nextTechForm = currentRole === 'Technician' || (currentRole === 'Nurse' && sectionTitle.includes('E1'))
      ? patch.technicianForm
      : undefined;
    if (nextTechForm) {
      const autoSnapshot = this.fetchTechnicianAutoData(nextTechForm.uhidFetched || existing.uhid || existing.id, existing);
      nextTechForm = {
        ...nextTechForm,
        lastSavedAt: now,
        turnover: { ...autoSnapshot.turnover },
      };
    }

    const nextNurseForm = patch.nurseForm
      ? {
          ...patch.nurseForm,
          lastSavedAt: now,
        }
      : existing.nurseForm;

    const updated: ClinicalRecord = {
      ...existing,
      ...(patch.accessLocation !== undefined ? { accessLocation: patch.accessLocation } : {}),
      ...(nextNurseForm ? { nurseForm: nextNurseForm } : {}),
      ...(nextDoctorForm ? { doctorForm: nextDoctorForm } : {}),
      ...(nextTechForm ? { technicianForm: nextTechForm } : {}),
    };

    this.updateClinical(updated);
    this.addLog(`Saved ${sectionTitle}`, `${updated.name} (${updated.uhid || updated.id}) · ${actor}`);
    this.showToast(`${sectionTitle} saved (${actor}).`);
    return updated;
  }

  actorDisplay(role: Role | null): string {
    if (!role) return 'Staff';
    const id = this.queryIdentity()[role];
    const person = this.queryPeople().find(p => p.id === id && p.role === role) || this.queryPeople().find(p => p.role === role);
    if (person) return `${person.name} (${person.id})`;
    if (role === 'OPD') return 'Priya Srinivasan (OPD-014)';
    if (role === 'Admin') return 'Anitha Kumar (ADM-001)';
    if (role === 'Quality') return 'Dr. Kavya Nair (QLT-001)';
    return role;
  }

  reserveSlot(record: ClinicalRecord, booking: Booking): void {
    if (this.role() === 'Quality') return;
    const assignedShift = shiftCodeFromText(booking.shift) || record.assignedShift;
    this.updateClinical({
      ...record,
      assignedMachineId: booking.machine,
      assignedShift,
    });
    this.bookings.update(curr => [...curr, booking]);
    this.addLog('Dialysis slot reserved', booking.id);
    this.showToast(`Dialysis slot successfully confirmed for ${record.name}.`);
  }

  reviewMachine(id: number): void {
    this.selectedMachineId.set(id);
    this.inspections.set([]);
    const m = this.machines().find(item => item.id === id);
    const r = this.role();
    if (m?.status === 'HOLD' || m?.adminLocked) {
      this.modal.set('Machine lock reason');
    } else if (r === 'Doctor' || (r === 'Quality' && m?.status === 'PENDING VERIFICATION')) {
      this.modal.set('Cleaning verification');
    } else {
      this.modal.set('Machine history');
    }
  }

  openClinicalPatientByKey(key: string): void {
    const rec = this.clinicalRecords().find(p => p.id === key || p.uhid === key || p.name === key);
    if (rec) {
      this.profileRecord.set(rec);
      return;
    }
    const slot = TECHNICIAN_SLOTS.find(s => s.uhid === key || s.patient === key);
    if (slot) {
      const known = TECHNICIAN_CLINICAL_SEEDS.find(p => p.id === slot.uhid);
      if (known) this.profileRecord.set(known);
      return;
    }
    const sample = PATIENT_PROFILES.find(p => p.uhid === key || p.name === key);
    if (sample) {
      this.profileRecord.set({
        ...CLINICAL_SEEDS[0],
        id: sample.uhid,
        name: sample.name,
        age: sample.age || 0,
        sex: sample.sex || 'Not recorded',
        blood: sample.blood || 'Not recorded',
        phone: sample.phone || 'Not recorded',
        diagnosis: sample.diagnosis || '',
        doctor: '',
        prescribed: [],
        uploads: {},
        screening: {},
        pool: '',
        vitals: null,
        schedule: '',
        note: '',
        access: sample.access || 'Not recorded',
        status: 'New Consultation',
        criticalAlert: '',
        criticalAlertApplicable: false,
        complication: '',
      });
    }
  }

  openQueries(id = ''): void {
    const thread = this.queries().find(q => q.id === id);
    const r = this.role();
    if (thread && r) {
      const person = thread.recipientRole === r ? thread.recipientId : thread.senderId;
      this.queryIdentity.update(curr => ({ ...curr, [r]: person }));
      this.markQueryRead(id, person);
    }
    this.queryFocus.set(id);
    if (thread?.cleaning && r === 'Doctor') {
      this.selectedMachineId.set(thread.cleaning.machineId);
      this.inspections.set([]);
      this.view.set('Cleaning Verification');
      this.modal.set('Cleaning verification');
    } else {
      this.view.set('Queries');
    }
    this.drawer.set(false);
    this.notificationsOpen.set(false);
  }

  private roleNoticeKey(role: Role, text: string): string {
    return `${role}::${text}`;
  }

  isRoleNoticeRead(role: Role | null, text: string): boolean {
    return !!role && !!this.readRoleNotices()[this.roleNoticeKey(role, text)];
  }

  markRoleNoticeRead(role: Role | null, text: string): void {
    if (!role || !text) return;
    const key = this.roleNoticeKey(role, text);
    if (this.readRoleNotices()[key]) return;
    this.readRoleNotices.update(curr => ({ ...curr, [key]: true }));
  }

  markAllRoleNoticesRead(role: Role | null, texts: string[]): void {
    if (!role) return;
    this.readRoleNotices.update(curr => {
      const next = { ...curr };
      for (const text of texts) {
        if (text) next[this.roleNoticeKey(role, text)] = true;
      }
      return next;
    });
    this.markRoleQueriesRead();
  }

  markQueryRead(id: string, person: string): void {
    this.queries.update(curr =>
      curr.map(q => (q.id === id ? { ...q, readBy: { ...q.readBy, [person]: q.messages.length } } : q))
    );
  }

  markRoleQueriesRead(): void {
    const r = this.role();
    if (!r) return;
    this.queries.update(curr =>
      curr.map(q => {
        const person = q.recipientRole === r ? q.recipientId : q.senderRole === r ? q.senderId : '';
        return person ? { ...q, readBy: { ...q.readBy, [person]: q.messages.length } } : q;
      })
    );
  }

  private persistCleaningQueries(next: StaffQuery[]): boolean {
    if (!saveLocal('tsr-staff-queries-v1', next)) {
      this.showToast('Browser storage is full or unavailable. Nothing was submitted; please free storage and retry.');
      return false;
    }
    this.queries.set(next);
    return true;
  }

  raiseCleaningQuery(comment: string): boolean {
    const cleaner = this.selectedCleaner();
    const sel = this.selectedMachineId();
    const selMachine = this.selectedMachine();
    if (this.role() !== 'Doctor' || !cleaner || !comment.trim()) return false;
    if (
      this.linkedCleaningQueries().some(
        q => q.cleaning && ['Awaiting correction', 'Resubmitted'].includes(q.cleaning.status)
      )
    ) {
      this.showToast('Reply in the existing cleaning complaint below.');
      return false;
    }
    const doctor =
      this.queryPeople().find(p => p.id === (this.queryIdentity().Doctor || 'DOC-003')) ||
      this.queryPeople().find(p => p.role === 'Doctor');
    if (!doctor) return false;
    const now = new Date().toISOString();
    const message: QueryMessage = {
      id: crypto.randomUUID(),
      authorId: doctor.id,
      authorName: doctor.name,
      authorRole: 'Doctor',
      body: comment.trim(),
      createdAt: now,
      cleaningAction: 'Complaint raised',
    };
    const query: StaffQuery = {
      id: crypto.randomUUID(),
      subject: `Cleaning complaint · HD-${String(sel).padStart(2, '0')}`,
      senderId: doctor.id,
      senderName: doctor.name,
      senderRole: 'Doctor',
      recipientId: cleaner.id,
      recipientName: cleaner.name,
      recipientRole: 'Technician',
      messages: [message],
      readBy: { [doctor.id]: 1, [cleaner.id]: 0 },
      cleaning: { machineId: sel, bay: selMachine.bay, status: 'Awaiting correction' },
    };
    if (!this.persistCleaningQueries([query, ...this.queries()])) return false;
    this.storedMachines.update(curr => curr.map(m => (m.id === sel ? { ...m, status: 'HOLD' } : m)));
    this.inspections.set([]);
    this.cleaningComplaintOpen.set(false);
    this.addLog('Cleaning complaint sent to cleaner', `HD-${sel} · ${cleaner.name}`);
    this.showToast(`Complaint sent to ${cleaner.name}. Machine remains locked.`);
    return true;
  }

  cleaningQueryAction(
    id: string,
    actorId: string,
    action: CleaningQueryAction,
    comment: string,
    photos: CleaningQueryPhoto[]
  ): boolean {
    const q = this.queries().find(query => query.id === id);
    if (!q?.cleaning || !comment.trim()) return false;
    const r = this.role();
    const technician = r === 'Technician' && actorId === q.recipientId;
    const doctor = r === 'Doctor' && actorId === q.senderId;
    let status = q.cleaning.status;

    if (action === 'Resubmitted' && technician && status === 'Awaiting correction' && photos.length > 0) status = 'Resubmitted';
    else if (action === 'Resubmission revoked' && technician && status === 'Resubmitted') status = 'Awaiting correction';
    else if (action === 'Revoked by technician' && technician && status === 'Awaiting correction') status = 'Awaiting correction';
    else if (action === 'Returned for correction' && doctor && status === 'Resubmitted') status = 'Awaiting correction';
    else if (action === 'Complaint revoked' && doctor && ['Awaiting correction', 'Resubmitted'].includes(status)) status = 'Revoked';
    else if (!(action === 'Comment' && doctor && ['Awaiting correction', 'Resubmitted'].includes(status))) {
      this.showToast('This action is unavailable. A new resubmission requires clear photographs and a comment.');
      return false;
    }

    const message: QueryMessage = {
      id: crypto.randomUUID(),
      authorId: actorId,
      authorName: technician ? q.recipientName : q.senderName,
      authorRole: technician ? 'Technician' : 'Doctor',
      body: comment.trim(),
      createdAt: new Date().toISOString(),
      photos,
      cleaningAction: action,
    };
    const next = this.queries().map(query =>
      query.id === id
        ? {
            ...query,
            cleaning: { ...query.cleaning!, status },
            messages: [...query.messages, message],
            readBy: { ...query.readBy, [actorId]: query.messages.length + 1 },
          }
        : query
    );
    if (!this.persistCleaningQueries(next)) return false;

    const otherBlocked = next.some(
      query => query.cleaning?.machineId === q.cleaning!.machineId && query.cleaning.status === 'Awaiting correction'
    );
    this.storedMachines.update(curr =>
      curr.map(m => (m.id === q.cleaning!.machineId ? { ...m, status: otherBlocked ? 'HOLD' : 'PENDING VERIFICATION' } : m))
    );
    this.inspections.set([]);
    this.addLog(`Cleaning query: ${action}`, `HD-${q.cleaning.machineId} · ${comment.trim()}`);
    this.showToast(
      action === 'Resubmitted'
        ? 'Photos and comment resubmitted. Doctor notified; machine remains locked.'
        : action === 'Resubmission revoked' || action === 'Revoked by technician'
          ? 'Revoked with your comment. Doctor notified; machine remains LOCKED.'
          : 'Comment sent and cleaning review updated.'
    );
    return true;
  }

  verifyCleaningMachine(): void {
    const sel = this.selectedMachineId();
    const selMachine = this.selectedMachine();
    if (
      this.role() !== 'Doctor' ||
      selMachine.adminLocked ||
      selMachine.wcLocked ||
      this.cleaningUnlockBlocked() ||
      selMachine.status !== 'PENDING VERIFICATION' ||
      this.inspections().length !== 2 ||
      !this.generatedUnlockSession()
    ) {
      return;
    }
    const next = this.queries().map(q => {
      if (
        q.cleaning?.machineId !== sel ||
        !['Resubmitted', 'Revoked'].includes(q.cleaning.status) ||
        q.messages[q.messages.length - 1].cleaningAction === 'Verified & unlocked'
      ) {
        return q;
      }
      const message: QueryMessage = {
        id: crypto.randomUUID(),
        authorId: q.senderId,
        authorName: q.senderName,
        authorRole: 'Doctor',
        body: 'Cleaning evidence reviewed, physical checks completed, and machine unlock authorized.',
        createdAt: new Date().toISOString(),
        cleaningAction: 'Verified & unlocked',
      };
      return {
        ...q,
        cleaning: { ...q.cleaning, status: q.cleaning.status === 'Revoked' ? ('Revoked' as const) : ('Verified' as const) },
        messages: [...q.messages, message],
        readBy: { ...q.readBy, [q.senderId]: q.messages.length + 1 },
      };
    });
    if (!this.persistCleaningQueries(next)) return;
    this.storedMachines.update(curr =>
      curr.map(m => (m.id === sel ? { ...m, status: 'READY', cleaningRequired: false, lockReason: undefined } : m))
    );
    this.addLog('Cleaning verified and machine unlocked', `HD-${sel}`);
    this.modal.set('');
    this.showToast('Cleaning verified. Machine unlocked and READY.');
  }

  releaseSelectedLock(): void {
    const sel = this.selectedMachineId();
    const selMachine = this.selectedMachine();
    if (this.role() !== 'Admin' || selMachine.status !== 'HOLD' || this.cleaningUnlockBlocked()) return;
    if (selMachine.wcLocked) {
      this.showToast('Machine is blocked by Weekly Cleaning (WC). Quality verification of all WC machines is required.');
      return;
    }
    this.storedMachines.update(curr => curr.map(m => (m.id === sel ? releaseAdminMachineLock(m) : m)));
    this.addLog('Admin machine lock released', `HD-${sel} · ${this.selectedLockReason()}`);
    this.modal.set('');
    this.showToast(
      selMachine.cleaningRequired
        ? 'Admin lock released. Machine remains locked until cleaning is submitted and approved.'
        : 'Machine unlocked by Admin.'
    );
  }

  private todayIso(date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  resolveWcTargetMachineIds(config: WeeklyCleaningConfig): number[] {
    const list = this.storedMachines();
    if (config.scope === 'Group') {
      const groupSet = new Set(config.targetGroups || []);
      return list
        .filter(m => {
          const key = categoryForPool(m.pool).key;
          const label = key === 'pos' ? 'Positive' : key === 'bridge' ? 'Bridge' : 'Negative';
          return groupSet.has(label);
        })
        .map(m => m.id);
    }
    if (config.scope === 'Specific') {
      const idSet = new Set(config.targetMachineIds || []);
      return list.filter(m => idSet.has(m.id)).map(m => m.id);
    }
    return list.map(m => m.id);
  }

  checkSaturdayEveningAutoLock(now = new Date()): void {
    const wc = this.weeklyCleaning();
    if (!wc.config.autoSaturdayEveningLock || wc.activeRun?.active) return;
    const lockHour = Number.isFinite(wc.config.saturdayLockHour) ? wc.config.saturdayLockHour : 18;
    const day = now.getDay();
    let saturdayKey = '';
    if (day === 6 && now.getHours() >= lockHour) {
      saturdayKey = this.todayIso(now);
    } else if (day === 0) {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      saturdayKey = this.todayIso(yesterday);
    }
    if (!saturdayKey || wc.lastAutoSaturdayDate === saturdayKey) return;
    const alreadyDoneForSaturday = (wc.historyRuns || []).some(
      run => run.reason === 'Scheduled Saturday Evening Lock' && run.id.includes(saturdayKey)
    );
    if (alreadyDoneForSaturday) return;
    this.startWeeklyCleaningRun('Scheduled Saturday Evening Lock', 'System Scheduler (SAT-AUTO)', saturdayKey);
  }

  updateWeeklyCleaningConfig(patch: Partial<WeeklyCleaningConfig>): void {
    if (this.role() !== 'Quality') return;
    this.weeklyCleaning.update(curr => ({
      ...curr,
      config: { ...curr.config, ...patch },
    }));
    this.addLog('Weekly cleaning settings updated', `Scope: ${this.weeklyCleaning().config.scope}`);
    this.showToast('Weekly cleaning settings saved.');
  }

  declareWeeklyCleaning(forceAll = false): boolean {
    if (this.role() !== 'Quality') {
      this.showToast('Only Quality can declare Weekly Cleaning (WC).');
      return false;
    }
    const wc = this.weeklyCleaning();
    const targetIds = forceAll ? this.storedMachines().map(m => m.id) : this.resolveWcTargetMachineIds(wc.config);
    if (!targetIds.length) {
      this.showToast('Select at least one machine or pool group before declaring Weekly Cleaning.');
      return false;
    }
    this.startWeeklyCleaningRun('Declared by Quality', 'Quality Team (QLT-001)', undefined, targetIds);
    return true;
  }

  private startWeeklyCleaningRun(
    reason: WeeklyCleaningRun['reason'],
    declaredBy: string,
    saturdayKey?: string,
    explicitTargets?: number[]
  ): void {
    const wc = this.weeklyCleaning();
    const targetMachineIds = explicitTargets?.length
      ? explicitTargets
      : this.resolveWcTargetMachineIds(wc.config);
    if (!targetMachineIds.length) return;
    const targetSet = new Set(targetMachineIds);
    const today = this.todayIso();
    const runId = `WC-${saturdayKey || today}-${String(Date.now()).slice(-4)}`;

    this.storedMachines.update(curr =>
      curr.map(m =>
        targetSet.has(m.id)
          ? {
              ...m,
              preWcStatus: m.wcLocked ? m.preWcStatus || 'READY' : m.status,
              wcLocked: true,
              status: 'HOLD',
              cleaningRequired: true,
              lockReason:
                reason === 'Scheduled Saturday Evening Lock'
                  ? 'Saturday evening Weekly Cleaning (WC) lock. Locked until completed & Quality verified.'
                  : 'Weekly Cleaning (WC) declared by Quality. Locked until all targeted machines are verified.',
            }
          : m
      )
    );

    const run: WeeklyCleaningRun = {
      id: runId,
      active: true,
      reason,
      declaredBy,
      declaredAt: formatDateTimeDDMMYYYY(new Date(), true),
      targetMachineIds,
      submissions: {},
      verifications: {},
    };

    this.weeklyCleaning.update(curr => ({
      ...curr,
      activeRun: run,
      lastAutoSaturdayDate: saturdayKey || curr.lastAutoSaturdayDate,
    }));
    this.addLog(`Weekly Cleaning (WC) started (${reason})`, `${targetMachineIds.length} machine(s) blocked (${runId})`);
    this.showToast(`Weekly Cleaning (WC) active: ${targetMachineIds.length} machine(s) blocked until all are verified.`);
  }

  submitWeeklyCleaning(
    machineId: number,
    notes: string,
    photos?: WeeklyCleaningPhoto[] | string
  ): boolean {
    if (!['Technician', 'Quality'].includes(this.role() || '')) {
      this.showToast('Only Technician can submit machine weekly cleaning.');
      return false;
    }
    const wc = this.weeklyCleaning();
    const run = wc.activeRun;
    if (!run?.active || !run.targetMachineIds.includes(machineId)) {
      this.showToast('Machine is not part of an active Weekly Cleaning run.');
      return false;
    }
    const normalizedPhotos: WeeklyCleaningPhoto[] =
      typeof photos === 'string'
        ? photos
          ? [{ label: 'Weekly Cleaning Photo', data: photos }]
          : []
        : (photos || []).filter(item => Boolean(item?.data));
    if (this.role() === 'Technician' && !normalizedPhotos.length) {
      this.showToast(`Please upload at least one cleaning photo for HD-${String(machineId).padStart(2, '0')}.`);
      return false;
    }
    const actor = this.role() === 'Technician' ? this.actorDisplay('Technician') : this.actorDisplay('Quality');
    const cleanNotes = notes.trim() || `${wc.config.disinfectantCycle} (${wc.config.contactMinutes} min) completed.`;
    const nextRun: WeeklyCleaningRun = {
      ...run,
      submissions: {
        ...run.submissions,
        [machineId]: {
          machineId,
          submittedBy: actor,
          submittedAt: formatDateTimeDDMMYYYY(new Date(), true),
          cycle: wc.config.disinfectantCycle,
          notes: cleanNotes,
          photo: normalizedPhotos[0]?.data,
          photos: normalizedPhotos,
        },
      },
    };
    this.weeklyCleaning.update(curr => ({ ...curr, activeRun: nextRun }));
    this.addLog(
      'Weekly cleaning submitted',
      `HD-${String(machineId).padStart(2, '0')} · ${run.id} · ${normalizedPhotos.length} photo(s)`
    );
    this.showToast(
      `Weekly cleaning submitted for HD-${String(machineId).padStart(2, '0')} (${normalizedPhotos.length} photo(s)). Forwarded to Quality.`
    );
    return true;
  }

  verifyWeeklyCleaningMachine(machineId: number): boolean {
    if (this.role() !== 'Quality') {
      this.showToast('Only Quality can verify Weekly Cleaning (WC).');
      return false;
    }
    const run = this.weeklyCleaning().activeRun;
    if (!run?.active || !run.targetMachineIds.includes(machineId)) return false;
    if (!run.submissions[machineId]) {
      this.showToast(`Technician weekly cleaning submission required first for HD-${String(machineId).padStart(2, '0')}.`);
      return false;
    }

    const updatedVerifications = {
      ...run.verifications,
      [machineId]: {
        machineId,
        verifiedBy: this.actorDisplay('Quality'),
        verifiedAt: formatDateTimeDDMMYYYY(new Date(), true),
      },
    };
    const verifiedCount = run.targetMachineIds.filter(id => Boolean(updatedVerifications[id])).length;
    const totalCount = run.targetMachineIds.length;
    const allVerified = verifiedCount === totalCount;

    if (!allVerified) {
      this.weeklyCleaning.update(curr => ({
        ...curr,
        activeRun: { ...run, verifications: updatedVerifications },
      }));
      this.addLog(
        'Weekly cleaning machine verified by Quality',
        `HD-${String(machineId).padStart(2, '0')} (${verifiedCount}/${totalCount})`
      );
      this.showToast(
        `HD-${String(machineId).padStart(2, '0')} WC verified (${verifiedCount}/${totalCount}). Machines remain locked until all ${totalCount} are verified.`
      );
      return true;
    }

    const finishedRun: WeeklyCleaningRun = {
      ...run,
      active: false,
      completedAt: formatDateTimeDDMMYYYY(new Date(), true),
      verifications: updatedVerifications,
    };
    const targetSet = new Set(run.targetMachineIds);

    this.storedMachines.update(curr =>
      curr.map(m =>
        targetSet.has(m.id)
          ? {
              ...m,
              wcLocked: false,
              cleaningRequired: false,
              lockReason: m.adminLocked ? m.lockReason : undefined,
              status: m.adminLocked
                ? 'HOLD'
                : m.preWcStatus && m.preWcStatus !== 'HOLD' && m.preWcStatus !== 'PENDING VERIFICATION'
                  ? m.preWcStatus
                  : 'READY',
              preWcStatus: undefined,
            }
          : m
      )
    );
    this.weeklyCleaning.update(curr => ({
      ...curr,
      activeRun: null,
      historyRuns: [finishedRun, ...(curr.historyRuns || [])].slice(0, 20),
    }));
    this.addLog('Weekly Cleaning (WC) completed & unlocked', `${run.id} · All ${totalCount} machines verified by Quality`);
    this.showToast(`All ${totalCount} machines WC verified by Quality. Fleet unlocked and READY!`);
    return true;
  }

  approveMachineMaintenance(machineId: number, notes?: string): boolean {
    if (this.role() !== 'Admin') {
      this.showToast('Only Admin can approve machine maintenance.');
      return false;
    }
    const today = this.todayIso();
    const target = this.storedMachines().find(m => m.id === machineId);
    if (!target) return false;
    const summary = machineMaintenanceSummary(target, today);
    const cycle = target.maintenanceCycle || summary.cycle;
    const nextDueDate = addMaintenanceCycleToIso(today, cycle);
    const cleanNotes = notes?.trim() || 'Scheduled preventive maintenance completed & approved by Admin.';

    this.storedMachines.update(curr =>
      curr.map(m =>
        m.id === machineId
          ? {
              ...m,
              maintenanceLastDate: today,
              maintenanceCycle: cycle,
              maintenanceNextDueDate: nextDueDate,
              maintenanceApprovedBy: 'Admin (ADM-001)',
              maintenanceApprovedAt: formatDateTimeDDMMYYYY(new Date(), false),
              maintenanceNotes: cleanNotes,
              status: m.status === 'MAINTENANCE' && !m.adminLocked && !m.wcLocked ? 'READY' : m.status,
            }
          : m
      )
    );
    this.addLog(
      'Machine maintenance approved by Admin',
      `HD-${String(machineId).padStart(2, '0')} · Next due ${formatDateDDMMYYYY(nextDueDate)}`
    );
    this.showToast(`Maintenance approved for HD-${String(machineId).padStart(2, '0')}. Next due ${formatDateDDMMYYYY(nextDueDate)}.`);
    return true;
  }

  addMachine(machine: {
    id: number;
    bay: string;
    pool: string;
    status: Status;
    maintenanceLastDate?: string;
    maintenanceCycle?: MaintenanceCycle;
  }): void {
    const today = this.todayIso();
    const lastDate = machine.maintenanceLastDate || today;
    const cycle = machine.maintenanceCycle || '3 months';
    const nextDueDate = addMaintenanceCycleToIso(lastDate, cycle);
    const staff = defaultMachineStaff(machine.id);
    const newMachine: Machine = {
      id: machine.id,
      bay: machine.bay,
      pool: machine.pool,
      status: machine.status,
      maintenanceLastDate: lastDate,
      maintenanceCycle: cycle,
      maintenanceNextDueDate: nextDueDate,
      ...staff,
    };
    this.storedMachines.update(curr => [...curr, newMachine]);
    this.addLog(
      'Machine created',
      `HD-${String(machine.id).padStart(2, '0')} (${machine.bay}) · Maint. cycle ${cycle}, due ${formatDateDDMMYYYY(nextDueDate)}`
    );
    this.showToast(`Machine HD-${String(machine.id).padStart(2, '0')} added. Next maintenance due ${formatDateDDMMYYYY(nextDueDate)}.`);
  }

  exportLogs(): void {
    downloadBrandedExcel({
      filename: 'dialysis-activity-logs.xlsx',
      sheetName: 'Activity Logs',
      title: 'DIALYSIS SAFETY CHAIN - SYSTEM ACTIVITY & AUDIT LOGS',
      subtitle: `Generated: ${formatDateTimeDDMMYYYY(new Date(), true)} | Entries: ${this.logs().length}`,
      headers: ['Timestamp', 'User / Employee ID', 'Action', 'Details'],
      rows: this.logs().map(l => [l.time, l.user, machineStatusText(l.action), machineStatusText(l.detail)]),
    });
    this.showToast('Downloaded dialysis-activity-logs.xlsx');
  }

  addPatientReport(report: PatientReport): boolean {
    const next = [report, ...this.patientReports().filter(item => !(item.test === report.test && item.sessionId === report.sessionId))];
    if (!saveLocal('tsr-patient-reports-1024', next)) return false;
    this.patientReports.set(next);
    return true;
  }

  updatePatientReportOrderId(reportId: string, orderId: string): boolean {
    const next = this.patientReports().map(item => (item.id === reportId ? { ...item, orderId } : item));
    if (!saveLocal('tsr-patient-reports-1024', next)) return false;
    this.patientReports.set(next);
    return true;
  }
}
