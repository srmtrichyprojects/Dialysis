import { Component, ElementRef, HostListener, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AttendanceDeviationRow,
  BTN_CLS,
  Booking,
  CLINICAL_SHIFTS,
  CapaLinkageRow,
  ClinicalRecord,
  ComplicationEscalationRow,
  DEFAULT_DISCHARGE_CRITERIA_SPECS,
  DischargeCriterionRow,
  DoctorComplicationRecordRow,
  DoctorFormData,
  DoctorPrescriptionChangeRow,
  DoctorShiftCode,
  E1_COUNSELLING_ROWS,
  E1_RESPONSIBLE_STAFF_BY_KEY,
  GREEN_CLS,
  INPATIENT_ADMISSIONS,
  INPUT_CLS,
  IntradialyticObservationRow,
  Machine,
  MedicationAdminRow,
  NurseFormData,
  OutsideDialysisRow,
  PANEL_CLS,
  PRIMARY_CLS,
  Role,
  TechnicianFormData,
  TechnicianPreUseCheckRow,
  defaultMachineStaff,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  isDialysisFinishedPhase,
  TOGGLE_BTN_ACTIVE_CLS,
  TOGGLE_BTN_IDLE_CLS,
  TOGGLE_GROUP_CLS,
  isIntradialyticSectionOpen,
  isPostDialyticSectionOpen,
  machinePoolName,
} from '../../models/dialysis.models';
import { DialysisStateService } from '../../services/dialysis-state.service';
import { CaseSheetA1A2FieldsComponent, createDefaultNurseForm } from '../shared/case-sheet-a1a2-fields.component';
import { ICON_ADD_BTN_CLS, ICON_REMOVE_BTN_CLS } from '../shared/form-step-helpers';
import { IconComponent } from '../shared/icon.component';
import { downloadCaseSheetPdf, downloadDailyHdRecordPdf } from '../../utils/form-pdf-export';

export type WorkspaceDocument = 'casesheet' | 'daily';
export type RoleFilterMode = 'All' | 'OPD' | 'Nurse' | 'Doctor' | 'Technician';
export type WorkspaceSectionId =
  | 'cs_header'
  | 'cs_a1a2'
  | 'cs_a3a5'
  | 'cs_a6a8'
  | 'cs_e1'
  | 'cs_e2'
  | 'cs_e3'
  | 'daily_header'
  | 'daily_pre'
  | 'daily_tech_equip'
  | 'daily_preuse'
  | 'daily_intradialytic'
  | 'daily_post'
  | 'daily_turnover';

interface WorkspaceSectionMeta {
  id: WorkspaceSectionId;
  doc: WorkspaceDocument;
  num: number;
  shortTitle: string;
  title: string;
  ownerLabel: string;
  roles: RoleFilterMode[];
}

const WORKSPACE_SECTIONS: WorkspaceSectionMeta[] = [
  { id: 'cs_header', doc: 'casesheet', num: 1, shortTitle: 'Header & Care Team', title: 'Case Sheet Header & Enrolled Care Team', ownerLabel: 'Auto-fetched', roles: [] },
  { id: 'cs_a1a2', doc: 'casesheet', num: 2, shortTitle: 'A1–A2 · Enrollment & Baseline', title: 'A1–A2 · Identification, Enrollment & Baseline Profile', ownerLabel: 'OPD / Nurse', roles: ['OPD', 'Nurse'] },
  { id: 'cs_a3a5', doc: 'casesheet', num: 3, shortTitle: 'A3–A5 · History & Vascular Access', title: 'A3–A5 · Dialysis History, Exposure, Vascular Access & Complications', ownerLabel: 'Doctor', roles: ['Doctor'] },
  { id: 'cs_a6a8', doc: 'casesheet', num: 4, shortTitle: 'A6–A8 & D3 · Prescription & Viral Plan', title: 'A6–A8 & D3 · Standing Prescription, Modifications, HCV Chronology & Viral Control', ownerLabel: 'Doctor', roles: ['Doctor'] },
  { id: 'cs_e1', doc: 'casesheet', num: 5, shortTitle: 'E1 · Care & Counselling', title: 'E1 · Patient Care, Attendance & Counselling', ownerLabel: 'Nurse', roles: ['Nurse'] },
  { id: 'cs_e2', doc: 'casesheet', num: 6, shortTitle: 'E2 · Missed Dialysis Deviations', title: 'E2 · Missed Dialysis & Scheduled Treatment Deviations', ownerLabel: 'Doctor', roles: ['Doctor'] },
  { id: 'cs_e3', doc: 'casesheet', num: 7, shortTitle: 'E3 · CAPA & Auto Sign-Off', title: 'E3 · CAPA Linkage & Medical / Infection-Control Sign-Off', ownerLabel: 'Nurse', roles: ['Nurse'] },
  { id: 'daily_header', doc: 'daily', num: 1, shortTitle: 'Session Header & Team', title: 'B1 · Session Header, Start/Finish Times & Personnel Assigned', ownerLabel: 'Auto-fetched', roles: [] },
  { id: 'daily_pre', doc: 'daily', num: 2, shortTitle: 'Pre-Dialysis Assessment', title: 'B1 · Pre-Dialysis Nursing Assessment', ownerLabel: 'Nurse', roles: ['Nurse'] },
  { id: 'daily_tech_equip', doc: 'daily', num: 3, shortTitle: 'Treatment & Equipment', title: 'B1 · Prescribed Treatment & Equipment by Technician', ownerLabel: 'Technician', roles: ['Technician'] },
  { id: 'daily_preuse', doc: 'daily', num: 4, shortTitle: 'Pre-Use Verification', title: 'B1 · Technical & Infection-Control Pre-Use Verification', ownerLabel: 'Technician', roles: ['Technician'] },
  { id: 'daily_intradialytic', doc: 'daily', num: 5, shortTitle: 'Intradialytic Form', title: 'B1 · Intradialytic Observations (Tech), Medications (Nurse) & Escalation (Nurse & Tech)', ownerLabel: 'Nurse & Technician', roles: ['Nurse', 'Technician'] },
  { id: 'daily_post', doc: 'daily', num: 6, shortTitle: 'Post-Dialytic & Discharge', title: 'B1 · Post-Dialytic Assessment, Discharge Criteria & Auto Sign-Off', ownerLabel: 'Nurse', roles: ['Nurse'] },
  { id: 'daily_turnover', doc: 'daily', num: 7, shortTitle: 'Machine Turnover Record', title: 'B1 · Machine Turnover — Linked Technical Record', ownerLabel: 'Auto-fetched (Technician Cleaning)', roles: [] },
];

const DEFAULT_PRE_USE_CHECKS: Omit<TechnicianPreUseCheckRow, 'result' | 'timeException'>[] = [
  { key: 'prev_cleaning_log', label: 'Machine previous CLEANING LOG ID / after-use clearance' },
  { key: 'internal_disinfection', label: 'Internal disinfection cycle completed; machine release valid' },
  { key: 'external_cleaning', label: 'External machine / station high-touch surface cleaning verified' },
  { key: 'self_test_alarms', label: 'Self-test / alarms / air detector / clamps / saline T-junction' },
  { key: 'circuit_assembly', label: 'Correct circuit assembly, priming and lines / connections' },
  { key: 'ro_water_dialysate', label: 'RO water/dialysate release, conductivity and temperature' },
  { key: 'access_asepsis', label: 'Access asepsis / cannulation operator competency verified' },
];

function createDefaultDoctorForm(patient: ClinicalRecord): DoctorFormData {
  const existing = patient.doctorForm;
  if (existing) {
    return {
      ...existing,
      assignedShift: [...(existing.assignedShift || [])],
      capaLinkage: existing.capaLinkage?.length ? existing.capaLinkage.map(r => ({ ...r })) : [{ reference: '', actionDueDate: '', owner: '', closureEvidence: '' }],
      complicationRecords: existing.complicationRecords?.length ? existing.complicationRecords.map(r => ({ ...r })) : [{ dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' }],
      prescriptionChanges: existing.prescriptionChanges?.length ? existing.prescriptionChanges.map(r => ({ ...r })) : [{ changeDateTime: '', parameter: '', indication: '', newOrder: '', authorizedPrescriberRegNo: '' }],
      hcvChronology: (existing.hcvChronology || []).map(r => ({ ...r })),
      hcvAcquisitionSummary: {
        lastAntiHcvNegDate: existing.hcvAcquisitionSummary?.lastAntiHcvNegDate || '',
        lastRnaNegDate: existing.hcvAcquisitionSummary?.lastRnaNegDate || '',
        firstAntibodyPosDate: existing.hcvAcquisitionSummary?.firstAntibodyPosDate || '',
        firstRnaDetectableDate: existing.hcvAcquisitionSummary?.firstRnaDetectableDate || '',
        repeatSampleReport: existing.hcvAcquisitionSummary?.repeatSampleReport || '',
        acquisitionIntervalAssessment: existing.hcvAcquisitionSummary?.acquisitionIntervalAssessment || '',
      },
      suspectedInfectionReferral: {
        triggerDateResultClinician: existing.suspectedInfectionReferral?.triggerDateResultClinician || '',
        patientInformedDateStaff: existing.suspectedInfectionReferral?.patientInformedDateStaff || '',
        hiccReferralIdDate: existing.suspectedInfectionReferral?.hiccReferralIdDate || '',
        externalExposureReviewDate: existing.suspectedInfectionReferral?.externalExposureReviewDate || '',
        sequencingRef: existing.suspectedInfectionReferral?.sequencingRef || '',
        attributionAssessment: existing.suspectedInfectionReferral?.attributionAssessment || '',
      },
      viralInterventions: {
        hbvVaccineDoses: existing.viralInterventions?.hbvVaccineDoses || '',
        hivTreatment: existing.viralInterventions?.hivTreatment || '',
        previousHcvTreatmentSvr12: existing.viralInterventions?.previousHcvTreatmentSvr12 || '',
      },
      specialInfectionControl: {
        specialistAdviceDate: existing.specialInfectionControl?.specialistAdviceDate || '',
        patientPlacement: existing.specialInfectionControl?.patientPlacement || '',
        reference: existing.specialInfectionControl?.reference || '',
        machineAllocationPlan: existing.specialInfectionControl?.machineAllocationPlan || '',
        hiccApproval: existing.specialInfectionControl?.hiccApproval || '',
        plannedReassessment: existing.specialInfectionControl?.plannedReassessment || '',
        approvalDate: existing.specialInfectionControl?.approvalDate || '',
        reviewDate: existing.specialInfectionControl?.reviewDate || '',
      },
    };
  }

  return {
    status: 'draft',
    uhidFetched: patient.uhid || patient.id,
    capaLinkage: [{ reference: '', actionDueDate: '', owner: '', closureEvidence: '' }],
    complicationRecords: [{ dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' }],
    prescriptionFirstIssued: '',
    reviewedDate: '',
    frequencyDays: '',
    nextHdDate: '',
    assignedShift: [],
    modality: '',
    membrane: '',
    dialyserSpecification: '',
    sessionDurationMin: '',
    qbQd: '',
    targetDryWeightUfPlan: '',
    dialysateComposition: '',
    dialysateTemperature: '',
    anticoagulationAgentDose: '',
    regularMedicinesDoseFrequency: '',
    prescriptionChanges: [{ changeDateTime: '', parameter: '', indication: '', newOrder: '', authorizedPrescriberRegNo: '' }],
    hcvChronology: [],
    hcvAcquisitionSummary: {
      lastAntiHcvNegDate: '',
      lastRnaNegDate: '',
      firstAntibodyPosDate: '',
      firstRnaDetectableDate: '',
      repeatSampleReport: '',
      acquisitionIntervalAssessment: '',
    },
    suspectedInfectionReferral: {
      triggerDateResultClinician: '',
      patientInformedDateStaff: '',
      hiccReferralIdDate: '',
      externalExposureReviewDate: '',
      sequencingRef: '',
      attributionAssessment: '',
    },
    viralInterventions: {
      hbvVaccineDoses: '',
      hivTreatment: '',
      previousHcvTreatmentSvr12: '',
    },
    specialInfectionControl: {
      specialistAdviceDate: '',
      patientPlacement: '',
      reference: '',
      machineAllocationPlan: '',
      hiccApproval: '',
      plannedReassessment: '',
      approvalDate: '',
      reviewDate: '',
    },
    d3ReviewDate: '',
    d3FindingsInfectionStatus: '',
    d3SpecificInstructionNextDue: '',
    d3SpecialistNameSignature: patient.doctor || 'Dr. Meera Raman',
  };
}

function createDefaultTechForm(patient: ClinicalRecord): TechnicianFormData {
  const existing = patient.technicianForm;
  if (existing) {
    return {
      ...existing,
      itemChecks: existing.itemChecks?.length
        ? existing.itemChecks.map(r => ({ ...r }))
        : E1_COUNSELLING_ROWS.map(s => ({ ...s, performedDate: '', responsibleStaffOutcome: E1_RESPONSIBLE_STAFF_BY_KEY[s.key] || '' })),
      preUseChecks: DEFAULT_PRE_USE_CHECKS.map(spec => {
        const match = existing.preUseChecks?.find(r => r.key === spec.key);
        return { key: spec.key, label: spec.label, result: match?.result || '', timeException: match?.timeException || '' };
      }),
    };
  }
  return {
    status: 'draft',
    uhidFetched: patient.uhid || patient.id,
    itemChecks: E1_COUNSELLING_ROWS.map(s => ({ ...s, performedDate: '', responsibleStaffOutcome: E1_RESPONSIBLE_STAFF_BY_KEY[s.key] || '' })),
    dialysisNo: '',
    dialyserId: '',
    dialysateK: '',
    dialysateNa: '',
    dialysateBicarbonate: '',
    ufGoal: '',
    heparinAgent: '',
    heparinOrder: '',
    heparinDose: '',
    dialyserSingleUse: true,
    dialysisDuration: '',
    qb: '',
    qd: '',
    acidConcentrateType: '',
    temp: '',
    conductivity: '',
    needleGauge: '',
    catheter: '',
    preUseChecks: DEFAULT_PRE_USE_CHECKS.map(spec => ({ ...spec, result: '', timeException: '' })),
  };
}

@Component({
  selector: 'app-patient-forms-workspace',
  standalone: true,
  imports: [FormsModule, IconComponent, CaseSheetA1A2FieldsComponent],
  template: `
    <div class="space-y-4">
      <!-- Clean Top Navigation Card -->
      <section [class]="panelCls + ' p-4 md:p-5'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-base font-semibold text-slate-900">Patient Clinical Forms</h3>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" [class]="btnCls + ' min-h-9 px-3 text-xs'" (click)="exportCaseSheetPdf()">
              <app-icon name="download" className="h-3.5 w-3.5" />
              Case Sheet PDF
            </button>
            <button type="button" [class]="btnCls + ' min-h-9 px-3 text-xs'" (click)="exportDailyHdPdf()">
              <app-icon name="download" className="h-3.5 w-3.5" />
              Daily HD PDF
            </button>
            <span class="rounded-full bg-[#f7edf0] px-3 py-1 text-xs font-semibold text-[#6B1D2F]">
              Step {{ activeStepNumber() }} of {{ filteredSections().length }}
            </span>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <!-- Form Document Segmented Toggle -->
          <div class="grid min-w-0 gap-1.5">
            <span class="text-xs font-semibold text-slate-600">Document</span>
            <div [class]="toggleGroupCls">
              <button
                type="button"
                (click)="selectDocument('casesheet')"
                [class]="activeDoc() === 'casesheet' ? toggleActiveCls : toggleIdleCls"
              >
                Case Sheet (A1–E3)
              </button>
              <button
                type="button"
                (click)="selectDocument('daily')"
                [class]="activeDoc() === 'daily' ? toggleActiveCls : toggleIdleCls"
              >
                Daily HD Record (B1)
              </button>
            </div>
          </div>

          <!-- Role Filter Dropdown -->
          <label class="flex w-full sm:w-44 min-w-0 flex-col justify-between gap-1.5 text-xs font-semibold text-slate-700">
            Form View
            <select
              aria-label="Filter clinical sections by role"
              [class]="selectControlCls + ' h-10! text-xs!'"
              [ngModel]="roleFilter()"
              (ngModelChange)="selectRoleFilter($event)"
            >
              @for (rf of roleFilters; track rf.key) {
                <option [ngValue]="rf.key">{{ rf.label }}</option>
              }
            </select>
          </label>

          <!-- Custom Section Dropdown with Lock / Edit / Eye Icons -->
          <div class="relative grid w-full sm:w-80 max-w-full min-w-0 gap-1.5" #sectionDropdownWrap>
            <span class="text-xs font-semibold text-slate-700">Section</span>
            @if (currentMeta(); as activeMeta) {
              <button
                type="button"
                aria-haspopup="listbox"
                [attr.aria-expanded]="sectionMenuOpen()"
                aria-label="Select clinical form section"
                (click)="toggleSectionMenu($event)"
                class="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[#c9b9c0] bg-white px-3 text-left text-xs font-medium text-slate-800 shadow-xs transition hover:border-[#a98995] focus-visible:border-[#6B1D2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2F]/20 cursor-pointer"
              >
                <span class="min-w-0 truncate">{{ activeMeta.num }}. {{ activeMeta.shortTitle }}</span>
                <span class="flex shrink-0 items-center gap-1.5">
                  <span
                    [title]="sectionAccessBadge(activeMeta.id)"
                    [attr.aria-label]="sectionAccessBadge(activeMeta.id)"
                    [class]="'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ' + sectionAccessPillTone(activeMeta.id)"
                  >
                    <app-icon [name]="sectionAccessIcon(activeMeta.id)" className="h-3.5 w-3.5" />
                    @if (sectionAccessHint(activeMeta.id); as hint) {
                      <span class="hidden sm:inline">{{ hint }}</span>
                    }
                  </span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0 text-[#6B1D2F] transition-transform" [class.rotate-180]="sectionMenuOpen()" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </button>
            }

            @if (sectionMenuOpen()) {
              <div
                role="listbox"
                aria-label="Clinical form sections"
                class="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 min-w-[270px] overflow-y-auto rounded-2xl border border-[#e6dce1] bg-white p-1.5 shadow-elevated"
              >
                @for (sec of filteredSections(); track sec.id) {
                  @let selected = sec.id === activeSection();
                  <button
                    type="button"
                    role="option"
                    [attr.aria-selected]="selected"
                    (click)="pickSectionFromMenu(sec.id)"
                    [class]="
                      'flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ' +
                      (selected ? 'bg-[#f7e7ed] font-semibold text-[#6B1D2F]' : 'text-slate-700 hover:bg-[#faf1f4] hover:text-[#411522]')
                    "
                  >
                    <span class="min-w-0 truncate">{{ sec.num }}. {{ sec.shortTitle }}</span>
                    <span class="flex shrink-0 items-center gap-2">
                      <span
                        [title]="sectionAccessBadge(sec.id)"
                        [attr.aria-label]="sectionAccessBadge(sec.id)"
                        [class]="'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ' + sectionAccessPillTone(sec.id)"
                      >
                        <app-icon [name]="sectionAccessIcon(sec.id)" className="h-3.5 w-3.5" />
                        @if (sectionAccessHint(sec.id); as hint) {
                          <span>{{ hint }}</span>
                        }
                      </span>
                      @if (selected) {
                        <app-icon name="check" className="h-4 w-4 text-[#6B1D2F]" />
                      }
                    </span>
                  </button>
                }
              </div>
            }
          </div>
        </div>

        @if (saveMessage()) {
          <p role="status" class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900">
            {{ saveMessage() }}
          </p>
        }
      </section>

      <!-- Active Section Panel -->
      @if (currentMeta(); as meta) {
        <section [class]="panelCls + ' overflow-hidden'">
          <header class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#f9f6f8] px-5 py-3.5">
            <div class="flex min-w-0 items-center gap-3">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6B1D2F] text-xs font-bold text-white">
                {{ meta.num }}
              </span>
              <div class="min-w-0">
                <h4 class="text-sm font-semibold text-slate-900 md:text-base">{{ meta.title }}</h4>
                <p class="text-xs text-slate-600">Owner: {{ meta.ownerLabel }}</p>
              </div>
            </div>
            <span
              [title]="sectionAccessBadge(meta.id)"
              [attr.aria-label]="sectionAccessBadge(meta.id)"
              [class]="
                'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold ' +
                (sectionAccessHint(meta.id) ? 'px-3 ' : 'w-9 ') +
                sectionAccessHeaderPillTone(meta.id)
              "
            >
              <app-icon [name]="sectionAccessIcon(meta.id)" className="h-4 w-4" />
              @if (sectionAccessHint(meta.id); as hint) {
                <span>{{ hint }}</span>
              }
            </span>
          </header>

          <div class="space-y-5 p-5">
            <!-- ==================== CASE SHEET: HEADER ==================== -->
            @if (activeSection() === 'cs_header') {
              <div [class]="subCardCls">
                <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Auto-Fetched Enrollment &amp; Team</h5>
                <div [class]="fieldGrid4Cls">
                  @for (item of caseHeaderSummary(); track item.label) {
                    <div [class]="labelCls">
                      <span>{{ item.label }}</span>
                      <div [class]="lockedDisplayCls">{{ item.value }}</div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- ==================== CASE SHEET: A1-A2 ==================== -->
            @if (activeSection() === 'cs_a1a2') {
              @let editA1 = canEditSection('cs_a1a2');
              <div class="space-y-5">
                <app-case-sheet-a1a2-fields
                  [data]="nurseForm()"
                  [editable]="editA1"
                  (patchChange)="patchNurseMany($event)"
                />

                @if (editA1) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('A1–A2 Identification & Baseline Profile', 'a1a2')">
                      Save A1–A2 Profile
                    </button>
                  </div>
                }
              </div>
            }

            <!-- ==================== CASE SHEET: A3-A5 ==================== -->
            @if (activeSection() === 'cs_a3a5') {
              @let editA3 = canEditSection('cs_a3a5');
              <div class="space-y-5">
                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">A3. Outside dialysis and transfer history</h5>
                    @if (editA3) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addOutsideDialysisRow()">
                        <app-icon name="plus" className="h-4 w-4" />
                      </button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[680px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Centre / location</th>
                          <th class="px-3 py-2.5">From–to dates</th>
                          <th class="px-3 py-2.5">Sessions</th>
                          <th class="px-3 py-2.5">Access</th>
                          <th class="px-3 py-2.5">Record available?</th>
                          @if (editA3) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().outsideDialysis; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.centre" (ngModelChange)="updateNurseTable('outsideDialysis', i, 'centre', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.dates" (ngModelChange)="updateNurseTable('outsideDialysis', i, 'dates', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.sessions" (ngModelChange)="updateNurseTable('outsideDialysis', i, 'sessions', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.access" (ngModelChange)="updateNurseTable('outsideDialysis', i, 'access', $event)" /></td>
                            <td class="p-2">
                              <select [disabled]="!editA3" [class]="cellCls" [ngModel]="row.recordAvailable" (ngModelChange)="updateNurseTable('outsideDialysis', i, 'recordAvailable', $event)">
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                                <option value="Pending">Pending</option>
                              </select>
                            </td>
                            @if (editA3) {
                              <td class="p-2 text-center">
                                <button type="button" [disabled]="nurseForm().outsideDialysis.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('outsideDialysis', i)">
                                  <app-icon name="minus" className="h-4 w-4" />
                                </button>
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h5 class="mb-2 text-sm font-semibold text-slate-900">A4. Blood-borne infection and healthcare exposure history</h5>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[640px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Exposure Category</th>
                          <th class="px-3 py-2.5">Date &amp; Facility details</th>
                          <th class="px-3 py-2.5">Source: Patient reports / Documents</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().exposureHistory; track row.category; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.category }}</td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.dateFacility" (ngModelChange)="updateNurseTable('exposureHistory', i, 'dateFacility', $event)" /></td>
                            <td class="p-2">
                              <select [disabled]="!editA3" [class]="cellCls" [ngModel]="row.source" (ngModelChange)="updateNurseTable('exposureHistory', i, 'source', $event)">
                                <option value="">Select</option>
                                <option value="Patient reports">Patient reports</option>
                                <option value="Documents">Documents</option>
                                <option value="None reported">None reported</option>
                              </select>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A5. Vascular Access Master</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">
                      Access type
                      <select [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().accessType" (ngModelChange)="patchNurse('accessType', $event)">
                        <option value="">Select access type</option>
                        <option value="AVF">AVF</option>
                        <option value="AVG">AVG</option>
                        <option value="Tunneled CVC">Tunneled CVC</option>
                        <option value="Non-Tunneled CVC">Non-Tunneled CVC</option>
                        <option value="TDC">TDC</option>
                        <option value="Permcath">Permcath</option>
                      </select>
                    </label>
                    <fieldset [class]="labelCls">
                      <legend class="mb-0.5 text-xs font-semibold text-slate-700">Access side</legend>
                      <div class="flex h-11 gap-2">
                        @for (side of accessSides; track side) {
                          <label [class]="'flex h-full flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm ' + (editA3 ? 'cursor-pointer ' : 'cursor-not-allowed opacity-75 ') + (nurseForm().accessSide === side ? 'border-[#6B1D2F] bg-[#fbf5f7] font-semibold text-[#6B1D2F]' : 'border-slate-200 bg-white')">
                            <input type="radio" name="csAccessSide" [disabled]="!editA3" [checked]="nurseForm().accessSide === side" (change)="patchNurse('accessSide', side)" class="accent-[#6B1D2F]" />
                            {{ side }}
                          </label>
                        }
                      </div>
                    </fieldset>
                    <label [class]="labelCls">
                      Anatomical site
                      <input [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().anatomicalSite" (ngModelChange)="patchNurse('anatomicalSite', $event)" />
                    </label>
                    <label [class]="labelCls + ' md:col-span-2 lg:col-span-3'">
                      Access location
                      <textarea rows="2" [disabled]="!editA3" [class]="areaCls" [ngModel]="nurseForm().accessLocation || ''" (ngModelChange)="patchNurse('accessLocation', $event)" placeholder="Comments on vascular access location..."></textarea>
                    </label>
                    <label [class]="labelCls">
                      Creation / insertion date
                      <input type="date" [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().accessCreationDate" (ngModelChange)="patchNurse('accessCreationDate', $event)" />
                    </label>
                    <label [class]="labelCls">
                      Last access assessment date
                      <input type="date" [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().lastAccessAssessmentDate" (ngModelChange)="patchNurse('lastAccessAssessmentDate', $event)" />
                    </label>
                    <label [class]="labelCls">
                      Thrill / bruit at AVF
                      <input [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().accessThrillBruit" (ngModelChange)="patchNurse('accessThrillBruit', $event)" />
                    </label>
                    <label [class]="labelCls + ' md:col-span-2 lg:col-span-3'">
                      Prior infections / Thrombosis / Interventions
                      <input [disabled]="!editA3" [class]="fieldCls" [ngModel]="nurseForm().priorAccessEvents" (ngModelChange)="patchNurse('priorAccessEvents', $event)" />
                    </label>
                  </div>
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">Date of Complication &amp; Details</h5>
                    @if (editA3) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addDocComplicationRow()">
                        <app-icon name="plus" className="h-4 w-4" />
                      </button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[640px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Date of Complication &amp; Details</th>
                          <th class="px-3 py-2.5">Access event / Complication / Intervention</th>
                          <th class="px-3 py-2.5">Treating Clinician / Outcome</th>
                          @if (editA3) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of doctorForm().complicationRecords; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.dateAndDetails" (ngModelChange)="updateDocTable('complicationRecords', i, 'dateAndDetails', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.accessEventIntervention" (ngModelChange)="updateDocTable('complicationRecords', i, 'accessEventIntervention', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editA3" [class]="cellCls" [ngModel]="row.clinicianOutcome" (ngModelChange)="updateDocTable('complicationRecords', i, 'clinicianOutcome', $event)" /></td>
                            @if (editA3) {
                              <td class="p-2 text-center">
                                <button type="button" [disabled]="doctorForm().complicationRecords.length <= 1" [class]="iconRemoveBtnCls" (click)="removeDocTableRow('complicationRecords', i)">
                                  <app-icon name="minus" className="h-4 w-4" />
                                </button>
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                @if (editA3) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveA3A5DoctorOnly()">Save A3–A5 &amp; Vascular Access</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== CASE SHEET: A6-A8, HCV CHRONOLOGY, REFERRAL & D3 ==================== -->
            @if (activeSection() === 'cs_a6a8') {
              @let editDoc = canEditSection('cs_a6a8');
              <div class="space-y-5">
                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A6. Standing Dialysis Schedule &amp; Equipment</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">Prescription first issued <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().prescriptionFirstIssued" (ngModelChange)="patchDoctor('prescriptionFirstIssued', $event)" /></label>
                    <label [class]="labelCls">Reviewed date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().reviewedDate" (ngModelChange)="patchDoctor('reviewedDate', $event)" /></label>
                    <label [class]="labelCls">
                      Frequency days
                      <input list="ws-freq-opts" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().frequencyDays" (ngModelChange)="patchDoctor('frequencyDays', $event)" placeholder="e.g. Alternate days (Mon / Wed / Fri)" />
                      <datalist id="ws-freq-opts">
                        <option value="Alternate days (Mon / Wed / Fri)"></option>
                        <option value="Alternate days (Tue / Thu / Sat)"></option>
                        <option value="Every 2 days"></option>
                        <option value="3 days/week"></option>
                        <option value="2 days/week"></option>
                      </datalist>
                    </label>
                    <label [class]="labelCls">Next scheduled dialysis date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().nextHdDate || ''" (ngModelChange)="patchDoctor('nextHdDate', $event)" /></label>
                    <fieldset [class]="labelCls">
                      <legend class="mb-0.5 text-xs font-semibold text-slate-700">Assigned shift (M / A / E)</legend>
                      <div class="flex h-11 gap-2">
                        @for (s of ['M', 'A', 'E']; track s) {
                          <label [class]="'flex h-full flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm ' + (editDoc ? 'cursor-pointer ' : 'cursor-not-allowed opacity-75 ') + (doctorForm().assignedShift.includes($any(s)) ? 'border-[#6B1D2F] bg-[#fbf5f7] font-semibold text-[#6B1D2F]' : 'border-slate-200 bg-white')">
                            <input type="checkbox" [disabled]="!editDoc" [checked]="doctorForm().assignedShift.includes($any(s))" (change)="toggleDocShift($any(s), $any($event.target).checked)" class="accent-[#6B1D2F]" />
                            {{ s }}
                          </label>
                        }
                      </div>
                    </fieldset>
                    <label [class]="labelCls">Modality <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().modality" (ngModelChange)="patchDoctor('modality', $event)" /></label>
                    <label [class]="labelCls">Membrane <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().membrane" (ngModelChange)="patchDoctor('membrane', $event)" /></label>
                    <label [class]="labelCls">Dialyser specification <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().dialyserSpecification" (ngModelChange)="patchDoctor('dialyserSpecification', $event)" /></label>
                    <label [class]="labelCls">Session duration (min) <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().sessionDurationMin" (ngModelChange)="patchDoctor('sessionDurationMin', $event)" /></label>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Dialysate, Flows &amp; Medications</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">Qb (mL/min) / Qd (mL/min) <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().qbQd" (ngModelChange)="patchDoctor('qbQd', $event)" /></label>
                    <label [class]="labelCls">Target dry weight / Usual UF plan <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().targetDryWeightUfPlan" (ngModelChange)="patchDoctor('targetDryWeightUfPlan', $event)" /></label>
                    <label [class]="labelCls">Dialysate Na / K / Ca / HCO₃ <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().dialysateComposition" (ngModelChange)="patchDoctor('dialysateComposition', $event)" /></label>
                    <label [class]="labelCls">Dialysate Temperature <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().dialysateTemperature" (ngModelChange)="patchDoctor('dialysateTemperature', $event)" /></label>
                    <label [class]="labelCls">Anticoagulation Agent and dose <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().anticoagulationAgentDose" (ngModelChange)="patchDoctor('anticoagulationAgentDose', $event)" /></label>
                    <label [class]="labelCls">Regular Medicines Dose &amp; Frequency <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().regularMedicinesDoseFrequency" (ngModelChange)="patchDoctor('regularMedicinesDoseFrequency', $event)" /></label>
                  </div>
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">Prescription Change / Modification Records</h5>
                    @if (editDoc) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addDocChangeRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[700px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Change Date/time</th>
                          <th class="px-3 py-2.5">Parameter</th>
                          <th class="px-3 py-2.5">Indication</th>
                          <th class="px-3 py-2.5">New order</th>
                          <th class="px-3 py-2.5">Authorized prescriber / reg no.</th>
                          @if (editDoc) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of doctorForm().prescriptionChanges; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editDoc" [class]="cellCls" [ngModel]="row.changeDateTime" (ngModelChange)="updateDocTable('prescriptionChanges', i, 'changeDateTime', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc" [class]="cellCls" [ngModel]="row.parameter" (ngModelChange)="updateDocTable('prescriptionChanges', i, 'parameter', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc" [class]="cellCls" [ngModel]="row.indication" (ngModelChange)="updateDocTable('prescriptionChanges', i, 'indication', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc" [class]="cellCls" [ngModel]="row.newOrder" (ngModelChange)="updateDocTable('prescriptionChanges', i, 'newOrder', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc" [class]="cellCls" [ngModel]="row.authorizedPrescriberRegNo" (ngModelChange)="updateDocTable('prescriptionChanges', i, 'authorizedPrescriberRegNo', $event)" /></td>
                            @if (editDoc) {
                              <td class="p-2 text-center">
                                <button type="button" [disabled]="doctorForm().prescriptionChanges.length <= 1" [class]="iconRemoveBtnCls" (click)="removeDocTableRow('prescriptionChanges', i)"><app-icon name="minus" className="h-4 w-4" /></button>
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">HCV chronology</h5>
                    @if (editDoc) {
                      <button type="button" [class]="iconAddBtnCls" title="Add HCV row" (click)="addHcvRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[660px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Specimen date</th>
                          <th class="px-3 py-2.5">Anti-HCV assay / result</th>
                          <th class="px-3 py-2.5">RNA: result / IU/mL / LoD</th>
                          <th class="px-3 py-2.5">ALT</th>
                          <th class="px-3 py-2.5">Lab report ID</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of doctorForm().hcvChronology; track row.id; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input type="date" [disabled]="!editDoc || row.source === 'LIS'" [class]="cellCls" [ngModel]="row.specimenDate" (ngModelChange)="updateHcvRow(i, 'specimenDate', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc || row.source === 'LIS'" [class]="cellCls" [ngModel]="row.antiHcvAssayResult" (ngModelChange)="updateHcvRow(i, 'antiHcvAssayResult', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc || row.source === 'LIS'" [class]="cellCls" [ngModel]="row.rnaResultIuMlLod" (ngModelChange)="updateHcvRow(i, 'rnaResultIuMlLod', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc || row.source === 'LIS'" [class]="cellCls" [ngModel]="row.alt" (ngModelChange)="updateHcvRow(i, 'alt', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editDoc || row.source === 'LIS'" [class]="cellCls" [ngModel]="row.labReportId" (ngModelChange)="updateHcvRow(i, 'labReportId', $event)" /></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                @if (doctorForm().hcvAcquisitionSummary; as acq) {
                  <div [class]="subCardCls">
                    <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">HCV Acquisition Interval Assessment</h5>
                    <div [class]="fieldGrid2Cls">
                      <label [class]="labelCls">Last confirmed anti-HCV negative date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.lastAntiHcvNegDate" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'lastAntiHcvNegDate', $event)" /></label>
                      <label [class]="labelCls">Last confirmed HCV RNA negative date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.lastRnaNegDate" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'lastRnaNegDate', $event)" /></label>
                      <label [class]="labelCls">First antibody positive date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.firstAntibodyPosDate" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'firstAntibodyPosDate', $event)" /></label>
                      <label [class]="labelCls">First confirmed RNA-detectable date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.firstRnaDetectableDate" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'firstRnaDetectableDate', $event)" /></label>
                      <label [class]="labelCls">Repeat sample / confirmation report <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.repeatSampleReport" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'repeatSampleReport', $event)" /></label>
                      <label [class]="labelCls">Assessment of possible acquisition interval <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="acq.acquisitionIntervalAssessment" (ngModelChange)="patchDocNested('hcvAcquisitionSummary', 'acquisitionIntervalAssessment', $event)" /></label>
                    </div>
                  </div>
                }

                @if (doctorForm().suspectedInfectionReferral; as ref) {
                  <div [class]="subCardCls">
                    <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Referral for Suspected Newly Detected Infection</h5>
                    <div [class]="fieldGrid2Cls">
                      <label [class]="labelCls">Trigger date / result / clinician informed <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.triggerDateResultClinician" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'triggerDateResultClinician', $event)" /></label>
                      <label [class]="labelCls">Patient informed date / staff <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.patientInformedDateStaff" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'patientInformedDateStaff', $event)" /></label>
                      <label [class]="labelCls">HICC referral ID / notification date <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.hiccReferralIdDate" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'hiccReferralIdDate', $event)" /></label>
                      <label [class]="labelCls">External exposure review date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.externalExposureReviewDate" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'externalExposureReviewDate', $event)" /></label>
                      <label [class]="labelCls">Sequencing reference (if available) <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.sequencingRef" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'sequencingRef', $event)" /></label>
                      <label [class]="labelCls">Attribution assessment / reviewer / date <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="ref.attributionAssessment" (ngModelChange)="patchDocNested('suspectedInfectionReferral', 'attributionAssessment', $event)" /></label>
                    </div>
                  </div>
                }

                @if (doctorForm().viralInterventions; as a7) {
                  <div [class]="subCardCls">
                    <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A7a. Intervention Done for Viral Infections</h5>
                    <div [class]="fieldGridCls">
                      <label [class]="labelCls">HBV vaccine doses / dates / response <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a7.hbvVaccineDoses" (ngModelChange)="patchDocNested('viralInterventions', 'hbvVaccineDoses', $event)" /></label>
                      <label [class]="labelCls">HIV treatment <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a7.hivTreatment" (ngModelChange)="patchDocNested('viralInterventions', 'hivTreatment', $event)" /></label>
                      <label [class]="labelCls">Previous HCV treatment / SVR12 &amp; date <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a7.previousHcvTreatmentSvr12" (ngModelChange)="patchDocNested('viralInterventions', 'previousHcvTreatmentSvr12', $event)" /></label>
                    </div>
                  </div>
                }

                @if (doctorForm().specialInfectionControl; as a8) {
                  <div [class]="subCardCls">
                    <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">A8. Special Infection-Control Instruction (Only if Authorised)</h5>
                    <div [class]="fieldGrid4Cls">
                      <label [class]="labelCls">Specialist advice date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.specialistAdviceDate" (ngModelChange)="patchDocNested('specialInfectionControl', 'specialistAdviceDate', $event)" /></label>
                      <label [class]="labelCls">Patient placement <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.patientPlacement" (ngModelChange)="patchDocNested('specialInfectionControl', 'patientPlacement', $event)" /></label>
                      <label [class]="labelCls">Reference <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.reference" (ngModelChange)="patchDocNested('specialInfectionControl', 'reference', $event)" /></label>
                      <label [class]="labelCls">Machine allocation plan <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.machineAllocationPlan" (ngModelChange)="patchDocNested('specialInfectionControl', 'machineAllocationPlan', $event)" /></label>
                      <label [class]="labelCls">HICC approval <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.hiccApproval" (ngModelChange)="patchDocNested('specialInfectionControl', 'hiccApproval', $event)" /></label>
                      <label [class]="labelCls">Planned reassessment <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.plannedReassessment" (ngModelChange)="patchDocNested('specialInfectionControl', 'plannedReassessment', $event)" /></label>
                      <label [class]="labelCls">Date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.approvalDate" (ngModelChange)="patchDocNested('specialInfectionControl', 'approvalDate', $event)" /></label>
                      <label [class]="labelCls">Review date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="a8.reviewDate" (ngModelChange)="patchDocNested('specialInfectionControl', 'reviewDate', $event)" /></label>
                    </div>
                  </div>
                }

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">D3. Infectious Disease / Infection-Control Specialist Advisory</h5>
                  <div [class]="fieldGrid2Cls">
                    <label [class]="labelCls">Review date <input type="date" [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().d3ReviewDate" (ngModelChange)="patchDoctor('d3ReviewDate', $event)" /></label>
                    <label [class]="labelCls">Specialist name / signature <input [disabled]="!editDoc" [class]="fieldCls" [ngModel]="doctorForm().d3SpecialistNameSignature" (ngModelChange)="patchDoctor('d3SpecialistNameSignature', $event)" /></label>
                    <label [class]="labelCls">Findings / assessed infection status <textarea rows="2" [disabled]="!editDoc" [class]="areaCls" [ngModel]="doctorForm().d3FindingsInfectionStatus" (ngModelChange)="patchDoctor('d3FindingsInfectionStatus', $event)"></textarea></label>
                    <label [class]="labelCls">Specific instruction and next due date <textarea rows="2" [disabled]="!editDoc" [class]="areaCls" [ngModel]="doctorForm().d3SpecificInstructionNextDue" (ngModelChange)="patchDoctor('d3SpecificInstructionNextDue', $event)"></textarea></label>
                  </div>
                </div>

                @if (editDoc) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveDoctorSections('A6–A8, HCV Chronology & D3 Advisory')">
                      Save Doctor Case Sheet Sections
                    </button>
                  </div>
                }
              </div>
            }

            <!-- ==================== CASE SHEET: E1 ==================== -->
            @if (activeSection() === 'cs_e1') {
              @let editE1 = canEditSection('cs_e1');
              <div class="space-y-4">
                <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table class="w-full min-w-[740px] text-left text-sm">
                    <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                      <tr>
                        <th class="px-3 py-2.5">Parameters</th>
                        <th class="px-3 py-2.5">Performed date</th>
                        <th class="px-3 py-2.5">Responsible staff</th>
                        <th class="px-3 py-2.5">Outcome</th>
                        <th class="px-3 py-2.5">Signature of the Staff</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of nurseForm().e1Checks || []; track row.key; let i = $index) {
                        <tr class="border-t border-slate-100">
                          <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.label }}</td>
                          <td class="p-2"><input type="date" [disabled]="!editE1" [class]="cellCls" [ngModel]="row.performedDate" (ngModelChange)="updateE1Row(i, 'performedDate', $event)" /></td>
                          <td class="p-2"><input [disabled]="!editE1" [class]="cellCls" [ngModel]="row.responsibleStaffOutcome" (ngModelChange)="updateE1Row(i, 'responsibleStaffOutcome', $event)" /></td>
                          <td class="p-2"><input [disabled]="!editE1" [class]="cellCls" [ngModel]="row.outcome || ''" (ngModelChange)="updateE1Row(i, 'outcome', $event)" placeholder="Outcome" /></td>
                          <td class="p-2"><input [disabled]="!editE1" [class]="cellCls" [ngModel]="row.signature || ''" (ngModelChange)="updateE1Row(i, 'signature', $event)" placeholder="Staff sign" /></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                @if (editE1) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('E1 Patient Care & Counselling', 'e1')">Save E1 Table</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== CASE SHEET: E2 ==================== -->
            @if (activeSection() === 'cs_e2') {
              @let editE2 = canEditSection('cs_e2');
              <div class="space-y-4">
                <div class="flex items-center justify-between">
                  <p class="text-xs text-slate-600">Every month — record &quot;Nil&quot; if no sessions were missed.</p>
                  @if (editE2) {
                    <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addDeviationRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                  }
                </div>
                <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table class="w-full min-w-[680px] text-left text-sm">
                    <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                      <tr>
                        <th class="px-3 py-2.5">Scheduled Date/Time</th>
                        <th class="px-3 py-2.5">Attendance / Actual Session</th>
                        <th class="px-3 py-2.5">Reason / Patient Contacted</th>
                        <th class="px-3 py-2.5">Medical Decision / New Date</th>
                        @if (editE2) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of nurseForm().attendanceDeviations; track $index; let i = $index) {
                        <tr class="border-t border-slate-100">
                          <td class="p-2"><input [disabled]="!editE2" [class]="cellCls" [ngModel]="row.scheduledDateTime" (ngModelChange)="updateNurseTable('attendanceDeviations', i, 'scheduledDateTime', $event)" /></td>
                          <td class="p-2"><input [disabled]="!editE2" [class]="cellCls" [ngModel]="row.attendanceSession" (ngModelChange)="updateNurseTable('attendanceDeviations', i, 'attendanceSession', $event)" /></td>
                          <td class="p-2"><input [disabled]="!editE2" [class]="cellCls" [ngModel]="row.reasonContacted" (ngModelChange)="updateNurseTable('attendanceDeviations', i, 'reasonContacted', $event)" /></td>
                          <td class="p-2"><input [disabled]="!editE2" [class]="cellCls" [ngModel]="row.medicalDecisionDate" (ngModelChange)="updateNurseTable('attendanceDeviations', i, 'medicalDecisionDate', $event)" /></td>
                          @if (editE2) {
                            <td class="p-2 text-center">
                              <button type="button" [disabled]="nurseForm().attendanceDeviations.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('attendanceDeviations', i)"><app-icon name="minus" className="h-4 w-4" /></button>
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                @if (editE2) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('E2 Missed Dialysis Deviations', 'e2')">Save E2 Deviations</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== CASE SHEET: E3 + SIGN-OFF ==================== -->
            @if (activeSection() === 'cs_e3') {
              @let editE3 = canEditSection('cs_e3');
              <div class="space-y-6">
                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">E3. Patient-level CAPA linkage</h5>
                    @if (editE3) {
                      <button type="button" [class]="iconAddBtnCls" title="Add CAPA row" (click)="addCapaRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[680px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">HICC / CAPA Reference</th>
                          <th class="px-3 py-2.5">Patient-Level Action / Due Date</th>
                          <th class="px-3 py-2.5">Owner</th>
                          <th class="px-3 py-2.5">Verified Closure Evidence</th>
                          @if (editE3) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().capaLinkage; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editE3" [class]="cellCls" [ngModel]="row.reference" (ngModelChange)="updateNurseTable('capaLinkage', i, 'reference', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editE3" [class]="cellCls" [ngModel]="row.actionDueDate" (ngModelChange)="updateNurseTable('capaLinkage', i, 'actionDueDate', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editE3" [class]="cellCls" [ngModel]="row.owner" (ngModelChange)="updateNurseTable('capaLinkage', i, 'owner', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editE3" [class]="cellCls" [ngModel]="row.closureEvidence" (ngModelChange)="updateNurseTable('capaLinkage', i, 'closureEvidence', $event)" /></td>
                            @if (editE3) {
                              <td class="p-2 text-center">
                                <button type="button" [disabled]="nurseForm().capaLinkage.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('capaLinkage', i)"><app-icon name="minus" className="h-4 w-4" /></button>
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  @if (editE3) {
                    <div class="mt-3 flex justify-end">
                      <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('E3 CAPA Linkage', 'e3')">Save E3 CAPA</button>
                    </div>
                  }
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <h5 class="text-sm font-semibold text-slate-900">Medical and infection-control sign-off</h5>
                    <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">Auto-fetched</span>
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[600px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr>
                          <th class="px-3 py-2.5">Review Stage</th>
                          <th class="px-3 py-2.5">Name, Registration / Employee ID</th>
                          <th class="px-3 py-2.5">Date / Time / Signature</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of medicalSignOffRows(); track row.stage) {
                          <tr class="border-t border-slate-100">
                            <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.stage }}</td>
                            <td class="px-3 py-2.5 text-slate-700">{{ row.staff }}</td>
                            <td class="px-3 py-2.5 text-slate-600">{{ row.stamp }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            }

            <!-- ==================== DAILY HD: HEADER ==================== -->
            @if (activeSection() === 'daily_header') {
              <div [class]="subCardCls">
                <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Auto-Fetched Session Header &amp; Personnel</h5>
                <div [class]="fieldGrid4Cls">
                  @for (item of dailyHeaderSummary(); track item.label) {
                    <div [class]="labelCls">
                      <span>{{ item.label }}</span>
                      <div [class]="lockedDisplayCls">{{ item.value }}</div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- ==================== DAILY HD: PRE-DIALYSIS ==================== -->
            @if (activeSection() === 'daily_pre') {
              @let editPre = canEditSection('daily_pre');
              <div class="space-y-5">
                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Sender &amp; Access Assessment</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">By Sender Name <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().senderName" (ngModelChange)="patchNurse('senderName', $event)" /></label>
                    <label [class]="labelCls">Relation <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().senderRelation" (ngModelChange)="patchNurse('senderRelation', $event)" /></label>
                    <label [class]="labelCls">Contact Number <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().senderContact" (ngModelChange)="patchNurse('senderContact', $event)" /></label>
                    <label [class]="labelCls">Pain score / site / onset <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().painScoreSiteOnset" (ngModelChange)="patchNurse('painScoreSiteOnset', $event)" /></label>
                    <label [class]="labelCls">Fall Risk screening for adults <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().fallRiskScreening || ''" (ngModelChange)="patchNurse('fallRiskScreening', $event)" /></label>
                    <label [class]="labelCls">AVF / AVG / CVC site &amp; infection signs <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().preDialysisAccessCheck" (ngModelChange)="patchNurse('preDialysisAccessCheck', $event)" /></label>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Symptoms, Labs &amp; Screening Check</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">Symptoms <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().symptoms" (ngModelChange)="patchNurse('symptoms', $event)" /></label>
                    <label [class]="labelCls">Allergies <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().allergies" (ngModelChange)="patchNurse('allergies', $event)" /></label>
                    <label [class]="labelCls">Abnormal labs <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().abnormalLabs" (ngModelChange)="patchNurse('abnormalLabs', $event)" /></label>
                    <label [class]="labelCls">Current HCV <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().currentHcv || ''" (ngModelChange)="patchNurse('currentHcv', $event)" /></label>
                    <label [class]="labelCls">Current HBV <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().currentHbv || ''" (ngModelChange)="patchNurse('currentHbv', $event)" /></label>
                    <label [class]="labelCls">Precautions advisory ref <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().precautionsAdvisoryRef || ''" (ngModelChange)="patchNurse('precautionsAdvisoryRef', $event)" /></label>
                    <label [class]="labelCls">Pending infection screen <input [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().pendingInfectionScreen" (ngModelChange)="patchNurse('pendingInfectionScreen', $event)" /></label>
                    <label [class]="labelCls">Next due date <input type="date" [disabled]="!editPre" [class]="fieldCls" [ngModel]="nurseForm().nextDueDate" (ngModelChange)="patchNurse('nextDueDate', $event)" /></label>
                  </div>
                </div>

                @if (editPre) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('Pre-Dialysis Nursing Assessment', 'preDialysis')">Save Pre-Dialysis Assessment</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== DAILY HD: TECH EQUIPMENT ==================== -->
            @if (activeSection() === 'daily_tech_equip') {
              @let editTech = canEditSection('daily_tech_equip');
              <div class="space-y-5">
                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Dialyser &amp; Machine Settings</h5>
                  <div [class]="fieldGrid4Cls">
                    <label [class]="labelCls">Dialysis no. <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialysisNo" (ngModelChange)="patchTech('dialysisNo', $event)" /></label>
                    <label [class]="labelCls">Dialyser single use <select [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialyserSingleUse" (ngModelChange)="patchTech('dialyserSingleUse', $event)"><option [ngValue]="true">Yes</option><option [ngValue]="false">No</option></select></label>
                    <label [class]="labelCls">Dialyser ID <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialyserId" (ngModelChange)="patchTech('dialyserId', $event)" /></label>
                    <label [class]="labelCls">Dialysis duration <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialysisDuration" (ngModelChange)="patchTech('dialysisDuration', $event)" /></label>
                    <label [class]="labelCls">Qb <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().qb" (ngModelChange)="patchTech('qb', $event)" /></label>
                    <label [class]="labelCls">Qd <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().qd" (ngModelChange)="patchTech('qd', $event)" /></label>
                    <label [class]="labelCls">UF goal <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().ufGoal" (ngModelChange)="patchTech('ufGoal', $event)" /></label>
                    <label [class]="labelCls">Temp <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().temp" (ngModelChange)="patchTech('temp', $event)" /></label>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Dialysate, Heparin &amp; Access Cannulation</h5>
                  <div [class]="fieldGrid4Cls">
                    <label [class]="labelCls">Dialysate K <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialysateK" (ngModelChange)="patchTech('dialysateK', $event)" /></label>
                    <label [class]="labelCls">Na <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialysateNa" (ngModelChange)="patchTech('dialysateNa', $event)" /></label>
                    <label [class]="labelCls">Bicarbonate <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().dialysateBicarbonate" (ngModelChange)="patchTech('dialysateBicarbonate', $event)" /></label>
                    <label [class]="labelCls">Acid concentrate type <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().acidConcentrateType" (ngModelChange)="patchTech('acidConcentrateType', $event)" /></label>
                    <label [class]="labelCls">Conductivity <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().conductivity" (ngModelChange)="patchTech('conductivity', $event)" /></label>
                    <label [class]="labelCls">Heparin agent <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().heparinAgent" (ngModelChange)="patchTech('heparinAgent', $event)" /></label>
                    <label [class]="labelCls">Order <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().heparinOrder" (ngModelChange)="patchTech('heparinOrder', $event)" /></label>
                    <label [class]="labelCls">Dose <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().heparinDose" (ngModelChange)="patchTech('heparinDose', $event)" /></label>
                    <label [class]="labelCls">Needle gauge <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().needleGauge" (ngModelChange)="patchTech('needleGauge', $event)" /></label>
                    <label [class]="labelCls">Catheter <input [disabled]="!editTech" [class]="fieldCls" [ngModel]="techForm().catheter" (ngModelChange)="patchTech('catheter', $event)" /></label>
                  </div>
                </div>

                @if (editTech) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveTechSection('Prescribed Treatment & Equipment')">Save Equipment Details</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== DAILY HD: PRE-USE VERIFICATION ==================== -->
            @if (activeSection() === 'daily_preuse') {
              @let editPreUse = canEditSection('daily_preuse');
              <div class="space-y-4">
                <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table class="w-full min-w-[640px] text-left text-sm">
                    <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                      <tr>
                        <th class="px-3 py-2.5">CHECK BEFORE START</th>
                        <th class="px-3 py-2.5">Result (Y / N / NA)</th>
                        <th class="px-3 py-2.5">Time / Exception</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of techForm().preUseChecks; track row.key; let i = $index) {
                        <tr class="border-t border-slate-100">
                          <td class="px-3 py-2.5 font-medium text-slate-800">{{ row.label }}</td>
                          <td class="p-2">
                            <div class="flex gap-3">
                              @for (opt of ['Y', 'N', 'NA']; track opt) {
                                <label [class]="'flex items-center gap-1 text-sm ' + (editPreUse ? 'cursor-pointer' : 'cursor-not-allowed opacity-75')">
                                  <input type="radio" [name]="'pu-' + row.key" [disabled]="!editPreUse" [checked]="row.result === opt" (change)="updatePreUseRow(i, 'result', opt)" class="accent-[#6B1D2F]" />
                                  {{ opt }}
                                </label>
                              }
                            </div>
                          </td>
                          <td class="p-2"><input [disabled]="!editPreUse" [class]="cellCls" [ngModel]="row.timeException" (ngModelChange)="updatePreUseRow(i, 'timeException', $event)" /></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                @if (editPreUse) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveTechSection('Pre-Use Verification')">Save Pre-Use Verification</button>
                  </div>
                }
              </div>
            }

            <!-- ==================== DAILY HD: INTRADIALYTIC ==================== -->
            @if (activeSection() === 'daily_intradialytic') {
              @let editIntraObs = canEditIntraObservations();
              @let editMeds = canEditMeds();
              @let editComps = canEditComplications();

              <div class="space-y-6">
                <div>
                  <div class="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <h5 class="text-sm font-semibold text-slate-900">Intradialytic observations and machine response</h5>
                      <p class="text-xs text-slate-600">Assigned: Technician (opens on Start Dialysis)</p>
                    </div>
                    @if (editIntraObs) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addIntraRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[600px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr><th class="px-3 py-2.5">Time</th><th class="px-3 py-2.5">BP</th><th class="px-3 py-2.5">PR</th><th class="px-3 py-2.5">RR</th><th class="px-3 py-2.5">SpO₂</th>@if (editIntraObs) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }</tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().intradialyticRows; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editIntraObs" [class]="cellCls" [ngModel]="row.time" (ngModelChange)="updateNurseTable('intradialyticRows', i, 'time', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editIntraObs" [class]="cellCls" [ngModel]="row.bp" (ngModelChange)="updateNurseTable('intradialyticRows', i, 'bp', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editIntraObs" [class]="cellCls" [ngModel]="row.pr" (ngModelChange)="updateNurseTable('intradialyticRows', i, 'pr', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editIntraObs" [class]="cellCls" [ngModel]="row.rr" (ngModelChange)="updateNurseTable('intradialyticRows', i, 'rr', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editIntraObs" [class]="cellCls" [ngModel]="row.spo2" (ngModelChange)="updateNurseTable('intradialyticRows', i, 'spo2', $event)" /></td>
                            @if (editIntraObs) {
                              <td class="p-2 text-center"><button type="button" [disabled]="nurseForm().intradialyticRows.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('intradialyticRows', i)"><app-icon name="minus" className="h-4 w-4" /></button></td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <h5 class="text-sm font-semibold text-slate-900">Medication, IV fluid and blood component administration</h5>
                      <p class="text-xs text-slate-600">Assigned: Nurse</p>
                    </div>
                    @if (editMeds) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addMedRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[640px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr><th class="px-3 py-2.5">Time</th><th class="px-3 py-2.5">Medicine / fluid / blood product, dose</th><th class="px-3 py-2.5">Route / rate / order ref</th><th class="px-3 py-2.5">Administered by / sign</th>@if (editMeds) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }</tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().medicationRows; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editMeds" [class]="cellCls" [ngModel]="row.time" (ngModelChange)="updateNurseTable('medicationRows', i, 'time', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editMeds" [class]="cellCls" [ngModel]="row.medicineDose" (ngModelChange)="updateNurseTable('medicationRows', i, 'medicineDose', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editMeds" [class]="cellCls" [ngModel]="row.routeOrderRef" (ngModelChange)="updateNurseTable('medicationRows', i, 'routeOrderRef', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editMeds" [class]="cellCls" [ngModel]="row.administeredBy" (ngModelChange)="updateNurseTable('medicationRows', i, 'administeredBy', $event)" /></td>
                            @if (editMeds) {
                              <td class="p-2 text-center"><button type="button" [disabled]="nurseForm().medicationRows.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('medicationRows', i)"><app-icon name="minus" className="h-4 w-4" /></button></td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div class="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <h5 class="text-sm font-semibold text-slate-900">Complication and escalation record</h5>
                      <p class="text-xs text-slate-600">Assigned: Both Nurse &amp; Technician (either can fill)</p>
                    </div>
                    @if (editComps) {
                      <button type="button" [class]="iconAddBtnCls" title="Add row" (click)="addCompEscalationRow()"><app-icon name="plus" className="h-4 w-4" /></button>
                    }
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[640px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr><th class="px-3 py-2.5">Event / time</th><th class="px-3 py-2.5">Response / medical contact time</th><th class="px-3 py-2.5">Doctor instruction and clinical outcome</th>@if (editComps) { <th class="w-12 px-2 py-2.5 text-center">Del</th> }</tr>
                      </thead>
                      <tbody>
                        @for (row of nurseForm().complicationRows; track $index; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="p-2"><input [disabled]="!editComps" [class]="cellCls" [ngModel]="row.eventTime" (ngModelChange)="updateNurseTable('complicationRows', i, 'eventTime', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editComps" [class]="cellCls" [ngModel]="row.responseContactTime" (ngModelChange)="updateNurseTable('complicationRows', i, 'responseContactTime', $event)" /></td>
                            <td class="p-2"><input [disabled]="!editComps" [class]="cellCls" [ngModel]="row.doctorInstructionOutcome" (ngModelChange)="updateNurseTable('complicationRows', i, 'doctorInstructionOutcome', $event)" /></td>
                            @if (editComps) {
                              <td class="p-2 text-center"><button type="button" [disabled]="nurseForm().complicationRows.length <= 1" [class]="iconRemoveBtnCls" (click)="removeNurseTableRow('complicationRows', i)"><app-icon name="minus" className="h-4 w-4" /></button></td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                @if (editIntraObs || editMeds || editComps) {
                  <div class="flex justify-end">
                    <button type="button" [class]="primaryCls" (click)="saveCaseSheetNurseSlice('Intradialytic Record', 'intradialytic')">
                      Save Intradialytic Entries
                    </button>
                  </div>
                }
              </div>
            }

            <!-- ==================== DAILY HD: POST-DIALYSIS & DISCHARGE ==================== -->
            @if (activeSection() === 'daily_post') {
              @let editPost = canEditSection('daily_post');

              <div class="space-y-5">
                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Completion &amp; Fluid Balance</h5>
                  <div [class]="fieldGrid4Cls">
                    <label [class]="labelCls">HD finished (time) <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().hdFinished" (ngModelChange)="patchNurse('hdFinished', $event)" /></label>
                    <label [class]="labelCls">Actual duration <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().actualDuration" (ngModelChange)="patchNurse('actualDuration', $event)" /></label>
                    <label [class]="labelCls">Post weight <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postWeight" (ngModelChange)="patchNurse('postWeight', $event)" /></label>
                    <label [class]="labelCls">UF target vs achieved <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().ufTargetVsAchieved" (ngModelChange)="patchNurse('ufTargetVsAchieved', $event)" /></label>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Post-Dialysis Vitals</h5>
                  <div class="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <label [class]="labelCls">Post BP <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postBp" (ngModelChange)="patchNurse('postBp', $event)" /></label>
                    <label [class]="labelCls">PR <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postPr" (ngModelChange)="patchNurse('postPr', $event)" /></label>
                    <label [class]="labelCls">Temp <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postTemp" (ngModelChange)="patchNurse('postTemp', $event)" /></label>
                    <label [class]="labelCls">RR <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postRr" (ngModelChange)="patchNurse('postRr', $event)" /></label>
                    <label [class]="labelCls">SpO₂ <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postSpo2" (ngModelChange)="patchNurse('postSpo2', $event)" /></label>
                  </div>
                </div>

                <div [class]="subCardCls">
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Disposition, Review &amp; Next HD Plan</h5>
                  <div [class]="fieldGridCls">
                    <label [class]="labelCls">Access haemostasis / bleeding / site <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().accessHaemostasis" (ngModelChange)="patchNurse('accessHaemostasis', $event)" /></label>
                    <label [class]="labelCls">Intradialytic complication resolved? <select [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().complicationResolved" (ngModelChange)="patchNurse('complicationResolved', $event)"><option value="">Select</option><option value="Y">Y</option><option value="N">N</option><option value="NA">NA</option></select></label>
                    <label [class]="labelCls">Medical review required? <select [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().medicalReviewRequired" (ngModelChange)="patchNurse('medicalReviewRequired', $event)"><option value="">Select</option><option value="Y">Y</option><option value="N">N</option></select></label>
                    <label [class]="labelCls">Clinically stable <select [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().clinicallyStable" (ngModelChange)="patchNurse('clinicallyStable', $event)"><option value="">Select</option><option value="Y">Y</option><option value="N">N</option></select></label>
                    <label [class]="labelCls">Individualised discharge decision <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().dischargeDecision" (ngModelChange)="patchNurse('dischargeDecision', $event)" /></label>
                    <label [class]="labelCls">Pending tests <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postPendingTests" (ngModelChange)="patchNurse('postPendingTests', $event)" /></label>
                    <label [class]="labelCls">HCV <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().postHcv || ''" (ngModelChange)="patchNurse('postHcv', $event)" /></label>
                    <label [class]="labelCls">HICC follow-up due <input type="date" [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().hiccFollowUpDue" (ngModelChange)="patchNurse('hiccFollowUpDue', $event)" /></label>
                    <label [class]="labelCls">Next HD scheduled date <input type="date" [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().nextHdDate || ''" (ngModelChange)="patchNurse('nextHdDate', $event)" /></label>
                    <label [class]="labelCls + ' md:col-span-2 lg:col-span-3'">Next HD date/time / transport instructions <input [disabled]="!editPost" [class]="fieldCls" [ngModel]="nurseForm().nextHdInstructions" (ngModelChange)="patchNurse('nextHdInstructions', $event)" /></label>
                    <label [class]="labelCls + ' md:col-span-2 lg:col-span-3'">Patient / caregiver advice and return precautions <textarea rows="2" [disabled]="!editPost" [class]="areaCls" [ngModel]="nurseForm().patientAdvice" (ngModelChange)="patchNurse('patientAdvice', $event)"></textarea></label>
                  </div>
                </div>

                <div>
                  <h5 class="mb-2 text-sm font-semibold text-slate-900">Discharge Criteria</h5>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table class="w-full min-w-[580px] text-left text-sm">
                      <thead class="bg-[#f8f5f7] text-xs font-semibold text-slate-600">
                        <tr><th class="px-3 py-2.5">Discharge Criteria</th><th class="w-40 px-3 py-2.5">Yes / No</th><th class="px-3 py-2.5">Actuals</th></tr>
                      </thead>
                      <tbody>
                        @for (crit of nurseForm().dischargeCriteria; track crit.key; let i = $index) {
                          <tr class="border-t border-slate-100">
                            <td class="px-3 py-2.5 font-medium text-slate-800">{{ crit.label }}</td>
                            <td class="px-3 py-2">
                              <div class="flex gap-3">
                                @for (opt of ['Yes', 'No']; track opt) {
                                  <label [class]="'flex items-center gap-1.5 text-sm ' + (editPost ? 'cursor-pointer' : 'cursor-not-allowed opacity-75')">
                                    <input type="radio" [name]="'dc-ws-' + crit.key" [disabled]="!editPost" [checked]="crit.met === opt" (change)="updateDischargeRow(i, 'met', opt)" class="accent-[#6B1D2F]" />
                                    {{ opt }}
                                  </label>
                                }
                              </div>
                            </td>
                            <td class="p-2"><input [disabled]="!editPost" [class]="cellCls" [ngModel]="crit.actuals" (ngModelChange)="updateDischargeRow(i, 'actuals', $event)" /></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>

                  <div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <span class="font-medium text-slate-800">Difference between UF goal and achieved excluding intake and infusion is more than 15%</span>
                    <div class="flex gap-4">
                      @for (opt of yesNoOpts; track opt) {
                        <label [class]="'flex items-center gap-1.5 font-medium ' + (editPost ? 'cursor-pointer' : 'cursor-not-allowed opacity-75')">
                          <input type="radio" name="ufDiff15" [disabled]="!editPost" [checked]="nurseForm().ufDifferenceOver15 === opt" (change)="patchNurse('ufDifferenceOver15', opt)" class="accent-[#6B1D2F]" />
                          {{ opt }}
                        </label>
                      }
                    </div>
                  </div>
                </div>

                @if (editPost) {
                  <div class="flex justify-end">
                    <button type="button" [class]="greenCls" (click)="saveCaseSheetNurseSlice('Post-Dialysis Assessment & Discharge Criteria', 'postDialysis')">
                      Save Post-Dialysis &amp; Discharge Criteria
                    </button>
                  </div>
                }

                <div [class]="subCardCls">
                  <div class="flex items-center justify-between">
                    <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Auto-Fetched Session Sign-Off</h5>
                    <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">Auto-populated</span>
                  </div>
                  <div [class]="fieldGridCls">
                    @for (s of dailySignOffSummary(); track s.label) {
                      <div [class]="labelCls">
                        <span>{{ s.label }}</span>
                        <div [class]="lockedDisplayCls">{{ s.value }}</div>
                      </div>
                    }
                  </div>
                </div>
              </div>
            }

            <!-- ==================== DAILY HD: TURNOVER ==================== -->
            @if (activeSection() === 'daily_turnover') {
              <div [class]="subCardCls">
                <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Auto-Fetched Machine Turnover Record</h5>
                <div [class]="fieldGridCls">
                  @for (item of turnoverSummary(); track item.label) {
                    <div [class]="labelCls">
                      <span>{{ item.label }}</span>
                      <div [class]="lockedDisplayCls">{{ item.value || 'Pending from Cleaning Portal' }}</div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <footer class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button type="button" [class]="btnCls" [disabled]="!hasPrevSection()" (click)="stepSection(-1)">
              <app-icon name="chevron" className="h-4 w-4" />Previous Section
            </button>
            <button type="button" [class]="btnCls" [disabled]="!hasNextSection()" (click)="stepSection(1)">
              Next Section<app-icon name="arrow" className="h-4 w-4" />
            </button>
          </footer>
        </section>
      }
    </div>
  `,
})
export class PatientFormsWorkspaceComponent {
  readonly state = inject(DialysisStateService);

  readonly patient = input.required<ClinicalRecord>();
  readonly role = input.required<Role | ''>();
  readonly machines = input.required<Machine[]>();
  readonly bookings = input.required<Booking[]>();
  readonly requestedJump = input<{ section: WorkspaceSectionId; nonce: number } | null>(null);

  readonly btnCls = BTN_CLS;
  readonly primaryCls = PRIMARY_CLS;
  readonly greenCls = GREEN_CLS;
  readonly panelCls = PANEL_CLS;
  readonly toggleGroupCls = TOGGLE_GROUP_CLS;
  readonly toggleActiveCls = TOGGLE_BTN_ACTIVE_CLS;
  readonly toggleIdleCls = TOGGLE_BTN_IDLE_CLS;
  readonly iconAddBtnCls = ICON_ADD_BTN_CLS;
  readonly iconRemoveBtnCls = ICON_REMOVE_BTN_CLS;

  readonly fieldCls = `${INPUT_CLS} h-11`;
  readonly selectControlCls = `${INPUT_CLS} h-11 w-full overflow-hidden text-ellipsis whitespace-nowrap`;
  readonly areaCls = `${INPUT_CLS} min-h-20 py-2.5`;
  readonly lockedDisplayCls =
    'flex min-h-11 w-full min-w-0 items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium leading-5 text-slate-800 break-words';
  readonly labelCls = 'flex h-full min-w-0 flex-col justify-between gap-1.5 text-xs font-semibold text-slate-700';
  readonly subCardCls = 'space-y-4 rounded-xl border border-slate-200/90 bg-slate-50/50 p-4';
  readonly fieldGridCls = 'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3';
  readonly fieldGrid2Cls = 'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2';
  readonly fieldGrid4Cls = 'grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4';
  readonly cellCls =
    'h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-[#8a4057] focus:ring-2 focus:ring-[#6B1D2F]/15 disabled:bg-slate-50 disabled:text-slate-600';

  readonly accessSides: ('Right' | 'Left')[] = ['Right', 'Left'];
  readonly yesNoOpts: ('Yes' | 'No')[] = ['Yes', 'No'];

  readonly roleFilters: { key: RoleFilterMode; label: string }[] = [
    { key: 'All', label: 'All Forms' },
    { key: 'OPD', label: 'OPD Form' },
    { key: 'Nurse', label: 'Nurse Form' },
    { key: 'Doctor', label: 'Doctor Form' },
    { key: 'Technician', label: 'Technician Form' },
  ];

  readonly activeDoc = signal<WorkspaceDocument>('casesheet');
  readonly roleFilter = signal<RoleFilterMode>('All');
  readonly activeSection = signal<WorkspaceSectionId>('cs_a1a2');
  readonly sectionMenuOpen = signal(false);
  readonly sectionDropdownWrap = viewChild<ElementRef<HTMLElement>>('sectionDropdownWrap');
  readonly saveMessage = signal('');

  readonly nurseForm = signal<NurseFormData>({} as NurseFormData);
  readonly doctorForm = signal<DoctorFormData>({} as DoctorFormData);
  readonly techForm = signal<TechnicianFormData>({} as TechnicianFormData);

  private syncedPatientId = '';
  private lastJumpNonce = 0;

  constructor() {
    effect(() => {
      const p = this.patient();
      if (this.syncedPatientId !== p.id) {
        this.syncedPatientId = p.id;
        this.nurseForm.set(createDefaultNurseForm(p));
        this.doctorForm.set(createDefaultDoctorForm(p));
        this.techForm.set(createDefaultTechForm(p));
        this.applyRoleLandingDefault();
      } else {
        this.nurseForm.set(createDefaultNurseForm(p));
        this.doctorForm.set(createDefaultDoctorForm(p));
        this.techForm.set(createDefaultTechForm(p));
      }
    });

    effect(() => {
      const jump = this.requestedJump();
      if (jump && jump.nonce !== this.lastJumpNonce) {
        this.lastJumpNonce = jump.nonce;
        this.roleFilter.set('All');
        const meta = WORKSPACE_SECTIONS.find(s => s.id === jump.section);
        if (meta) this.activeDoc.set(meta.doc);
        this.activeSection.set(jump.section);
        this.saveMessage.set('');
      }
    });
  }

  private applyRoleLandingDefault(): void {
    this.roleFilter.set('All');
    this.sectionMenuOpen.set(false);
    const r = this.role();
    if (r === 'OPD') {
      this.activeDoc.set('casesheet');
      this.activeSection.set('cs_a1a2');
    } else if (r === 'Doctor') {
      this.activeDoc.set('casesheet');
      this.activeSection.set('cs_a6a8');
    } else if (r === 'Technician') {
      this.activeDoc.set('daily');
      this.activeSection.set(isIntradialyticSectionOpen(this.patient()) ? 'daily_intradialytic' : 'daily_tech_equip');
    } else if (r === 'Nurse') {
      if (isPostDialyticSectionOpen(this.patient())) {
        this.activeDoc.set('daily');
        this.activeSection.set('daily_post');
      } else if (this.hasDailySession()) {
        this.activeDoc.set('daily');
        this.activeSection.set('daily_pre');
      } else {
        this.activeDoc.set('casesheet');
        this.activeSection.set('cs_a1a2');
      }
    } else {
      this.activeDoc.set('casesheet');
      this.activeSection.set('cs_header');
    }
  }

  readonly filteredSections = computed(() => {
    const doc = this.activeDoc();
    const rf = this.roleFilter();
    return WORKSPACE_SECTIONS.filter(s => s.doc === doc && (rf === 'All' || s.roles.includes(rf)));
  });

  readonly activeStepNumber = computed(() => {
    const idx = this.filteredSections().findIndex(s => s.id === this.activeSection());
    return idx >= 0 ? idx + 1 : 1;
  });

  readonly currentMeta = computed(() => WORKSPACE_SECTIONS.find(s => s.id === this.activeSection()) || this.filteredSections()[0]);

  readonly hasDailySession = computed(() => ['Scheduled', 'In Session', 'Completed'].includes(this.patient().status));
  readonly isIntraOpen = computed(() => isIntradialyticSectionOpen(this.patient()));
  readonly isFinished = computed(() => isDialysisFinishedPhase(this.patient()));

  readonly assignedTeam = computed(() => {
    const p = this.patient();
    const booking = this.bookings().find(b => b.patient === p.name);
    const hdMatch = /HD-?(\d+)/i.exec(p.schedule || p.sessionId || '');
    const mId = booking?.machine ?? (hdMatch ? Number(hdMatch[1]) : p.assignedMachineId);
    const m = mId ? this.machines().find(item => item.id === mId) : undefined;
    const def = m ? defaultMachineStaff(m.id) : null;
    return {
      machine: m,
      booking,
      nurse: m?.nurse || def?.nurse || 'Assigned Nurse',
      tech: m?.technician || def?.technician || 'Assigned Technician',
      mo: m?.pgDoctor || def?.pgDoctor || 'Dialysis MO (JR/PG)',
      consultant: p.doctor || 'Dr. Meera Raman',
    };
  });

  readonly caseHeaderSummary = computed(() => {
    const p = this.patient();
    const team = this.assignedTeam();
    const uhid = p.uhid || INPATIENT_ADMISSIONS.find(a => a.id === p.id)?.uhid || p.id;
    return [
      { label: 'Patient name / UHID', value: `${p.name} (${uhid})` },
      { label: 'Profile opened', value: p.intakeAt ? formatDateTimeDDMMYYYY(p.intakeAt) : 'Registered' },
      { label: 'Mobile / Address', value: `${p.phone} · ${p.address || 'On file'}` },
      { label: 'Attender name / phone', value: `${p.attenderName || 'Not recorded'} · ${p.attender || 'Not recorded'}` },
      { label: 'Dialysis MO / Consultant', value: `${team.mo} · ${team.consultant}` },
      { label: 'Dialysis nursing in-charge', value: team.nurse },
      { label: 'Dialysis technician', value: team.tech },
      { label: 'Isolation / Pool', value: machinePoolName(p.pool || 'Pending') },
    ];
  });

  readonly dailyHeaderSummary = computed(() => {
    const p = this.patient();
    const team = this.assignedTeam();
    const mLabel = team.machine ? `HD-${String(team.machine.id).padStart(2, '0')} · Bay ${team.machine.bay}` : 'Pending assignment';
    const planned = team.booking
      ? CLINICAL_SHIFTS.find(s => s.code === team.booking?.shift)?.time || team.booking.shift
      : 'Scheduled shift';
    return [
      { label: 'Patient Name / Label', value: `${p.name} (${p.uhid || p.id})` },
      { label: 'Session ID / Date', value: p.sessionId || team.booking?.id || 'Not scheduled yet' },
      { label: 'Shift / Machine ASSET ID', value: `${planned} · ${mLabel}` },
      { label: 'HD Start Time', value: p.dialysisStartedAt ? new Date(p.dialysisStartedAt).toLocaleTimeString() : 'Not started' },
      { label: 'HD Finish Time', value: p.dialysisFinishedAt ? new Date(p.dialysisFinishedAt).toLocaleTimeString() : p.completedAt ? new Date(p.completedAt).toLocaleTimeString() : 'In progress / Pending' },
      { label: 'Assigned Nurse', value: team.nurse },
      { label: 'Assigned Technician', value: team.tech },
      { label: 'MO / Consultant Nephrologist', value: `${team.mo} · ${team.consultant}` },
    ];
  });

  readonly medicalSignOffRows = computed(() => {
    const p = this.patient();
    const team = this.assignedTeam();
    const d = this.doctorForm();
    const n = this.nurseForm();
    const techStamp = p.technicianForm?.submittedAt || p.technicianForm?.lastSavedAt;
    const nurseStamp = n.e1UpdatedAt || n.postDialysisUpdatedAt || n.a1a2UpdatedAt || n.lastSavedAt;
    const docStamp = d.submittedAt || d.doctorUpdatedAt || d.lastSavedAt || p.clearedAt;
    return [
      {
        stage: 'Assigned Technician / Assigned Nurse',
        staff: `${team.tech} / ${team.nurse}`,
        stamp: techStamp || nurseStamp ? formatDateTimeDDMMYYYY(techStamp || nurseStamp!) : 'Pending entry',
      },
      {
        stage: 'Dialysis Medical Officer / JR / PG',
        staff: team.mo,
        stamp: docStamp ? formatDateTimeDDMMYYYY(docStamp) : 'Pending Doctor entry',
      },
      {
        stage: 'Consultant Nephrologist',
        staff: d.doctorUpdatedBy || p.doctor || team.consultant,
        stamp: docStamp ? formatDateTimeDDMMYYYY(docStamp) : 'Pending review',
      },
      {
        stage: 'Infectious Disease Specialist (if required)',
        staff: d.d3SpecialistNameSignature || 'If indicated',
        stamp: d.d3ReviewDate ? formatDateDDMMYYYY(d.d3ReviewDate) : 'As required',
      },
      {
        stage: 'HICC closure where applicable',
        staff: d.specialInfectionControl?.hiccApproval || 'Pending / Not applicable',
        stamp: d.specialInfectionControl?.approvalDate || '—',
      },
      {
        stage: 'Medical Gastro (if required)',
        staff: d.suspectedInfectionReferral?.hiccReferralIdDate ? 'Referred' : 'If indicated',
        stamp: d.suspectedInfectionReferral?.triggerDateResultClinician || '—',
      },
    ];
  });

  readonly dailySignOffSummary = computed(() => {
    const n = this.nurseForm();
    const d = this.doctorForm();
    const team = this.assignedTeam();
    return [
      {
        label: 'Doctor Name / Sign / Reg No. / Date-Time',
        value: `${d.doctorUpdatedBy || this.patient().doctor || team.consultant}${d.doctorUpdatedAt ? ' · ' + new Date(d.doctorUpdatedAt).toLocaleString() : ''}`,
      },
      {
        label: 'Nurse: Name / Reg no. / Date-Time / Sign',
        value: `${n.postDialysisUpdatedBy || n.preDialysisUpdatedBy || team.nurse}${(n.postDialysisUpdatedAt || n.preDialysisUpdatedAt) ? ' · ' + new Date((n.postDialysisUpdatedAt || n.preDialysisUpdatedAt)!).toLocaleString() : ''}`,
      },
      {
        label: 'Technician: Name / ID / Date-Time / Sign',
        value: `${n.intradialyticUpdatedBy || this.patient().technicianForm?.submittedBy || team.tech}${this.patient().dialysisFinishedAt ? ' · ' + new Date(this.patient().dialysisFinishedAt!).toLocaleString() : ''}`,
      },
    ];
  });

  readonly turnoverSummary = computed(() => {
    const p = this.patient();
    const auto = this.state.fetchTechnicianAutoData(p.uhid || p.id, p).turnover;
    return [
      { label: 'Machine asset ID / station', value: auto.machineAssetStation },
      { label: 'Completed treatment session ID', value: auto.completedSessionId },
      { label: 'After-use CLEANING LOG ID', value: auto.afterUseCleaningLogId },
      { label: 'External disinfection time', value: auto.externalDisinfectionTime },
      { label: 'Internal disinfection cycle / log ID', value: auto.internalDisinfectionCycleLogId },
      { label: 'Scheduled deep-clean due date', value: auto.scheduledDeepCleanDueDate },
      { label: 'Release to next patient: Cleared / HOLD', value: auto.releaseStatus },
      { label: 'Verifier name & sign', value: auto.verifierSign || auto.verifierName },
      { label: 'Clearance date / time', value: auto.clearanceDateTime },
    ];
  });

  selectDocument(doc: WorkspaceDocument): void {
    this.activeDoc.set(doc);
    this.sectionMenuOpen.set(false);
    this.saveMessage.set('');
    let list = this.filteredSections();
    if (!list.length) {
      this.roleFilter.set('All');
      list = this.filteredSections();
    }
    if (list.length && !list.some(s => s.id === this.activeSection())) {
      this.activeSection.set(list[0].id);
    }
  }

  selectRoleFilter(rf: RoleFilterMode): void {
    this.roleFilter.set(rf);
    this.sectionMenuOpen.set(false);
    this.saveMessage.set('');
    const inCurrent = WORKSPACE_SECTIONS.filter(s => s.doc === this.activeDoc() && (rf === 'All' || s.roles.includes(rf)));
    if (inCurrent.length) {
      if (!inCurrent.some(s => s.id === this.activeSection())) {
        this.activeSection.set(inCurrent[0].id);
      }
      return;
    }
    const otherDoc: WorkspaceDocument = this.activeDoc() === 'casesheet' ? 'daily' : 'casesheet';
    const inOther = WORKSPACE_SECTIONS.filter(s => s.doc === otherDoc && (rf === 'All' || s.roles.includes(rf)));
    if (inOther.length) {
      this.activeDoc.set(otherDoc);
      this.activeSection.set(inOther[0].id);
    }
  }

  toggleSectionMenu(event: Event): void {
    event.stopPropagation();
    this.sectionMenuOpen.update(open => !open);
  }

  pickSectionFromMenu(id: WorkspaceSectionId): void {
    this.jumpToSection(id);
    this.sectionMenuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.sectionMenuOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.sectionDropdownWrap()?.nativeElement.contains(target)) {
      this.sectionMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.sectionMenuOpen()) {
      this.sectionMenuOpen.set(false);
    }
  }

  jumpToSection(id: WorkspaceSectionId): void {
    const meta = WORKSPACE_SECTIONS.find(s => s.id === id);
    if (meta && meta.doc !== this.activeDoc()) this.activeDoc.set(meta.doc);
    this.activeSection.set(id);
    this.saveMessage.set('');
  }

  hasPrevSection(): boolean {
    const list = this.filteredSections();
    return list.findIndex(s => s.id === this.activeSection()) > 0;
  }

  hasNextSection(): boolean {
    const list = this.filteredSections();
    const idx = list.findIndex(s => s.id === this.activeSection());
    return idx >= 0 && idx < list.length - 1;
  }

  stepSection(delta: number): void {
    const list = this.filteredSections();
    const nextIdx = list.findIndex(s => s.id === this.activeSection()) + delta;
    if (nextIdx >= 0 && nextIdx < list.length) {
      this.activeSection.set(list[nextIdx].id);
      this.saveMessage.set('');
    }
  }

  canEditSection(id: WorkspaceSectionId): boolean {
    const r = this.role();
    if (!r || r === 'Admin' || r === 'Patient' || r === 'Quality') return false;
    switch (id) {
      case 'cs_a1a2':
        return r === 'OPD' || r === 'Nurse';
      case 'cs_a3a5':
      case 'cs_a6a8':
      case 'cs_e2':
        return r === 'Doctor';
      case 'cs_e1':
      case 'cs_e3':
      case 'daily_pre':
        return r === 'Nurse';
      case 'daily_post':
        return r === 'Nurse' && this.isFinished();
      case 'daily_tech_equip':
      case 'daily_preuse':
        return r === 'Technician';
      case 'daily_intradialytic':
        return (r === 'Technician' || r === 'Nurse') && this.isIntraOpen();
      default:
        return false;
    }
  }

  canEditIntraObservations(): boolean {
    return this.role() === 'Technician' && this.isIntraOpen();
  }

  canEditMeds(): boolean {
    return this.role() === 'Nurse' && this.isIntraOpen();
  }

  canEditComplications(): boolean {
    const r = this.role();
    return (r === 'Nurse' || r === 'Technician') && this.isIntraOpen();
  }

  sectionAccessKind(id: WorkspaceSectionId): 'auto' | 'editable' | 'view' | 'locked' {
    if (id === 'cs_header' || id === 'daily_header' || id === 'daily_turnover') return 'auto';
    const r = this.role();
    if (id === 'daily_intradialytic' && (r === 'Nurse' || r === 'Technician') && !this.isIntraOpen()) {
      return this.isFinished() ? 'view' : 'locked';
    }
    if (id === 'daily_post' && r === 'Nurse' && !this.isFinished()) {
      return 'locked';
    }
    return this.canEditSection(id) ? 'editable' : 'view';
  }

  sectionAccessIcon(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'editable') return 'edit';
    if (kind === 'view') return 'eye';
    return 'lock';
  }

  sectionAccessHint(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'editable') return 'Editable';
    if (kind === 'view') return 'View Only';
    if (kind === 'auto') return 'View Only';
    return id === 'daily_intradialytic' ? 'Start Dialysis' : 'Finish Dialysis';
  }

  sectionAccessBadge(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'auto') return 'Auto';
    if (kind === 'editable') return 'Editable';
    if (kind === 'view') return 'View Only';
    return id === 'daily_intradialytic' ? 'Locked · Start Dialysis' : 'Locked · Finish Dialysis';
  }

  sectionAccessTone(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'editable') return 'text-emerald-700';
    if (kind === 'locked') return 'text-amber-700';
    return 'text-slate-500';
  }

  sectionAccessPillTone(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'editable') return 'bg-emerald-50 text-emerald-700';
    if (kind === 'locked') return 'bg-amber-50 text-amber-800';
    return 'bg-slate-100 text-slate-600';
  }

  sectionAccessHeaderPillTone(id: WorkspaceSectionId): string {
    const kind = this.sectionAccessKind(id);
    if (kind === 'editable') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    if (kind === 'locked') return 'border-amber-200 bg-amber-50 text-amber-800';
    return 'border-slate-300 bg-white text-slate-600';
  }

  patchNurse<K extends keyof NurseFormData>(key: K, value: NurseFormData[K]): void {
    this.nurseForm.update(curr => ({ ...curr, [key]: value }));
  }

  patchNurseMany(patch: Partial<NurseFormData>): void {
    this.nurseForm.update(curr => ({ ...curr, ...patch }));
  }

  patchDoctor<K extends keyof DoctorFormData>(key: K, value: DoctorFormData[K]): void {
    this.doctorForm.update(curr => ({ ...curr, [key]: value }));
  }

  patchDocNested<K extends 'hcvAcquisitionSummary' | 'suspectedInfectionReferral' | 'viralInterventions' | 'specialInfectionControl'>(
    group: K,
    field: string,
    value: string
  ): void {
    this.doctorForm.update(curr => ({
      ...curr,
      [group]: { ...(curr[group] as unknown as Record<string, string>), [field]: value },
    }));
  }

  patchTech<K extends keyof TechnicianFormData>(key: K, value: TechnicianFormData[K]): void {
    this.techForm.update(curr => ({ ...curr, [key]: value }));
  }

  toggleDocShift(shift: DoctorShiftCode, checked: boolean): void {
    this.doctorForm.update(curr => ({
      ...curr,
      assignedShift: checked ? [...new Set([...curr.assignedShift, shift])] : curr.assignedShift.filter(s => s !== shift),
    }));
  }

  updateNurseTable<T extends 'outsideDialysis' | 'exposureHistory' | 'intradialyticRows' | 'medicationRows' | 'complicationRows' | 'attendanceDeviations' | 'capaLinkage'>(
    table: T,
    idx: number,
    field: string,
    value: string
  ): void {
    this.nurseForm.update(curr => ({
      ...curr,
      [table]: (curr[table] as unknown as Record<string, string>[]).map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  }

  removeNurseTableRow(table: 'outsideDialysis' | 'intradialyticRows' | 'medicationRows' | 'complicationRows' | 'attendanceDeviations' | 'capaLinkage', idx: number): void {
    this.nurseForm.update(curr => {
      const rows = curr[table] as unknown[];
      if (rows.length <= 1) return curr;
      return { ...curr, [table]: rows.filter((_, i) => i !== idx) };
    });
  }

  addOutsideDialysisRow(): void { this.nurseForm.update(c => ({ ...c, outsideDialysis: [...c.outsideDialysis, { centre: '', dates: '', sessions: '', access: '', recordAvailable: '' } as OutsideDialysisRow] })); }
  addDeviationRow(): void { this.nurseForm.update(c => ({ ...c, attendanceDeviations: [...c.attendanceDeviations, { scheduledDateTime: '', attendanceSession: '', reasonContacted: '', medicalDecisionDate: '' } as AttendanceDeviationRow] })); }
  addCapaRow(): void { this.nurseForm.update(c => ({ ...c, capaLinkage: [...c.capaLinkage, { reference: '', actionDueDate: '', owner: 'Nurse', closureEvidence: '' } as CapaLinkageRow] })); }
  addIntraRow(): void { this.nurseForm.update(c => ({ ...c, intradialyticRows: [...c.intradialyticRows, { time: '', bp: '', pr: '', rr: '', spo2: '' } as IntradialyticObservationRow] })); }
  addMedRow(): void { this.nurseForm.update(c => ({ ...c, medicationRows: [...c.medicationRows, { time: '', medicineDose: '', routeOrderRef: '', administeredBy: this.state.actorDisplay(this.role() || null) } as MedicationAdminRow] })); }
  addCompEscalationRow(): void { this.nurseForm.update(c => ({ ...c, complicationRows: [...c.complicationRows, { eventTime: '', responseContactTime: '', doctorInstructionOutcome: '' } as ComplicationEscalationRow] })); }

  updateE1Row(idx: number, field: string, value: string): void {
    this.nurseForm.update(c => ({
      ...c,
      e1Checks: (c.e1Checks || []).map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  }

  updateDischargeRow(idx: number, field: 'met' | 'actuals', value: string): void {
    this.nurseForm.update(c => ({
      ...c,
      dischargeCriteria: c.dischargeCriteria.map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  }

  updatePreUseRow(idx: number, field: 'result' | 'timeException', value: string): void {
    this.techForm.update(c => ({
      ...c,
      preUseChecks: c.preUseChecks.map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  }

  updateDocTable(table: 'complicationRecords' | 'prescriptionChanges', idx: number, field: string, value: string): void {
    this.doctorForm.update(c => ({
      ...c,
      [table]: (c[table] as unknown as Record<string, string>[]).map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  }

  removeDocTableRow(table: 'complicationRecords' | 'prescriptionChanges', idx: number): void {
    this.doctorForm.update(c => {
      const rows = c[table] as unknown[];
      if (rows.length <= 1) return c;
      return { ...c, [table]: rows.filter((_, i) => i !== idx) };
    });
  }

  addDocComplicationRow(): void { this.doctorForm.update(c => ({ ...c, complicationRecords: [...c.complicationRecords, { dateAndDetails: '', accessEventIntervention: '', clinicianOutcome: '' } as DoctorComplicationRecordRow] })); }
  addDocChangeRow(): void { this.doctorForm.update(c => ({ ...c, prescriptionChanges: [...c.prescriptionChanges, { changeDateTime: '', parameter: '', indication: '', newOrder: '', authorizedPrescriberRegNo: '' } as DoctorPrescriptionChangeRow] })); }

  addHcvRow(): void {
    this.doctorForm.update(c => ({
      ...c,
      hcvChronology: [...c.hcvChronology, { id: `DOC-${Date.now()}`, source: 'Doctor', specimenDate: '', antiHcvAssayResult: '', rnaResultIuMlLod: '', alt: '', labReportId: '' }],
    }));
  }

  updateHcvRow(idx: number, field: string, value: string): void {
    this.doctorForm.update(c => ({
      ...c,
      hcvChronology: c.hcvChronology.map((r, i) => (i === idx ? { ...r, [field]: value } : r)),
    }));
  }

  saveCaseSheetNurseSlice(label: string, tag: 'a1a2' | 'e1' | 'e2' | 'e3' | 'preDialysis' | 'intradialytic' | 'postDialysis'): void {
    const r = this.role();
    if (tag === 'a1a2' && !this.canEditSection('cs_a1a2')) return;
    if (tag === 'e1' && !this.canEditSection('cs_e1')) return;
    if (tag === 'e2' && !this.canEditSection('cs_e2')) return;
    if (tag === 'e3' && !this.canEditSection('cs_e3')) return;
    if (tag === 'preDialysis' && !this.canEditSection('daily_pre')) return;
    if (tag === 'postDialysis' && !this.canEditSection('daily_post')) return;
    if (tag === 'intradialytic' && !this.canEditIntraObservations() && !this.canEditMeds() && !this.canEditComplications()) return;

    const actor = this.state.actorDisplay((r || null) as Role | null);
    const now = new Date().toISOString();
    const base = createDefaultNurseForm(this.patient());
    const draft = this.nurseForm();
    const stampKey = `${tag}UpdatedBy` as keyof NurseFormData;
    const timeKey = `${tag}UpdatedAt` as keyof NurseFormData;

    let mergedNurse: NurseFormData = { ...base };
    if (tag === 'intradialytic') {
      if (this.canEditIntraObservations()) {
        mergedNurse.intradialyticRows = draft.intradialyticRows;
        mergedNurse.intradialyticUpdatedBy = actor;
        mergedNurse.intradialyticUpdatedAt = now;
      }
      if (this.canEditMeds()) {
        mergedNurse.medicationRows = draft.medicationRows;
        mergedNurse.medicationsUpdatedBy = actor;
        mergedNurse.medicationsUpdatedAt = now;
      }
      if (this.canEditComplications()) {
        mergedNurse.complicationRows = draft.complicationRows;
        mergedNurse.complicationsUpdatedBy = actor;
        mergedNurse.complicationsUpdatedAt = now;
      }
    } else if (tag === 'a1a2') {
      mergedNurse = {
        ...base,
        dialysisType: draft.dialysisType,
        dialysisVintage: draft.dialysisVintage,
        nextScheduledReview: draft.nextScheduledReview,
        firstDialysisDate: draft.firstDialysisDate,
        referringFacility: draft.referringFacility,
        primaryRenalDiagnosis: draft.primaryRenalDiagnosis,
        ckdStage: draft.ckdStage,
        comorbidities: draft.comorbidities,
        otherComorbidities: draft.otherComorbidities,
        allergies: draft.allergies,
        residualUrineOutput: draft.residualUrineOutput,
        usualDryWeight: draft.usualDryWeight,
        mobilityFallRisk: draft.mobilityFallRisk,
        painAssessment: draft.painAssessment,
        nutritionConcerns: draft.nutritionConcerns,
        transplantHistory: draft.transplantHistory,
        pdHistory: draft.pdHistory,
        clinicalPriorities: draft.clinicalPriorities,
        [stampKey]: actor,
        [timeKey]: now,
      };
    } else if (tag === 'e2') {
      mergedNurse = { ...base, attendanceDeviations: draft.attendanceDeviations, [stampKey]: actor, [timeKey]: now };
    } else {
      mergedNurse = { ...draft, [stampKey]: actor, [timeKey]: now };
    }

    const nextTech =
      tag === 'e1' && mergedNurse.e1Checks
        ? { ...this.techForm(), itemChecks: mergedNurse.e1Checks.map(row => ({ ...row })) }
        : undefined;
    this.state.saveUnifiedFormPatch(this.patient(), { nurseForm: mergedNurse, ...(nextTech ? { technicianForm: nextTech } : {}) }, label);
    this.saveMessage.set(`${label} saved by ${actor}.`);
  }

  saveA3A5DoctorOnly(): void {
    if (!this.canEditSection('cs_a3a5')) return;
    const actor = this.state.actorDisplay((this.role() || null) as Role | null);
    const now = new Date().toISOString();
    const base = createDefaultNurseForm(this.patient());
    const draft = this.nurseForm();
    const nextNurse: NurseFormData = {
      ...base,
      outsideDialysis: draft.outsideDialysis,
      exposureHistory: draft.exposureHistory,
      accessType: draft.accessType,
      accessSide: draft.accessSide,
      anatomicalSite: draft.anatomicalSite,
      accessLocation: draft.accessLocation,
      accessCreationDate: draft.accessCreationDate,
      lastAccessAssessmentDate: draft.lastAccessAssessmentDate,
      accessThrillBruit: draft.accessThrillBruit,
      priorAccessEvents: draft.priorAccessEvents,
      a3a5UpdatedBy: actor,
      a3a5UpdatedAt: now,
    };
    const nextDoc: DoctorFormData = {
      ...createDefaultDoctorForm(this.patient()),
      complicationRecords: this.doctorForm().complicationRecords,
    };
    this.state.saveUnifiedFormPatch(
      this.patient(),
      {
        nurseForm: nextNurse,
        doctorForm: nextDoc,
        accessLocation: nextNurse.accessLocation?.trim(),
      },
      'A3–A5 Dialysis History & Vascular Access'
    );
    this.saveMessage.set(`A3–A5 & Vascular Access saved by ${actor}.`);
  }

  saveDoctorSections(label: string): void {
    if (!this.canEditSection('cs_a6a8')) return;
    const actor = this.state.actorDisplay((this.role() || null) as Role | null);
    this.state.saveUnifiedFormPatch(this.patient(), { doctorForm: this.doctorForm() }, label);
    this.saveMessage.set(`${label} saved by ${actor}.`);
  }

  saveTechSection(label: string): void {
    const isPreUse = label.toLowerCase().includes('pre-use');
    if (!this.canEditSection(isPreUse ? 'daily_preuse' : 'daily_tech_equip')) return;
    const actor = this.state.actorDisplay((this.role() || null) as Role | null);
    const now = new Date().toISOString();
    const nextTech: TechnicianFormData = {
      ...this.techForm(),
      submittedBy: actor,
      ...(isPreUse
        ? { preUseUpdatedBy: actor, preUseUpdatedAt: now }
        : { equipmentUpdatedBy: actor, equipmentUpdatedAt: now }),
    };
    this.techForm.set(nextTech);
    this.state.saveUnifiedFormPatch(this.patient(), { technicianForm: nextTech }, label);
    this.saveMessage.set(`${label} saved by ${actor}.`);
  }

  exportCaseSheetPdf(): void {
    downloadCaseSheetPdf({
      patient: this.patient(),
      nurseForm: this.nurseForm(),
      doctorForm: this.doctorForm(),
      techForm: this.techForm(),
      machines: this.machines(),
      bookings: this.bookings(),
      signOffRows: this.medicalSignOffRows(),
    });
    this.state.showToast('Downloaded Unified Longitudinal Case Sheet PDF (6 pages).');
  }

  exportDailyHdPdf(): void {
    downloadDailyHdRecordPdf({
      patient: this.patient(),
      nurseForm: this.nurseForm(),
      doctorForm: this.doctorForm(),
      techForm: this.techForm(),
      machines: this.machines(),
      bookings: this.bookings(),
      turnover: this.turnoverSummary(),
      dailySignOff: this.dailySignOffSummary(),
    });
    this.state.showToast('Downloaded B1 Daily Haemodialysis Record PDF (4 pages).');
  }
}
