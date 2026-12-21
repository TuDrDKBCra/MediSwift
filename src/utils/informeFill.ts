/**
 * Resumen médico de atención.
 * Formato original: membrete + datos mínimos + prosa (sin subtítulos de sección).
 */
import type { PDFDocument, PDFFont, PDFPage, PDFImage, RGB } from 'pdf-lib';
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { openFilePreview } from './filePreview.ts';
import { formatFechaAtencion, generateSoapSummary } from './generateSoapSummary.ts';
import { ageLabel } from './patientAge.ts';
import { physicianFields } from './pdfFormHelpers.ts';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta.ts';
import { tenantService } from '../services/tenantService.ts';

export const RESUMEN_MEMBRETE_URL = '/templates/resumen_medico/membrete.jpg';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 54;
const MARGIN_BOTTOM = 52;

interface DrawColors {
  title: RGB;
  accent: RGB;
  body: RGB;
  muted: RGB;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/₂/g, '2')
    .replace(/₁/g, '1')
    .replace(/₃/g, '3')
    .replace(/₀/g, '0')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '-')
    .replace(/°/g, 'o')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '');
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text || '').replace(/\r\n/g, '\n');
  const out: string[] = [];
  for (const paragraph of clean.split('\n')) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
        line = trial;
      } else {
        if (line) out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

interface DrawCtx {
  doc: PDFDocument;
  page: PDFPage;
  font: PDFFont;
  fontBold: PDFFont;
  y: number;
  contentWidth: number;
  colors: DrawColors;
}

function ensureSpace(ctx: DrawCtx, needed: number) {
  if (ctx.y - needed >= MARGIN_BOTTOM) return;
  ctx.page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  ctx.y = PAGE_H - MARGIN_X;
}

function drawParagraph(
  ctx: DrawCtx,
  text: string,
  opts?: {
    size?: number;
    bold?: boolean;
    color?: RGB;
    gapAfter?: number;
    indent?: number;
    center?: boolean;
  },
) {
  const size = opts?.size ?? 11;
  const font = opts?.bold ? ctx.fontBold : ctx.font;
  const color = opts?.color ?? ctx.colors.body;
  const indent = opts?.indent ?? 0;
  const gapAfter = opts?.gapAfter ?? 10;
  const maxW = ctx.contentWidth - indent;
  const lines = wrapLines(text, font, size, maxW);
  const lineH = size + 5;

  for (const line of lines) {
    ensureSpace(ctx, lineH);
    if (line) {
      const w = font.widthOfTextAtSize(line, size);
      const x = opts?.center ? (PAGE_W - w) / 2 : MARGIN_X + indent;
      ctx.page.drawText(line, { x, y: ctx.y - size, size, font, color });
    }
    ctx.y -= lineH;
  }
  ctx.y -= gapAfter - 4;
}

/**
 * PDF de resumen médico de atención: prosa continua, sin subtítulos clínicos.
 */
export async function generateInformeMedicoPdf(
  patient: Patient,
  nota: NotaMedicaNom004,
  profile?: UserProfile | null,
  customParagraphs?: string[],
): Promise<void> {
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const colors: DrawColors = {
      title: rgb(0.1, 0.18, 0.29),
      accent: rgb(0, 0.47, 0.71),
      body: rgb(0.1, 0.18, 0.29),
      muted: rgb(0.39, 0.45, 0.55),
    };

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

    const activeTenant = tenantService.getActiveTenant();
    const hospitalName = activeTenant.name || BRAND_NAME;
    const hospitalLocation = activeTenant.address || BRAND_LOCATION;
    const logoUrl = activeTenant.logoUrl || (activeTenant.id === 'mediswift-flagship' ? RESUMEN_MEMBRETE_URL : '');

    let membrete: PDFImage | undefined;
    if (logoUrl) {
      try {
        const res = await fetch(logoUrl);
        if (res.ok) {
          const bytes = await res.arrayBuffer();
          const u8 = new Uint8Array(bytes);
          try {
            membrete = await pdfDoc.embedJpg(u8);
          } catch {
            membrete = await pdfDoc.embedPng(u8);
          }
        }
      } catch {
        /* opcional */
      }
    }

    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    const contentWidth = PAGE_W - MARGIN_X * 2;
    const ctx: DrawCtx = {
      doc: pdfDoc,
      page,
      font,
      fontBold,
      y: PAGE_H - 40,
      contentWidth,
      colors,
    };

    if (membrete) {
      const maxW = contentWidth * 0.7;
      const scale = Math.min(maxW / membrete.width, 48 / membrete.height);
      const w = membrete.width * scale;
      const h = membrete.height * scale;
      ctx.page.drawImage(membrete, {
        x: (PAGE_W - w) / 2,
        y: ctx.y - h,
        width: w,
        height: h,
      });
      ctx.y -= h + 10;
    }

    drawParagraph(ctx, [hospitalName, hospitalLocation].filter(Boolean).join(' — ').toUpperCase(), {
      size: 9,
      bold: true,
      center: true,
      color: ctx.colors.accent,
      gapAfter: 6,
    });
    drawParagraph(ctx, 'Resumen médico de atención', {
      size: 14,
      bold: true,
      center: true,
      color: ctx.colors.title,
      gapAfter: 2,
    });
    drawParagraph(ctx, 'A quien corresponda', {
      size: 9,
      center: true,
      color: ctx.colors.muted,
      gapAfter: 12,
    });

    ctx.page.drawLine({
      start: { x: MARGIN_X, y: ctx.y },
      end: { x: PAGE_W - MARGIN_X, y: ctx.y },
      thickness: 1.5,
      color: ctx.colors.accent,
    });
    ctx.y -= 16;

    const edad =
      ageLabel(patient).replace(/\s*años?/i, '').trim() || String(patient.edad ?? '—');
    const fecha = formatFechaAtencion(patient) || new Date().toLocaleDateString('es-MX');

    // Bloque mínimo de identificación (como al inicio de la app)
    drawParagraph(ctx, `Nombre completo:  ${patient.nombre || '—'}`, {
      size: 11,
      bold: true,
      gapAfter: 3,
    });
    drawParagraph(ctx, `Edad:  ${edad} años`, { size: 11, bold: true, gapAfter: 3 });
    drawParagraph(ctx, `Fecha de atención:  ${fecha}`, { size: 11, bold: true, gapAfter: 14 });

    // Prosa sin subtítulos
    const paragraphs = customParagraphs?.length ? customParagraphs : generateSoapSummary(patient, nota);
    for (const p of paragraphs) {
      drawParagraph(ctx, p, { size: 11, gapAfter: 12, indent: 18 });
    }

    // Firma (omitir si no hay médico asignado)
    const medico = physicianFields(profile);
    if (medico.nombre && medico.nombre.trim()) {
      ensureSpace(ctx, 100);
      ctx.y = Math.min(ctx.y - 28, 160);

      const ruleW = 260;
      const ruleX = (PAGE_W - ruleW) / 2;
      ctx.page.drawLine({
        start: { x: ruleX, y: ctx.y },
        end: { x: ruleX + ruleW, y: ctx.y },
        thickness: 0.8,
        color: ctx.colors.body,
      });
      ctx.y -= 14;

      const signName = medico.nombre.toUpperCase().startsWith('DR')
        ? medico.nombre
        : `Dr. ${medico.nombre}`;
      drawParagraph(ctx, signName, { size: 11, bold: true, center: true, gapAfter: 2 });
      if (medico.especialidad) {
        drawParagraph(ctx, medico.especialidad, { size: 9, center: true, color: ctx.colors.muted, gapAfter: 2 });
      }
      if (medico.cedula) {
        drawParagraph(ctx, `Cédula profesional: ${medico.cedula}`, {
          size: 9,
          center: true,
          color: ctx.colors.muted,
          gapAfter: 8,
        });
      }
      drawParagraph(ctx, 'Médico responsable', {
        size: 8,
        center: true,
        color: ctx.colors.muted,
        gapAfter: 16,
      });
    }

    drawParagraph(
      ctx,
      'MediSwift Clinical Platform',
      { size: 8, center: true, color: ctx.colors.muted, gapAfter: 4 },
    );

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
    const safe = (patient.nombre || patient.id)
      .replace(/[^\w\sÁÉÍÓÚáéíóúñÑ-]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 80);
    openFilePreview({
      blob,
      filename: `Resumen_Derechohabiencia_${safe || patient.id}.pdf`,
      title: `Resumen médico de atención — ${patient.nombre}`,
    });
  } catch (e) {
    console.error('Error generating resumen PDF:', e);
    alert(
      'Error al generar el resumen médico: ' +
        (e instanceof Error ? e.message : String(e)),
    );
  }
}
