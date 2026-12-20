import type { PDFForm } from 'pdf-lib';
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { QUALITAS_TEMPLATE_URL } from '../utils/qualitasFill';
import { fillBuiltinInsurerPdf } from '../insurance/fillInsurerPdf';
import { generateOrOpenUniversalInsurerReport } from '../insurance/resolveInsurerAutofill';
import { openFilePreview } from '../utils/filePreview';
import { printAcheSwiftHistoriaClinica } from '../utils/printAcheSwiftHc';
import { logClinicalEvent } from './clinicalAuditService';

export type PdfTemplateType = 'hospital' | 'qualitas' | 'chubb' | 'pemex';

export class PdfExportService {
  /**
   * Genera PDF lleno y abre vista previa en pestaña nueva (descarga manual).
   * Quálitas / Quálitas Salud usan siempre public/pdfs/qualitas_informe.pdf (plantilla oficial).
   */
  static async generateAndOpenPdf(
    patient: Patient,
    template: PdfTemplateType,
    profile?: UserProfile | null,
    signatureDataUrl?: string | null,
  ): Promise<void> {
    if (template === 'hospital') {
      void logClinicalEvent(
        'export_pdf',
        'expediente',
        patient.id,
        { template: 'hospital_acheswift', paciente: patient.nombre },
        profile,
      );
      printAcheSwiftHistoriaClinica(patient, undefined, profile);
      return;
    }

    const url =
      template === 'chubb'
        ? '/pdfs/chubb_informe.pdf'
        : template === 'pemex'
          ? '/pdfs/pemex_informe.pdf'
          : QUALITAS_TEMPLATE_URL;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`No se pudo cargar la plantilla PDF (${response.status})`);
      }
      const pdfBytes = await response.arrayBuffer();

      let pdfBytesFilled: Uint8Array;

      if (template === 'qualitas') {
        pdfBytesFilled = await fillBuiltinInsurerPdf('qualitas', pdfBytes, patient, profile);
      } else if (template === 'chubb') {
        pdfBytesFilled = await fillBuiltinInsurerPdf('chubb', pdfBytes, patient, profile);
      } else if (template === 'pemex') {
        pdfBytesFilled = await fillBuiltinInsurerPdf('pemex', pdfBytes, patient, profile);
      } else {
        const { PDFDocument } = await import('pdf-lib');
        const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const form = pdfDoc.getForm();
        this.fillHospitalFormat(form, patient);
        pdfBytesFilled = await pdfDoc.save();
      }

      if (signatureDataUrl && signatureDataUrl.startsWith('data:image/')) {
        try {
          const { PDFDocument } = await import('pdf-lib');
          const sigDoc = await PDFDocument.load(pdfBytesFilled, { ignoreEncryption: true });
          const pngImage = await sigDoc.embedPng(signatureDataUrl);
          const pages = sigDoc.getPages();
          const lastPage = pages[pages.length - 1];
          if (lastPage) {
            const { width } = lastPage.getSize();
            lastPage.drawImage(pngImage, {
              x: width - 190,
              y: 42,
              width: 130,
              height: 45,
            });
            pdfBytesFilled = await sigDoc.save();
          }
        } catch (sigErr) {
          console.warn('No se pudo estampar la firma táctil en el PDF:', sigErr);
        }
      }

      const blob = new Blob([pdfBytesFilled as BlobPart], { type: 'application/pdf' });
      const label =
        template === 'qualitas'
          ? 'Informe_Qualitas'
          : template === 'chubb'
            ? 'Informe_CHUBB'
            : template === 'pemex'
              ? 'Informe_PEMEX'
              : 'Historia_clinica';
      void logClinicalEvent(
        'export_pdf',
        'aseguradoras',
        patient.id,
        { template, paciente: patient.nombre, firmadaTactil: Boolean(signatureDataUrl) },
        profile,
      );

      openFilePreview({
        blob,
        filename: `${patient.nombre} - ${label}.pdf`,
        title: `Informe — ${patient.nombre}`,
      });
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert(
        err instanceof Error
          ? err.message
          : 'Hubo un error al generar el PDF. Verifica que la plantilla exista en la ruta correcta.',
      );
    }
  }

  static async generateInsurerPdf(patient: Patient, profile?: UserProfile | null): Promise<boolean> {
    return generateOrOpenUniversalInsurerReport(patient, profile, patient.historiaClinicaNom004);
  }

  private static fillHospitalFormat(form: PDFForm, patient: Patient) {
    const hc = patient.historiaClinicaNom004;
    const sv = patient.signosVitales;
    
    const setField = (name: string, value: string | undefined) => {
      try {
        const field = form.getTextField(name);
        if (field && value) {
          field.setText(value);
        }
      } catch {
        console.warn(`Field ${name} not found or error setting it.`);
      }
    };

    setField('nombre_paciente', patient.nombre);
    setField('edad', patient.edad?.toString() || '');
    setField('fecha', new Date().toLocaleDateString('es-MX'));

    setField('motivo', hc?.motivoConsulta || patient.notaMedica || '');
    setField('ta', sv?.ta || '');
    setField('fc', sv?.fc || '');
    setField('temp', sv?.temp || '');
    // We don't have peso and talla strictly in model but we can put it blank 
    setField('peso', ''); 
    setField('talla', ''); 
    
    const exploracion = hc?.exploracionFisica || '';
    setField('exploracion', exploracion);
    
    const medicamentosText = Array.isArray(patient.receta) 
      ? patient.receta.map(r => `${r.medicamento} - ${r.indicacion}`).join('\n')
      : (typeof patient.receta === 'string' ? patient.receta : '');
    
    // Tratamiento + receta
    const treatmentPlan = hc?.tratamientoPlan ? `${hc.tratamientoPlan}\n\n${medicamentosText}` : medicamentosText;
    setField('notas', treatmentPlan);
  }
}
