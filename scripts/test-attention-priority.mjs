import assert from 'node:assert/strict';
import {
  buildRoleAttentionItems,
  clinicalTabAlertsForPatient,
  highestPriority,
} from '../src/constants/attention.ts';

const basePatient = {
  id: 'p1',
  nombre: 'Ana Pérez',
  fechaIngreso: '2026-09-04',
  prioridad: 'Rojo',
  estado: 'Registrado',
  aseguradora: 'Privado',
  edad: 40,
};

const items = buildRoleAttentionItems({
  role: 'medico',
  patients: [basePatient],
  unreadMessages: 2,
  pharmacyPending: 0,
  connectionError: 'Sin red',
  latestAnnouncement: null,
  allowedSections: ['inicio', 'urgencias', 'pacientes', 'reportes', 'comunicacion'],
});

assert.equal(items[0].priority, 'critical');
assert.ok(items.some((i) => i.id === 'sys:connection'));
assert.ok(items.some((i) => i.id === 'triage:rojo'));
assert.ok(items.some((i) => i.id === 'hc:missing'));
assert.ok(items.some((i) => i.id === 'chat:unread'));
assert.equal(highestPriority(items), 'critical');

const farm = buildRoleAttentionItems({
  role: 'farmacia',
  patients: [{ ...basePatient, prioridad: 'Verde', estado: 'En espera de medicamentos' }],
  unreadMessages: 0,
  pharmacyPending: 4,
  connectionError: null,
  latestAnnouncement: null,
  allowedSections: ['farmacia', 'urgencias', 'comunicacion'],
});
assert.ok(farm.some((i) => i.id === 'farm:pending' && i.section === 'farmacia'));
assert.ok(!farm.some((i) => i.id === 'hc:missing'));

const tabAlerts = clinicalTabAlertsForPatient(
  { ...basePatient, historiaClinicaCompleta: false, estado: 'En toma de signos vitales' },
  ['signos', 'nota', 'receta'],
);
assert.equal(tabAlerts.signos, 'high');
assert.ok(tabAlerts.nota === 'high' || tabAlerts.nota === 'critical');

console.log('attention-priority: ok');
