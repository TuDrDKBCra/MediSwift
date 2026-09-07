# NOM 004 / 024 Full Audit Across src/

Total Occurrences: 371
Total Files: 70

### File: `src/components/ConsentimientoTab.tsx` (5 occurrences)
- Line 171: `const docTitle = templateTitle || activeTemplate.documentTitle || 'CONSENTIMIENTO INFORMADO (NOM-004-SSA3-2012 NUMERAL 10.1)';`
- Line 204: `badge: 'NOM-004 NUMERAL 10.1',`
- Line 230: `subtitle="NOM-004-SSA3-2012 numeral 10.1 — Seleccione una plantilla predefinida o capture un consentimiento personalizado."`
- Line 417: `<span>Autoriza atención de contingencias / urgencias derivadas del acto (NOM-004 10.1.1.7)</span>`
- Line 471: `<HisPanel title="Consentimientos Informados del Expediente" subtitle="Cerrados = inmutables (NOM-004). Visualice o imprima cualquier consentimiento emitido.">`

### File: `src/components/InformeAseguradoraTab.tsx` (3 occurrences)
- Line 24: `onOpenClinical?: (tab: 'nota' | 'nom004') => void;`
- Line 67: `!!patient.historiaClinicaNom004 &&`
- Line 68: `Object.values(patient.historiaClinicaNom004).some((v) => String(v ?? '').trim());`

### File: `src/components/InsurerPdfPanel.tsx` (3 occurrences)
- Line 6: `import { NOM004_SECTIONS } from '../types/nom004';`
- Line 31: `const hc = patient.historiaClinicaNom004;`
- Line 124: `{NOM004_SECTIONS.filter((s) => PREVIEW_KEYS.includes(s.key as typeof PREVIEW_KEYS[number]))`

### File: `src/components/LoginScreen.tsx` (1 occurrences)
- Line 280: `Sistema seguro para Urgencias y Hospitalización · NOM-004 / NOM-024`

### File: `src/components/Nom004Tab.tsx` (18 occurrences)
- Line 7: `import { NOM004_SECTIONS, parseNotaFromPatient } from '../types/nom004';`
- Line 12: `import { Nom024PrintModal } from './clinical/Nom024PrintModal';`
- Line 44: `export function Nom004Tab({ patient, theme, profile }: Props) {`
- Line 47: `const [showNom024Modal, setShowNom024Modal] = useState(false);`
- Line 51: `patient.historiaClinicaNom004,`
- Line 54: `}, [patient.historiaClinicaNom004, patient.notaMedica]);`
- Line 133: `documentTitle: 'HISTORIA CLÍNICA HOSPITALARIA COMPLETA (NOM-004)',`
- Line 134: `documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 / NOM-024-SSA3-2012',`
- Line 147: `subtitle="NOM-004 · Documentos clínicos del hospital (no es informe de aseguradora ni cobranza)"`
- Line 152: `onClick={() => setShowNom024Modal(true)}`
- Line 154: `title="Abrir catálogo oficial de los 8 formatos clínicos NOM-024 (Indicaciones, Evolución, Interconsulta, etc.)"`
- Line 157: `<span>Formatos NOM-024 (8 Docs)</span>`
- Line 257: `<Section title="HISTORIA CLÍNICA (NOM-004)" theme={theme}>`
- Line 258: `{NOM004_SECTIONS.map((s) => {`
- Line 309: `{/* Modal de Impresión de los 8 Documentos NOM-024 */}`
- Line 310: `<Nom024PrintModal`
- Line 311: `isOpen={showNom024Modal}`
- Line 312: `onClose={() => setShowNom024Modal(false)}`

### File: `src/components/NotaMedicaTab.tsx` (18 occurrences)
- Line 17: `import { parseNotaFromPatient, compileNotaMedicaText } from '../types/nom004';`
- Line 54: `{ id: 'hc', label: 'Historia clínica (NOM-004)' },`
- Line 190: `converted.historiaClinicaNom004,`
- Line 226: `detalle: `Addendum a nota cerrada (${docTipo}) — NOM-004 5.10`,`
- Line 271: `patient.historiaClinicaNom004,`
- Line 314: `patient.historiaClinicaNom004,`
- Line 361: `detalle: 'Cerró y firmó la nota clínica (NOM-004 5.10–5.11)',`
- Line 371: `patient.historiaClinicaNom004,`
- Line 433: `: 'HISTORIA CLÍNICA GENERAL (NOM-004)',`
- Line 434: `documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 / NOM-024-SSA3-2012',`
- Line 447: `const alergias = patient.historiaClinicaNom004?.alergias || patient.acheSwift?.data?.alergias_lista;`
- Line 485: `title="Cierra la nota vigente. Lo que sigue es addendum, no tachadura (NOM-004 5.10)"`
- Line 588: `Bitácora NOM-024`
- Line 614: `Borrador abierto — pulse «Cerrar y firmar» para inmutabilidad NOM-004 5.10–5.11.`
- Line 635: `if (n.kind === 'historia_clinica' && patient.historiaClinicaNom004) {`
- Line 639: `patient.historiaClinicaNom004,`
- Line 683: `<p className={`font-bold mb-1.5 ${theme.text}`}>Bitácora NOM-024</p>`
- Line 756: `patient.historiaClinicaNom004,`

### File: `src/components/PatientVisitHub.tsx` (7 occurrences)
- Line 25: `import { Nom024PrintModal } from './clinical/Nom024PrintModal';`
- Line 55: `const [showNom024Modal, setShowNom024Modal] = useState(false);`
- Line 303: `onClick={() => setShowNom024Modal(true)}`
- Line 551: `{/* Modal de Impresión Oficial NOM-024 */}`
- Line 552: `<Nom024PrintModal`
- Line 553: `isOpen={showNom024Modal}`
- Line 554: `onClose={() => setShowNom024Modal(false)}`

### File: `src/components/RecetaTab.tsx` (4 occurrences)
- Line 71: `const fromNom = patient.historiaClinicaNom004?.alergias || '';`
- Line 72: `const fromApp = patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';`
- Line 74: `}, [patient.historiaClinicaNom004]);`
- Line 268: `documentSubtitle: 'Dispensación Intrahospitalaria y Ambulatoria · NOM-004-SSA3-2012',`

### File: `src/components/RestrictedAccessModal.tsx` (1 occurrences)
- Line 30: `<strong>NOM-024-SSA3-2012:</strong> El acceso a la información clínica y administrativa está estrictamente regulado y auditado por seguridad del paciente.`

### File: `src/components/ResumenClinicoModal.tsx` (2 occurrences)
- Line 3: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 25: `nota: NotaMedicaNom004;`

### File: `src/components/SegurosHub.tsx` (1 occurrences)
- Line 38: `onOpenPatientTab?: (tab: 'informe' | 'finanzas' | 'nota' | 'nom004') => void;`

### File: `src/components/SolicitudesTab.tsx` (2 occurrences)
- Line 225: `patient.historiaClinicaNom004?.padecimientoActual ||`
- Line 566: `patient.historiaClinicaNom004?.padecimientoActual ||`

### File: `src/components/analytics/AnalyticsEpidemiology.tsx` (2 occurrences)
- Line 36: `const rawDx = typeof p.diagnostico === 'string' ? p.diagnostico : typeof p.notaMedica === 'string' ? p.notaMedica : p.historiaClinicaNom004?.diagnostico || '';`
- Line 38: `const cie = (p.historiaClinicaNom004?.codigoCie10 || '').toUpperCase();`

### File: `src/components/analytics/AnalyticsExecutiveCockpit.tsx` (4 occurrences)
- Line 22: `nom004ScorePromedio: number;`
- Line 137: `{/* 5. Calidad NOM-004 */}`
- Line 141: `Auditoría NOM-004`
- Line 148: `{metrics.nom004ScorePromedio}%`

### File: `src/components/analytics/AnalyticsExportTools.ts` (4 occurrences)
- Line 16: `nom004ScorePromedio: number;`
- Line 36: `['Cumplimiento NOM-004 Promedio', `${metrics.nom004ScorePromedio}%`, '% completitud'],`
- Line 57: `'CIE-10': p.historiaClinicaNom004?.codigoCie10 || '',`
- Line 162: `p.historiaClinicaNom004?.codigoCie10 || '',`

### File: `src/components/analytics/AnalyticsQualityAudit.tsx` (5 occurrences)
- Line 17: `// Auditoría NOM-004 de todos los pacientes en el conjunto de datos`
- Line 31: `const nota = p.historiaClinicaNom004 || {`
- Line 79: `{/* 1. Score Global NOM-004 y Resumen */}`
- Line 83: `Cumplimiento NOM-004 Global`
- Line 89: `Estándar NOM-004-SSA3-2012`

### File: `src/components/clinical/AcheSwiftLauncher.tsx` (1 occurrences)
- Line 16: `{ id: 'hc', label: 'Historia Clínica Adulto (NOM-004)' },`

### File: `src/components/clinical/ClinicalActionDropdown.tsx` (10 occurrences)
- Line 4: `import type { NotaMedicaNom004 } from '../../types/nom004';`
- Line 39: `nota?: NotaMedicaNom004;`
- Line 41: `onOpenNom024Modal?: () => void;`
- Line 51: `onOpenNom024Modal,`
- Line 199: `// 2. NOTAS CLÍNICAS NOM-004 / NOM-024`
- Line 298: `// 4. MODAL NOM-024 Y EDITOR DE FORMATOS`
- Line 299: `case 'open_nom024_modal':`
- Line 300: `if (onOpenNom024Modal) onOpenNom024Modal();`
- Line 594: `{onOpenNom024Modal && (`
- Line 597: `onClick={() => handleAction('open_nom024_modal')}`

### File: `src/components/clinical/FormatoEditorModal.tsx` (2 occurrences)
- Line 4: `import type { NotaMedicaNom004 } from '../../types/nom004';`
- Line 30: `nota?: NotaMedicaNom004;`

### File: `src/components/clinical/HistoriaClinicaSuite.tsx` (39 occurrences)
- Line 8: `NOM004_SECTIONS,`
- Line 9: `type NotaMedicaNom004,`
- Line 11: `} from '../../types/nom004';`
- Line 18: `import { Nom024PrintModal } from './Nom024PrintModal';`
- Line 47: `import { acheSwiftToNom004 } from '../../utils/acheSwiftAdapter';`
- Line 68: `nomKey?: keyof NotaMedicaNom004;`
- Line 84: `const [nota, setNota] = useState<NotaMedicaNom004>(() =>`
- Line 86: `patient.historiaClinicaNom004,`
- Line 91: `const [showNom024Modal, setShowNom024Modal] = useState(false);`
- Line 100: `const [lastFocusedField, setLastFocusedField] = useState<keyof NotaMedicaNom004>('motivoConsulta');`
- Line 104: `() => hasNotaData(patient.historiaClinicaNom004, legacyNota),`
- Line 105: `[patient.historiaClinicaNom004, legacyNota],`
- Line 122: `// Auditoría NOM-004 en tiempo real mediante ClinicalEngine`
- Line 129: `const parsed = parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota);`
- Line 134: `}, [patient.id, patient.historiaClinicaNom004, legacyNota]);`
- Line 145: `const converted = acheSwiftToNom004(msg.payload as any);`
- Line 180: `const payload: NotaMedicaNom004 = {`
- Line 196: `historiaClinicaNom004: payload,`
- Line 231: `const updateField = (key: keyof NotaMedicaNom004, value: string) => {`
- Line 245: `const appendToField = (key: keyof NotaMedicaNom004, phrase: string) => {`
- Line 255: `const setFieldDirect = (key: keyof NotaMedicaNom004, phrase: string) => {`
- Line 260: `const clearSection = (key: keyof NotaMedicaNom004) => {`
- Line 469: `const payload: NotaMedicaNom004 = {`
- Line 475: `historiaClinicaNom004: payload,`
- Line 483: `setNota(parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota));`
- Line 490: `// 11 Secciones de la Historia Clínica NOM-004 con estado dinámico de llenado`
- Line 492: `// Referencia al array de NOM004_SECTIONS para auditoría estricta`
- Line 493: `const _nomSectionsCount = NOM004_SECTIONS.length;`
- Line 688: `{/* Botones de Acción Rápida (Autorellenar NEG + NOM-024 + Herramientas) */}`
- Line 708: `onOpenNom024Modal={() => setShowNom024Modal(true)}`
- Line 753: `onClick={() => downloadHistoriaClinicaDocx({ ...patient, historiaClinicaNom004: nota }, profile, nota)}`
- Line 762: `{/* Desglose de Auditoría NOM-004 */}`
- Line 768: `<span>Auditoría de Calidad del Expediente Clínico (NOM-004)</span>`
- Line 828: `title="Historia clínica NOM-004"`
- Line 857: `title="Generar y previsualizar expediente clínico oficial NOM-004 en PDF"`
- Line 1871: `NOM-004-SSA3-2012 / NOM-024-SSA3-2012`
- Line 1891: `<Nom024PrintModal`
- Line 1892: `isOpen={showNom024Modal}`
- Line 1893: `onClose={() => setShowNom024Modal(false)}`

### File: `src/components/clinical/Nom024PrintModal.tsx` (15 occurrences)
- Line 4: `import type { NotaMedicaNom004 } from '../../types/nom004';`
- Line 35: `nota?: NotaMedicaNom004;`
- Line 49: `export function Nom024PrintModal({`
- Line 62: `// Lista de los 8 formatos NOM-024 con sus manejadores`
- Line 68: `nomCode: 'NOM-024 · Cláusula 6.8',`
- Line 115: `nomCode: 'NOM-024 · Cláusula 6.2',`
- Line 141: `nomCode: 'NOM-024 · Cláusula 6.3',`
- Line 170: `nomCode: 'NOM-024 · Cláusula 6.1',`
- Line 184: `nomCode: 'NOM-024 · Cláusula 6.7',`
- Line 212: `nomCode: 'NOM-024 · Cláusula 10.1',`
- Line 238: `nomCode: 'NOM-024 · Cláusula 6.9',`
- Line 262: `nomCode: 'NOM-024 · Cláusula 6.5',`
- Line 303: `aria-labelledby="nom024-modal-title"`
- Line 312: `<h2 id="nom024-modal-title" className="text-base font-black uppercase tracking-wide">`
- Line 313: `Documentos Clínicos NOM-024-SSA3-2012`

### File: `src/components/clinical/TelemetryGlanceBar.tsx` (3 occurrences)
- Line 84: `const nomAlergias = patient.historiaClinicaNom004?.alergias || '';`
- Line 85: `const patAlergias = patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';`
- Line 110: `}, [signos, patient.historiaClinicaNom004]);`

### File: `src/components/layout/ExecutivePresentationModal.tsx` (1 occurrences)
- Line 28: `? 'Presentación Técnica & NOM-004 — Ache-Swift EMR v2.5'`

### File: `src/components/layout/PlatformStatusModal.tsx` (2 occurrences)
- Line 66: `<strong>Clinical Core API & NOM-004:</strong> Expediente clínico digital, auditoría automática en vivo (0-100%) y síntesis estructurada SOAP.`
- Line 136: `<strong>Garantía de Estabilidad:</strong> La base operativa asistencial (urgencias, expediente NOM-004, farmacia y aseguradoras) opera de manera autónoma y segura en la nube de Google Firebase con alta disponibilidad 99.9%.`

### File: `src/components/layout/UrgenciasWorkspace.tsx` (3 occurrences)
- Line 16: `import { Nom004Tab } from '../Nom004Tab';`
- Line 244: `{activeTab === 'nom004' && (`
- Line 245: `<Nom004Tab patient={activePatient} theme={theme} profile={uiProfile} />`

### File: `src/components/modals/AccountSettingsModal.tsx` (1 occurrences)
- Line 242: `Gestione sus credenciales de firma NOM-004, subcuentas clínicas y roles`

### File: `src/components/modals/IdentitySelectModal.tsx` (1 occurrences)
- Line 73: `Seleccione el/la operador/a para registrar firmas NOM-004 y notas clínicas`

### File: `src/components/modals/StaffAdminModals.tsx` (2 occurrences)
- Line 120: `Configure los accesos, credenciales oficiales NOM-004 y turnos de atención`
- Line 190: `Requerido NOM-004`

### File: `src/constants/brandMeta.ts` (1 occurrences)
- Line 10: `export const BRAND_FOOTER = `${BRAND_NAME} · ${BRAND_LOCATION} · NOM-004 / NOM-024`;`

### File: `src/constants/catalogs.ts` (2 occurrences)
- Line 158: `hint: 'Signos vitales, historia clínica, solicitudes (con consentimiento), receta y resumen NOM-004',`
- Line 167: `{ id: 'nom004', label: 'Resumen NOM-004', iconKey: 'nom004', group: 'clinica' as const, shortcut: '5' },`

### File: `src/constants/clinicalWorkflow.ts` (2 occurrences)
- Line 97: `label: 'Historia clínica (NOM-004)',`
- Line 104: `description: 'NOM-004 numeral 10.1 — dentro de Solicitudes',`

### File: `src/constants/consentTemplates.ts` (2 occurrences)
- Line 3: `* Conforme a NOM-004-SSA3-2012 (Numeral 10.1) y NOM-024-SSA3-2012`
- Line 95: `'Garantizar la confidencialidad, trazabilidad y continuidad de la atención médica hospitalaria en estricto cumplimiento de la LFPDPPP, NOM-004-SSA3-2012 y NOM-024-SSA3-2012.',`

### File: `src/constants/hospitalBranding.ts` (2 occurrences)
- Line 3: `* Basado en las plantillas y formatos clínicos de AcheSwift y NOM-004-SSA3-2012 / NOM-024-SSA3-2012.`
- Line 13: `export const HOSPITAL_LEGAL_NOTE = 'Documento Clínico Confidencial · Cumplimiento NOM-004-SSA3-2012 / NOM-024-SSA3-2012';`

### File: `src/constants/icons.tsx` (1 occurrences)
- Line 107: `nom004: ClipboardList,`

### File: `src/constants/permissions.ts` (7 occurrences)
- Line 86: `nom004: 'write',`
- Line 98: `nom004: 'read',`
- Line 110: `nom004: 'read',`
- Line 126: `nom004: 'read',`
- Line 140: `nom004: 'write',`
- Line 166: `nom004: 'write',`
- Line 185: `'nom004',`

### File: `src/hooks/useInactivityTimeout.ts` (1 occurrences)
- Line 13: `* Hook de seguridad hospitalaria (NOM-024-SSA3 / NOM-004-SSA3):`

### File: `src/hooks/usePatients.ts` (1 occurrences)
- Line 52: `dx: patient.diagnostico || patient.historiaClinicaNom004?.diagnostico || '',`

### File: `src/services/PdfExportService.ts` (1 occurrences)
- Line 84: `const hc = patient.historiaClinicaNom004;`

### File: `src/services/acheSwiftSyncService.ts` (1 occurrences)
- Line 220: `dx: patient.diagnostico || patient.historiaClinicaNom004?.diagnostico || '',`

### File: `src/services/billingEngine.ts` (2 occurrences)
- Line 234: `patient.historiaClinicaNom004?.tratamientoPlan || '',`
- Line 235: `patient.historiaClinicaNom004?.motivoConsulta || '',`

### File: `src/services/clinicalEngine/index.ts` (3 occurrences)
- Line 3: `import { Nom004AuditEngine } from './nom004Audit';`
- Line 9: `export { Nom004AuditEngine } from './nom004Audit';`
- Line 18: `audit: Nom004AuditEngine,`

### File: `src/services/clinicalEngine/nom004Audit.ts` (9 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../../types/nom004';`
- Line 4: `import type { Nom004AuditResult, Nom004CheckItem } from './types';`
- Line 6: `export class Nom004AuditEngine {`
- Line 8: `* Realiza una auditoría de completitud de la nota de consulta (NOM-004-SSA3-2012).`
- Line 13: `nota: Partial<NotaMedicaNom004>,`
- Line 16: `): Nom004AuditResult {`
- Line 17: `const items: Nom004CheckItem[] = [];`
- Line 193: `let nivel: Nom004AuditResult['nivel'] = 'incompleto';`
- Line 203: `if (!hasPronostico) sugerencias.push('Incluya el pronóstico (NOM-004 numeral 6.1 / 8.2).');`

### File: `src/services/clinicalEngine/summaryEngine.ts` (4 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../../types/nom004';`
- Line 28: `* Genera la fraseología de antecedentes según estándar NOM-004`
- Line 30: `static formatClinicalNegations(nota: Partial<NotaMedicaNom004>): {`
- Line 49: `nota: NotaMedicaNom004,`

### File: `src/services/clinicalEngine/types.ts` (4 occurrences)
- Line 65: `* Auditoría de cumplimiento NOM-004-SSA3-2012`
- Line 67: `export interface Nom004CheckItem {`
- Line 76: `export interface Nom004AuditResult {`
- Line 80: `items: Nom004CheckItem[];`

### File: `src/types.ts` (6 occurrences)
- Line 1: `import type { NotaMedicaNom004 } from './types/nom004';`
- Line 5: `export type { NotaMedicaNom004 };`
- Line 69: `historiaClinicaNom004?: NotaMedicaNom004;`
- Line 70: `/** true cuando se capturó nota médica inicial / HC NOM-004. */`
- Line 87: `/** Bitácora NOM-024: quién consultó, editó, anuló o restauró. */`
- Line 96: `/** true cuando la nota vigente está cerrada (NOM-004 5.10–5.11). */`

### File: `src/types/auth.ts` (1 occurrences)
- Line 18: `| 'nom004'`

### File: `src/types/clinicalNote.ts` (1 occurrences)
- Line 1: `/** Notas clínicas inmutables (NOM-004 5.10–5.11) y consentimiento 10.1. */`

### File: `src/types/nom004.ts` (10 occurrences)
- Line 73: `export interface NotaMedicaNom004 {`
- Line 93: `export const NOM004_SECTIONS: { key: keyof NotaMedicaNom004; label: string; rows: number }[] = [`
- Line 107: `export function emptyNotaNom004(): NotaMedicaNom004 {`
- Line 129: `export function autorellenarNegados(nota: NotaMedicaNom004): NotaMedicaNom004 {`
- Line 154: `export function compileNotaMedicaText(nota: NotaMedicaNom004): string {`
- Line 207: `historia?: NotaMedicaNom004,`
- Line 209: `): NotaMedicaNom004 {`
- Line 211: `return { ...emptyNotaNom004(), ...historia };`
- Line 213: `if (!legacy?.trim()) return emptyNotaNom004();`
- Line 214: `return { ...emptyNotaNom004(), padecimientoActual: legacy };`

### File: `src/utils/acheSwiftAdapter.ts` (19 occurrences)
- Line 2: `import type { NotaMedicaNom004, PediatricoInfo, SomatometriaInfo } from '../types/nom004.ts';`
- Line 3: `import { compileNotaMedicaText } from '../types/nom004.ts';`
- Line 55: `// Clínica NOM-004`
- Line 349: `function mergeNom004(incoming: NotaMedicaNom004, existing?: NotaMedicaNom004 | null): NotaMedicaNom004 {`
- Line 351: `const out: NotaMedicaNom004 = { ...existing };`
- Line 352: `(Object.keys(incoming) as (keyof NotaMedicaNom004)[]).forEach((key) => {`
- Line 364: `* Convierte el formulario/documento de Ache-Swift a la estructura NOM-004 de Medi-Swift (11 Secciones)`
- Line 366: `export function acheSwiftToNom004(asData: AcheSwiftFormData): NotaMedicaNom004 {`
- Line 559: `const nom004 = acheSwiftToNom004(asData);`
- Line 560: `const notaMedicaCompiled = compileNotaMedicaText(nom004);`
- Line 601: `let finalNom004: NotaMedicaNom004;`
- Line 602: `if (isAuxDoc && existing?.historiaClinicaNom004 && (isEvolution ? hasHistoriaClinicaInicial(existing) : true)) {`
- Line 603: `finalNom004 = applyInformeToHc(existing.historiaClinicaNom004, fromInforme);`
- Line 605: `finalNom004 = applyInformeToHc(mergeNom004(nom004, existing?.historiaClinicaNom004), fromInforme);`
- Line 611: `: compileNotaMedicaText(finalNom004) || notaMedicaCompiled;`
- Line 666: `const resolvedDx = String(asData.dx || asData.diagnostico || finalNom004.diagnostico || existing?.diagnostico || '').trim();`
- Line 721: `historiaClinicaNom004: finalNom004,`
- Line 735: `export function mediSwiftToAcheSwiftFormData(patient: Patient, nom004?: NotaMedicaNom004): AcheSwiftFormData {`
- Line 736: `const hc = nom004 || patient.historiaClinicaNom004 || ({} as NotaMedicaNom004);`

### File: `src/utils/chubbFill.ts` (1 occurrences)
- Line 23: `const hc = patient.historiaClinicaNom004;`

### File: `src/utils/clinicalEvents.ts` (1 occurrences)
- Line 10: `patient.historiaClinicaNom004,`

### File: `src/utils/clinicalPdfEngine.ts` (8 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 54: `* Genera el documento PDF oficial del expediente clínico estructurado bajo NOM-004`
- Line 58: `nota: NotaMedicaNom004,`
- Line 97: `page.drawText('HISTORIA CLÍNICA Y NOTA MÉDICA · NOM-004-SSA3-2012 / NOM-024-SSA3-2010', {`
- Line 204: `// 4. SECCIONES CLÍNICAS NOM-004`
- Line 317: `page.drawText('Documento médico confidencial expedido bajo cumplimiento de las normas NOM-004-SSA3-2012 y NOM-024-SSA3-2010.', {`
- Line 333: `nota: NotaMedicaNom004,`
- Line 340: `filename: `${patient.nombre} - Expediente_Clinico_NOM004.pdf`,`

### File: `src/utils/clinicalPrintViewer.ts` (10 occurrences)
- Line 49: `/* Opciones específicas para Consentimiento Informado (NOM-004 Numeral 10.1) */`
- Line 62: `/** Genera un hash criptográfico simulado de 16 caracteres para trazabilidad NOM-024 */`
- Line 65: `const str = `${patientId}_${timestamp}_NOM004_NOM024_MEDICACIUDAD`;`
- Line 82: `documentSubtitle = 'Expediente Clínico Electrónico · NOM-004-SSA3-2012 / NOM-024-SSA3-2012',`
- Line 119: `(typeof patient.historiaClinicaNom004?.alergias === 'string'`
- Line 120: `? patient.historiaClinicaNom004.alergias`
- Line 171: `<h3>ADDENDAS Y NOTAS ACLARATORIAS (NOM-004-SSA3-2012 NUMERAL 5.10)</h3>`
- Line 196: `<div class="consent-declaration-title">DECLARACIÓN Y OTORGAMIENTO DEL CONSENTIMIENTO (NOM-004-SSA3-2012 NUMERAL 10.1)</div>`
- Line 282: `<div>CONFORME A NOM-004-SSA3-2012 Y NOM-024-SSA3-2012</div>`
- Line 864: `<span class="doc-badge">NOM-004-SSA3-2012</span>`

### File: `src/utils/dailyItinerary.ts` (1 occurrences)
- Line 78: `const fromHc = p.historiaClinicaNom004?.motivoConsulta?.trim();`

### File: `src/utils/dashboardWorklist.ts` (1 occurrences)
- Line 141: `hint: 'Falta nota médica inicial NOM-004',`

### File: `src/utils/generateSoapSummary.ts` (2 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 19: `notaOverride?: NotaMedicaNom004 | null,`

### File: `src/utils/historiaClinicaDocx.ts` (4 occurrences)
- Line 9: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 96: `notaOverride?: NotaMedicaNom004 | null,`
- Line 98: `const hc = notaOverride ?? patient.historiaClinicaNom004;`
- Line 248: `notaOverride?: NotaMedicaNom004 | null,`

### File: `src/utils/informeFill.ts` (2 occurrences)
- Line 7: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 122: `nota: NotaMedicaNom004,`

### File: `src/utils/informeHcMap.ts` (10 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../types/nom004.ts';`
- Line 126: `/** Campos clínicos del informe de aseguradora → HC NOM-004. */`
- Line 127: `export function extractInformeClinical(asData: AcheSwiftFormData): Partial<NotaMedicaNom004> {`
- Line 128: `const out: Partial<NotaMedicaNom004> = {};`
- Line 164: `existing: NotaMedicaNom004 | undefined,`
- Line 165: `patch: Partial<NotaMedicaNom004>,`
- Line 166: `): NotaMedicaNom004 {`
- Line 167: `const base = { ...(existing || ({} as NotaMedicaNom004)) };`
- Line 168: `(Object.keys(patch) as (keyof NotaMedicaNom004)[]).forEach((k) => {`
- Line 183: `const hc = patient.historiaClinicaNom004;`

### File: `src/utils/insurerValidator.ts` (1 occurrences)
- Line 27: `const nom = patient.historiaClinicaNom004;`

### File: `src/utils/patientSearch.ts` (2 occurrences)
- Line 79: `p.historiaClinicaNom004?.codigoCie10,`
- Line 80: `p.historiaClinicaNom004?.diagnostico,`

### File: `src/utils/pdfFormHelpers.ts` (4 occurrences)
- Line 3: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 240: `export function buildPadecimientoText(patient: Patient, hc?: NotaMedicaNom004): string {`
- Line 249: `export function buildResumenMedico(patient: Patient, hc?: NotaMedicaNom004): string {`
- Line 268: `export function buildTratamientoCompleto(patient: Patient, hc?: NotaMedicaNom004): string {`

### File: `src/utils/print.ts` (65 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 3: `import { emptyNotaNom004 } from '../types/nom004';`
- Line 1429: `// NOM-024-SSA3-2012  ·  DOCUMENTOS CLÍNICOS COMPLETOS CON MEMBRETE OFICIAL`
- Line 1432: `/** CSS base compartido para todos los documentos NOM-024 */`
- Line 1433: `function nom024BaseStyles(): string {`
- Line 1522: `function nom024Header(title: string, subtitle: string, logoSrc: string, patientId?: string): string {`
- Line 1545: `function nom024PatientBar(patient: Patient): string {`
- Line 1567: `function nom024SignBlock(physician?: PrintPhysician, hint2?: string): string {`
- Line 1579: `function nom024Footer(): string {`
- Line 1587: `/** Genera una ventana de visualización estándar para documentos NOM-024 */`
- Line 1588: `function openNom024Win(title: string, bodyHtml: string): void {`
- Line 1596: `<style>${nom024BaseStyles()}</style>`
- Line 1608: `* NOM-024 · Hoja de Indicaciones Médicas`
- Line 1654: `${nom024Header('Hoja de Indicaciones Médicas', 'Expediente Clínico Hospitalario', logo, patient.id)}`
- Line 1655: `${nom024PatientBar(patient)}`
- Line 1711: `${nom024SignBlock(physician, 'Firma de Enfermería / Recibido')}`
- Line 1712: `${nom024Footer()}`;`
- Line 1714: `openNom024Win('Hoja de Indicaciones Médicas', body);`
- Line 1752: `${nom024Header('Nota de Evolución Médica', 'Evolución y Seguimiento Clínico', logo, patient.id)}`
- Line 1753: `${nom024PatientBar(patient)}`
- Line 1788: `${nom024SignBlock(physician)}`
- Line 1789: `${nom024Footer()}`;`
- Line 1791: `openNom024Win('Nota de Evolución Médica', body);`
- Line 1819: `${nom024Header('Nota de Interconsulta', 'Solicitud y Valoración por Especialidad', logo, patient.id)}`
- Line 1820: `${nom024PatientBar(patient)}`
- Line 1865: `${nom024Footer()}`;`
- Line 1867: `openNom024Win('Nota de Interconsulta', body);`
- Line 1873: `nota?: NotaMedicaNom004,`
- Line 1879: `const n: NotaMedicaNom004 = { ...emptyNotaNom004(), ...nota };`
- Line 1900: `${nom024Header(title, subtitle, logo, patient.id)}`
- Line 1901: `${nom024PatientBar(patient)}`
- Line 1953: `${nom024SignBlock(physician)}`
- Line 1954: `${nom024Footer()}`;`
- Line 1956: `openNom024Win(title, body);`
- Line 1961: `nota?: NotaMedicaNom004,`
- Line 1973: `nota?: NotaMedicaNom004,`
- Line 2015: `${nom024Header('Nota de Egreso / Alta Médica', 'Resumen Clínico de Egreso Hospitalario', logo, patient.id)}`
- Line 2016: `${nom024PatientBar(patient)}`
- Line 2049: `${nom024SignBlock(physician, 'Firma de Conformidad del Paciente / Familiar')}`
- Line 2050: `${nom024Footer()}`;`
- Line 2052: `openNom024Win('Nota de Egreso / Alta Médica', body);`
- Line 2076: `${nom024Header('Carta de Consentimiento Informado', 'Autorización para Procedimiento y Atención Médica', logo, patient.id)}`
- Line 2077: `${nom024PatientBar(patient)}`
- Line 2126: `${nom024SignBlock(physician)}`
- Line 2128: `${nom024Footer()}`;`
- Line 2130: `openNom024Win('Carta de Consentimiento Informado', body);`
- Line 2167: `${nom024Header('Hoja de Enfermería · Kardex', 'Registro Clínico y Cuidados de Enfermería', logo, patient.id)}`
- Line 2168: `${nom024PatientBar(patient)}`
- Line 2211: `${physician ? `<div style="margin-top:12px;">${nom024SignBlock(physician, 'Responsable de Enfermería del Turno')}</div>` : `<div class="sign-row" style="margin-top:16px;"><div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Jefe de Enfermería / Médico</div></div><div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Enfermera(o) Responsable del Turno</div></div></div>`}`
- Line 2212: `${nom024Footer()}`;`
- Line 2214: `openNom024Win('Hoja de Enfermería · Kardex', body);`
- Line 2260: `${nom024Header(`Nota ${tipo}`, 'Quirófano y Anestesiología', logo, patient.id)}`
- Line 2261: `${nom024PatientBar(patient)}`
- Line 2320: `${nom024Footer()}`;`
- Line 2322: `openNom024Win(`Nota ${tipo}`, body);`
- Line 2346: `${nom024Header('Solicitud de Laboratorio Clínico', 'Estudios de laboratorio y análisis clínicos', logo, patient.id)}`
- Line 2347: `${nom024PatientBar(patient)}`
- Line 2363: `${nom024SignBlock(physician, 'Recibido laboratorio')}`
- Line 2364: `${nom024Footer()}`;`
- Line 2366: `openNom024Win('Solicitud de Laboratorio Clínico', body);`
- Line 2390: `${nom024Header('Solicitud de Imagenología y Radiología', 'Estudios de gabinete, rayos X y ultrasonido', logo, patient.id)}`
- Line 2391: `${nom024PatientBar(patient)}`
- Line 2407: `${nom024SignBlock(physician, 'Recibido imagenología')}`
- Line 2408: `${nom024Footer()}`;`
- Line 2410: `openNom024Win('Solicitud de Imagenología y Radiología', body);`

### File: `src/utils/printDocumentPopup.ts` (1 occurrences)
- Line 139: `<span class="hosp-badge">NOM-004-SSA3-2012</span>`

### File: `src/utils/printOfficialClinical.ts` (2 occurrences)
- Line 6: `import { parseNotaFromPatient } from '../types/nom004';`
- Line 30: `patient.historiaClinicaNom004,`

### File: `src/utils/qualitasFill.ts` (1 occurrences)
- Line 70: `const hc = patient.historiaClinicaNom004;`

### File: `src/utils/resumenEngine.ts` (4 occurrences)
- Line 8: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 93: `hc?: NotaMedicaNom004 | null,`
- Line 191: `notaOverride?: NotaMedicaNom004 | null,`
- Line 194: `const hc = notaOverride ?? patient.historiaClinicaNom004;`

### File: `src/utils/sectionData.ts` (2 occurrences)
- Line 2: `import type { NotaMedicaNom004 } from '../types/nom004';`
- Line 13: `export function hasNotaData(historia?: NotaMedicaNom004, legacy?: string): boolean {`

### File: `src/views/PatientsView.tsx` (2 occurrences)
- Line 591: `No se destruye. Pasa a papelera con fecha, quién lo anuló y el resto de la bitácora NOM-024. Se puede restaurar después.`
- Line 652: `Van a papelera con rastro NOM-024. No se destruyen.`

### File: `src/views/ReportsView.tsx` (7 occurrences)
- Line 145: `let nom004ScoreTotal = 0;`
- Line 164: `const nota = p.historiaClinicaNom004 || {`
- Line 179: `nom004ScoreTotal += audit.score;`
- Line 188: `const nom004ScorePromedio = Math.round(nom004ScoreTotal / (filteredPatients.length || 1));`
- Line 199: `nom004ScorePromedio,`
- Line 249: `Correlación en tiempo real de censo clínico, morbilidad CIE-10, ciclo de ingresos y calidad NOM-004`
- Line 463: `{ id: 'quality', label: 'Calidad NOM-004', icon: ShieldCheck },`

