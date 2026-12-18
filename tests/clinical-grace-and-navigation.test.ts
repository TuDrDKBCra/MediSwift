import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CLINICAL_NOTE_GRACE_MS,
  evaluateClinicalNoteGrace,
  extractServerOrIsoMs,
} from '../src/services/clinicalNoteGrace';
import {
  isSectionPermitted,
  resolveDeepLinkSection,
  resolveFallbackSection,
  sanitizeModuloQueryUrl,
} from '../src/utils/navigationGuard';
import type { AppSection } from '../src/constants/navigation';

test('1. Borrador antiguo (creado hace 4h) permanece editable antes de la firma', () => {
  const now = 1_770_000_000_000;
  const created4hAgo = new Date(now - 4 * 60 * 60 * 1000).toISOString();
  const res = evaluateClinicalNoteGrace(
    {
      status: 'borrador',
      isLocked: false,
      createdAt: created4hAgo,
      createdAtServer: { seconds: Math.floor((now - 4 * 60 * 60 * 1000) / 1000), nanoseconds: 0 },
    },
    now,
  );

  assert.equal(res.reason, 'draft');
  assert.equal(res.canEdit, true);
  assert.equal(res.canSoftDelete, true);
  assert.equal(res.canAppendAddendum, false);
});

test('2. Cierre reciente sobre borrador antiguo habilita gracia de 30m desde signedAtServer', () => {
  const now = 1_770_000_000_000;
  const created4hAgoMs = now - 4 * 60 * 60 * 1000;
  const signed5mAgoMs = now - 5 * 60 * 1000;

  const res = evaluateClinicalNoteGrace(
    {
      status: 'cerrada',
      isLocked: true,
      createdAt: new Date(created4hAgoMs).toISOString(),
      createdAtServer: { seconds: Math.floor(created4hAgoMs / 1000), nanoseconds: 0 },
      signedAtServer: { toMillis: () => signed5mAgoMs },
      closedAt: new Date(signed5mAgoMs).toISOString(),
    },
    now,
  );

  assert.equal(res.reason, 'within_grace');
  assert.equal(res.withinGrace, true);
  assert.equal(res.canEdit, true);
  assert.equal(res.canSoftDelete, true);
  assert.equal(res.canAppendAddendum, true);
  assert.equal(res.graceReferenceMs, signed5mAgoMs);
  assert.equal(res.remainingMs, CLINICAL_NOTE_GRACE_MS - 5 * 60 * 1000);
});

test('3. Fuera de plazo desde firma (>30m): edición/borrado rechazados, adenda permitida y override admin', () => {
  const now = 1_770_000_000_000;
  const signed31mAgoMs = now - 31 * 60 * 1000;

  const clinician = evaluateClinicalNoteGrace(
    {
      status: 'cerrada',
      isLocked: true,
      createdAt: new Date(now - 60 * 60 * 1000).toISOString(),
      signedAtServer: { seconds: Math.floor(signed31mAgoMs / 1000), nanoseconds: 0 },
      closedAt: new Date(signed31mAgoMs).toISOString(),
    },
    now,
    { isAdmin: false },
  );

  assert.equal(clinician.reason, 'grace_expired');
  assert.equal(clinician.withinGrace, false);
  assert.equal(clinician.canEdit, false);
  assert.equal(clinician.canSoftDelete, false);
  assert.equal(clinician.canAppendAddendum, true);
  assert.equal(clinician.remainingMs, 0);

  const admin = evaluateClinicalNoteGrace(
    {
      status: 'cerrada',
      isLocked: true,
      signedAtServer: { seconds: Math.floor(signed31mAgoMs / 1000), nanoseconds: 0 },
    },
    now,
    { isAdmin: true },
  );

  assert.equal(admin.reason, 'admin_override');
  assert.equal(admin.canEdit, true);
  assert.equal(admin.canSoftDelete, true);
  assert.equal(admin.canAppendAddendum, true);
});

test('4. extractServerOrIsoMs soporta Timestamp, Date, epoch ms e ISO', () => {
  const ms = 1_770_123_456_789;
  assert.equal(extractServerOrIsoMs({ toMillis: () => ms }), ms);
  assert.equal(extractServerOrIsoMs({ seconds: 1770123456, nanoseconds: 789000000 }), ms);
  assert.equal(extractServerOrIsoMs(new Date(ms)), ms);
  assert.equal(extractServerOrIsoMs(ms), ms);
  assert.equal(extractServerOrIsoMs(new Date(ms).toISOString()), ms);
  assert.equal(extractServerOrIsoMs(null), 0);
});

test('5. Deep links validan allowedSections además del rol y redirigen módulos deshabilitados', () => {
  const tenantAllowedSinFarmacia: AppSection[] = ['inicio', 'urgencias', 'pacientes', 'comunicacion'];

  // Módulo habilitado y rol autorizado -> pasa sin redirección
  const allowedRes = resolveDeepLinkSection({
    section: 'urgencias',
    effectiveRole: 'medico',
    allowedSections: tenantAllowedSinFarmacia,
    defaultLanding: 'inicio',
  });
  assert.equal(allowedRes.section, 'urgencias');
  assert.equal(allowedRes.redirected, false);

  // Módulo permitido por rol ('farmacia') pero DESHABILITADO en la clínica (fuera de allowedSections) -> redirige
  const disabledModuleRes = resolveDeepLinkSection({
    section: 'farmacia',
    effectiveRole: 'administradora',
    isSuperAdmin: true,
    allowedSections: tenantAllowedSinFarmacia,
    defaultLanding: 'inicio',
  });
  assert.equal(disabledModuleRes.redirected, true);
  assert.equal(disabledModuleRes.reason, 'redirected_disabled_or_forbidden');
  assert.equal(tenantAllowedSinFarmacia.includes(disabledModuleRes.section), true);
  assert.equal(disabledModuleRes.section, 'inicio');

  // Rol sin permiso aunque esté en lista (p.ej. medico intentando 'usuarios' o 'ceo_console')
  const roleDeniedRes = resolveDeepLinkSection({
    section: 'usuarios',
    effectiveRole: 'medico',
    allowedSections: ['inicio', 'urgencias', 'usuarios'],
    defaultLanding: 'inicio',
  });
  assert.equal(roleDeniedRes.redirected, true);
  assert.equal(roleDeniedRes.section, 'inicio');

  // Nunca queda pantalla vacía si defaultLanding tampoco está permitido
  const fallback = resolveFallbackSection({
    effectiveRole: 'recepcionista',
    allowedSections: ['urgencias', 'agenda'],
    defaultLanding: 'reportes',
  });
  assert.equal(isSectionPermitted({
    section: fallback,
    effectiveRole: 'recepcionista',
    allowedSections: ['urgencias', 'agenda'],
  }), true);
  assert.equal(fallback, 'urgencias');
});

test('6. sanitizeModuloQueryUrl preserva ?tenant= / ?clinic= sin tocar selección de institución', () => {
  const updated = sanitizeModuloQueryUrl(
    'https://mediswift-hospital.web.app/?tenant=clinic-a&modulo=farmacia#top',
    'inicio',
  );
  assert.equal(updated, '/?tenant=clinic-a&modulo=inicio#top');

  const noChange = sanitizeModuloQueryUrl(
    'https://mediswift-hospital.web.app/?clinic=clinic-b',
    'inicio',
  );
  assert.equal(noChange, null);
});

test('7. Guardrails estáticos de Fase 5 (signedAtServer en clinicalNotes y allowedSections en useAppNavigation)', () => {
  const notesSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/clinicalNotesService.ts'),
    'utf8',
  );
  assert.equal(notesSrc.includes('signedAtServer: serverTimestamp()'), true);
  assert.equal(notesSrc.includes('evaluateClinicalNoteGrace'), true);

  const navSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useAppNavigation.ts'),
    'utf8',
  );
  assert.equal(navSrc.includes('allowedSections,'), true);
  assert.equal(navSrc.includes('isSectionPermitted'), true);
  assert.equal(navSrc.includes('resolveDeepLinkSection'), true);
  assert.equal(navSrc.includes('tenantService'), false, 'Guard de navegación nunca debe tocar tenantService');
  assert.equal(navSrc.includes('sessionStorage'), false, 'Guard de navegación nunca debe alterar almacenamiento de tenant');
});
