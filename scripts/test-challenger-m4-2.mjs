import fs from 'fs';
import path from 'path';

// Core clinical engines and utilities
import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry.ts';
import { ClinicalSummaryEngine } from '../src/services/clinicalEngine/summaryEngine.ts';
import { Nom004AuditEngine } from '../src/services/clinicalEngine/nom004Audit.ts';
import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  getDefaultTab,
  canPerform,
  canAccessSection,
  canAccessTab,
  canWriteTab,
  normalizeClinicalTab,
  ROLE_LABELS,
} from '../src/constants/permissions.ts';
import {
  canCreatePharmacyRequest,
  requestAreaForRole,
} from '../src/types/pharmacy.ts';
import {
  requiresAltaNote,
  ALTA_MOTIVOS,
  CLINICAL_EVENT_LABELS,
} from '../src/constants/clinicalWorkflow.ts';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  hasHistoriaClinicaInicial,
  groupEventsByDay,
  currentVisitEvents,
} from '../src/utils/clinicalEvents.ts';
import {
  ROLE_PREVIEW_KEY,
  LEGACY_ROLE_PREVIEW_KEY,
  loadStoredRolePreview,
} from '../src/hooks/useRoleSimulation.ts';

console.log("Imports successfully resolved.");
