const fs = require('fs');

const rawLines = fs.readFileSync('.agents/explorer_survey5_3/raw_nom_matches.txt', 'utf8').split('\n').filter(Boolean);

const uiMatches = [];
const internalMatches = [];

// Keywords indicating internal code / schema / types / imports
const isInternalCode = (line, text) => {
  if (text.startsWith('import ') || text.startsWith('export type ') || text.startsWith('export interface ')) return true;
  if (text.includes('historiaClinicaNom004?:') || text.includes('.historiaClinicaNom004')) return true;
  if (text.includes('patient.historiaClinicaNom004')) return true;
  if (text.includes('NotaMedicaNom004') && !text.includes('<') && !text.includes('title=') && !text.includes('label:')) {
    if (text.startsWith('const ') || text.startsWith('let ') || text.startsWith('function ') || text.includes(': NotaMedicaNom004') || text.includes('as (keyof NotaMedicaNom004)')) {
      return true;
    }
  }
  if (text.startsWith('//') || text.startsWith('*') || text.startsWith('/*')) {
    return true; // code comment
  }
  if (text.includes("nom004: 'write'") || text.includes("nom004: 'read'") || text.includes("'nom004'")) {
    // tab id or permission id
    if (!text.includes('label:')) return true;
  }
  if (text.includes('emptyNotaNom004') || text.includes('mergeNom004') || text.includes('acheSwiftToNom004')) {
    if (!text.includes('label:') && !text.includes('title=')) return true;
  }
  if (text.includes('nom004ScoreTotal') || text.includes('nom004ScorePromedio')) {
    if (!text.includes('Auditoría NOM-004') && !text.includes('Cumplimiento NOM-004')) return true;
  }
  if (text.includes('Nom004AuditEngine') || text.includes('Nom004AuditResult') || text.includes('Nom004CheckItem')) {
    return true;
  }
  if (text.includes('nom024BaseStyles') || text.includes('nom024Header(') || text.includes('nom024PatientBar(') || text.includes('nom024SignBlock(') || text.includes('nom024Footer(') || text.includes('openNom024Win(')) {
    return true;
  }
  return false;
};

for (const raw of rawLines) {
  const firstColon = raw.indexOf(':');
  const secondColon = raw.indexOf(':', firstColon + 1);
  const file = raw.substring(0, firstColon);
  const lineNum = parseInt(raw.substring(firstColon + 1, secondColon));
  const content = raw.substring(secondColon + 1).trim();

  if (isInternalCode(file, content)) {
    internalMatches.push({ file, lineNum, content });
  } else {
    uiMatches.push({ file, lineNum, content });
  }
}

console.log(`UI/User-visible potential candidates: ${uiMatches.length}`);
console.log(`Internal code/schema/types/comments: ${internalMatches.length}`);

fs.writeFileSync('.agents/explorer_survey5_3/nom_ui_matches.json', JSON.stringify(uiMatches, null, 2));
fs.writeFileSync('.agents/explorer_survey5_3/nom_internal_matches.json', JSON.stringify(internalMatches, null, 2));
