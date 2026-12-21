import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import type { StaffMember } from '../types/staff';
import type { SessionIdentity } from '../types/comms';
import { SomatometryEngine } from '../services/clinicalEngine/somatometry.ts';
import { printAcheSwiftHistoriaClinica } from './printAcheSwiftHc';
import { sanitizeWinAnsi } from './pdfFormHelpers.ts';
import { displayFolio } from './patientFolio.ts';
import { HOSPITAL_NAME } from '../constants/hospitalBranding.ts';
import { resolveActivePrintBranding } from '../types/printConfig.ts';

export interface PhysicianSignatureData {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
}

export function resolvePhysicianSignature(
  profileOrStaff?: UserProfile | StaffMember | SessionIdentity | null,
  fallbackStaff?: StaffMember | null,
): PhysicianSignatureData {
  if (!profileOrStaff) {
    if (fallbackStaff) {
      return {
        nombre: fallbackStaff.nombre,
        cedulaProfesional: fallbackStaff.cedulaProfesional,
        especialidad: fallbackStaff.especialidad,
      };
    }
    return {
      nombre: '',
      cedulaProfesional: undefined,
      especialidad: undefined,
    };
  }

  // SessionIdentity check
  if ('staffNombre' in profileOrStaff && profileOrStaff.staffNombre) {
    return {
      nombre: profileOrStaff.staffNombre,
      cedulaProfesional: (profileOrStaff as any).cedulaProfesional,
      especialidad: (profileOrStaff as any).especialidad,
    };
  }

  const p = profileOrStaff as UserProfile | StaffMember;
  return {
    nombre: p.nombre || '',
    cedulaProfesional: p.cedulaProfesional?.trim() || undefined,
    especialidad: p.especialidad?.trim() || undefined,
  };
}

export class ClinicalPdfEngine {
  /**
   * Genera el documento PDF oficial del expediente clínico estructurado bajo NOM-004
   */
  static async generateExpedientePdf(
    patient: Patient,
    nota: NotaMedicaNom004,
    profile?: UserProfile | StaffMember | SessionIdentity | null,
  ): Promise<Uint8Array> {
    const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([612, 792]); // Carta / Letter (8.5 x 11 pulg -> 612 x 792 pt)
    const { width, height } = page.getSize();

    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

    const branding = resolveActivePrintBranding();
    const activeHospitalTitle = branding.name || (branding.isFlagship ? HOSPITAL_NAME : 'EXPEDIENTE CLÍNICO');
    const hexMatch = /^#?([0-9a-f]{6})$/i.exec(branding.accentColor || '');
    const primaryColor = hexMatch
      ? rgb(
          parseInt(hexMatch[1].slice(0, 2), 16) / 255,
          parseInt(hexMatch[1].slice(2, 4), 16) / 255,
          parseInt(hexMatch[1].slice(4, 6), 16) / 255,
        )
      : rgb(0.04, 0.22, 0.45);
    const darkSlate = rgb(0.12, 0.16, 0.23);
    const mutedSlate = rgb(0.38, 0.45, 0.55);
    const lightBg = rgb(0.96, 0.97, 0.98);
    const borderColor = rgb(0.85, 0.88, 0.92);

    let y = height - 36;

    // 1. ENCABEZADO HOSPITALARIO
    page.drawRectangle({
      x: 36,
      y: y - 54,
      width: width - 72,
      height: 54,
      color: lightBg,
      borderColor: borderColor,
      borderWidth: 1,
    });

    page.drawText(sanitizeWinAnsi(activeHospitalTitle.toUpperCase()), {
      x: 48,
      y: y - 20,
      size: 13,
      font: fontBold,
      color: primaryColor,
    });

    page.drawText('HISTORIA CLÍNICA Y NOTA MÉDICA', {
      x: 48,
      y: y - 34,
      size: 8,
      font: fontBold,
      color: mutedSlate,
    });

    const contactLine = [branding.address, branding.phone ? `Tel. ${branding.phone}` : ''].filter(Boolean).join(' · ');
    if (contactLine) {
      page.drawText(sanitizeWinAnsi(contactLine), {
        x: 48,
        y: y - 46,
        size: 7.5,
        font: fontRegular,
        color: mutedSlate,
      });
    }

    const fechaDoc = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    page.drawText(`Fecha de emisión: ${fechaDoc}`, {
      x: width - 210,
      y: y - 20,
      size: 8,
      font: fontRegular,
      color: darkSlate,
    });

    const folioText = displayFolio(patient);
    page.drawText(`Folio: ${folioText}`, {
      x: width - 210,
      y: y - 34,
      size: 8,
      font: fontBold,
      color: primaryColor,
    });

    y -= 70;

    // 2. DATOS DEL PACIENTE
    page.drawRectangle({
      x: 36,
      y: y - 46,
      width: width - 72,
      height: 46,
      color: rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 1,
    });

    page.drawText(`PACIENTE: ${patient.nombre.toUpperCase()}`, {
      x: 46,
      y: y - 16,
      size: 10,
      font: fontBold,
      color: darkSlate,
    });

    const edadStr = patient.edad != null ? `${patient.edad} años` : 'N/E';
    const sexoStr = patient.sexo || 'N/E';
    const asegStr = patient.aseguradora ? `${patient.aseguradora}${patient.poliza ? ` (Póliza: ${patient.poliza})` : ''}` : 'Particular';

    page.drawText(`Edad: ${edadStr}   |   Género: ${sexoStr}   |   Aseguradora / Cobertura: ${asegStr}`, {
      x: 46,
      y: y - 32,
      size: 8.5,
      font: fontRegular,
      color: mutedSlate,
    });

    y -= 58;

    // 3. SIGNOS VITALES Y SOMATOMETRÍA
    const sv = patient.signosVitales;
    const som = nota.somatometria;
    const imc = SomatometryEngine.calculateImc(som?.peso, som?.talla);
    const pam = SomatometryEngine.calculatePam(sv?.ta);

    page.drawRectangle({
      x: 36,
      y: y - 28,
      width: width - 72,
      height: 28,
      color: lightBg,
    });

    const svParts: string[] = [];
    if (sv?.ta) svParts.push(`PA: ${sv.ta} mmHg${pam.pam ? ` (${pam.pam} PAM)` : ''}`);
    if (sv?.fc) svParts.push(`FC: ${sv.fc} lpm`);
    if (sv?.fr) svParts.push(`FR: ${sv.fr} rpm`);
    if (sv?.temp) svParts.push(`Temp: ${sv.temp} °C`);
    if (sv?.satO2) svParts.push(`SpO2: ${sv.satO2}%`);
    if (som?.peso) svParts.push(`Peso: ${som.peso} kg`);
    if (som?.talla) svParts.push(`Talla: ${som.talla} cm`);
    if (imc.imc) svParts.push(`IMC: ${imc.imc} (${imc.clasificacion})`);

    const svLine = sanitizeWinAnsi(`SIGNOS VITALES: ${svParts.length ? svParts.join('   |   ') : 'No registrados en expediente'}`);
    page.drawText(svLine, {
      x: 44,
      y: y - 18,
      size: 7.5,
      font: fontBold,
      color: primaryColor,
    });

    y -= 38;

    // 4. SECCIONES CLÍNICAS NOM-004
    const drawSection = (title: string, content: string | undefined, isHighlight = false) => {
      if (!content || !content.trim()) return;

      page.drawText(sanitizeWinAnsi(title.toUpperCase()), {
        x: 36,
        y: y,
        size: 8.5,
        font: fontBold,
        color: isHighlight ? primaryColor : darkSlate,
      });
      y -= 12;

      const maxCharsPerLine = 98;
      const paragraphs = content.split('\n');

      paragraphs.forEach((p) => {
        const words = sanitizeWinAnsi(p).split(' ');
        let currentLine = '';

        words.forEach((w) => {
          if ((currentLine + ' ' + w).length > maxCharsPerLine) {
            page.drawText(currentLine.trim(), {
              x: 36,
              y: y,
              size: 8,
              font: fontRegular,
              color: darkSlate,
            });
            y -= 11;
            currentLine = w + ' ';
          } else {
            currentLine += w + ' ';
          }
        });

        if (currentLine.trim()) {
          page.drawText(currentLine.trim(), {
            x: 36,
            y: y,
            size: 8,
            font: fontRegular,
            color: darkSlate,
          });
          y -= 11;
        }
      });

      y -= 6;
    };

    if (nota.motivoConsulta) drawSection('1. Motivo de Consulta / Atención', nota.motivoConsulta);
    if (nota.padecimientoActual) drawSection('2. Padecimiento Actual', nota.padecimientoActual);
    if (nota.antecedentesHeredofamiliares) drawSection('3. Antecedentes Heredo-Familiares', nota.antecedentesHeredofamiliares);
    if (nota.antecedentesPersonalesPatologicos || nota.alergias) {
      const appFull = [
        nota.alergias ? `ALERGIAS: ${nota.alergias}` : '',
        nota.antecedentesPersonalesPatologicos || '',
      ].filter(Boolean).join('\n');
      drawSection('4. Antecedentes Personales Patológicos y Alergias', appFull);
    }
    if (nota.antecedentesPersonalesNoPatologicos) {
      drawSection('5. Antecedentes Personales No Patológicos', nota.antecedentesPersonalesNoPatologicos);
    }
    if (nota.antecedentesGinecoObstetricos) {
      drawSection('6. Antecedentes Gineco-Obstétricos', nota.antecedentesGinecoObstetricos);
    }
    if (nota.interrogatorioAparatosSistemas || nota.exploracionFisica) {
      const efContent = [
        nota.interrogatorioAparatosSistemas ? `Aparatos y sistemas: ${nota.interrogatorioAparatosSistemas}` : '',
        nota.exploracionFisica ? `Exploración física: ${nota.exploracionFisica}` : '',
      ].filter(Boolean).join('\n');
      drawSection('7. Exploración Física Sistemática', efContent);
    }

    const mainDx = nota.diagnostico || patient.diagnostico;
    const dxFull = `${mainDx || 'Por definir'}${nota.codigoCie10 ? ` · Código CIE-10: ${nota.codigoCie10}` : ''}${nota.pronostico ? `\nPronóstico: ${nota.pronostico}` : ''}`;
    drawSection('8. Diagnóstico Clínico y Pronóstico', dxFull, true);

    if (nota.tratamientoPlan) {
      drawSection('9. Plan de Tratamiento e Indicaciones Médicas', nota.tratamientoPlan, true);
    }

    // 5. PIE DE PÁGINA Y FIRMA MÉDICA DINÁMICA
    const signature = resolvePhysicianSignature(profile);
    const medNombre = sanitizeWinAnsi(signature.nombre);
    const medCed = signature.cedulaProfesional ? sanitizeWinAnsi(`Cédula Profesional: ${signature.cedulaProfesional}`) : '';
    const medEsp = signature.especialidad ? sanitizeWinAnsi(`Especialidad: ${signature.especialidad}`) : '';

    if (medNombre) {
      page.drawLine({
        start: { x: width / 2 - 110, y: 80 },
        end: { x: width / 2 + 110, y: 80 },
        thickness: 1,
        color: borderColor,
      });

      page.drawText(medNombre.toUpperCase(), {
        x: Math.max(36, width / 2 - (medNombre.length * 3.5)),
        y: 68,
        size: 9,
        font: fontBold,
        color: darkSlate,
      });

      const infoLine = [medEsp, medCed].filter(Boolean).join('   |   ');
      if (infoLine) {
        page.drawText(infoLine, {
          x: Math.max(36, width / 2 - (infoLine.length * 2.2)),
          y: 56,
          size: 7.5,
          font: fontRegular,
          color: mutedSlate,
        });
      }
    }

    page.drawText('Documento médico confidencial expedido para el expediente clínico hospitalario.', {
      x: width / 2 - 190,
      y: 28,
      size: 6.5,
      font: fontOblique,
      color: mutedSlate,
    });

    return await pdfDoc.save();
  }

  /**
   * Abre la vista oficial unificada (.as-doc) idéntica a AcheSwift para impresión o guardado como PDF.
   */
  static async exportAndPreviewPdf(
    patient: Patient,
    nota: NotaMedicaNom004,
    profile?: UserProfile | StaffMember | SessionIdentity | null,
  ): Promise<void> {
    const resolved = resolvePhysicianSignature(profile);
    const mergedProfile: UserProfile | null = resolved.nombre
      ? ({
          ...(profile && typeof profile === 'object' ? profile : {}),
          nombre: resolved.nombre,
          cedulaProfesional: resolved.cedulaProfesional,
          especialidad: resolved.especialidad,
        } as UserProfile)
      : null;
    printAcheSwiftHistoriaClinica(patient, nota, mergedProfile);
  }
}

