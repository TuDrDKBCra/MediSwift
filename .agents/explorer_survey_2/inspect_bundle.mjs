import fs from 'node:fs';
import path from 'node:path';

const dist = './dist/assets';
const files = fs.readdirSync(dist);
const indexJs = files.find(f => f.startsWith('index-') && f.endsWith('.js'));
const content = fs.readFileSync(path.join(dist, indexJs), 'utf8');

console.log('Index JS file:', indexJs);
console.log('Total length:', (content.length / 1024).toFixed(2), 'KB');

const checks = [
  'firebase',
  'getFirestore',
  'getAuth',
  'getStorage',
  'signInWithEmailAndPassword',
  'React',
  'useState',
  'HistoriaClinicaSuite',
  'PharmacyView',
  'ReportsView',
  'UsersAdminView',
  'AseguradorasAdminView',
  'ServicePricesView',
  'AppCustomizerView',
  'GeneralSettingsView',
  'ChatView',
  'PatientHistoryView',
  'SignosVitalesTab',
  'NotaMedicaTab',
  'SolicitudesTab',
  'RecetaTab',
  'FinanzasTab',
  'Nom004Tab',
  'InformeAseguradoraTab',
  'SegurosHub',
  'ReceptionModal',
  'PatientEditModal',
  'ConfirmationModal',
  'CIE10_URGENCIAS',
  'somatometry'
];

for (const check of checks) {
  const count = (content.match(new RegExp(check, 'g')) || []).length;
  console.log(`${check.padEnd(28)}: ${count} occurrences`);
}
