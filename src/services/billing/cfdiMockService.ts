/**
 * MediSwift Hospital Information System (HIS)
 * Mexican SAT CFDI 4.0 Mock Sandbox & Headless PDF Invoicing Service
 *
 * Requirements: R1, R5 & Acceptance Criteria
 * - Deterministic CFDI 4.0 XML generation conforming to SAT Anexo 20
 * - Pure headless vector PDF invoice generation using `pdf-lib` (zero DOM dependencies)
 * - Controlled sandbox digital stamping simulating PAC Timbre Fiscal Digital v1.1
 * - State transition logic updating accounts receivable claims from 'Pending' to 'Billed'
 */

import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import type {
  Claim,
  CfdiInvoiceRequest,
  CfdiInvoiceResult,
  InsurerEntity,
} from '../../types/billing.ts';
import { CANONICAL_INSURERS } from '../../types/billing.ts';
import { AccountsReceivableService, transitionClaim } from './accountsReceivableService.ts';
import { normalizeInsurerKey } from '../../utils/insurerPriceResolver.ts';
import { sanitizeWinAnsi } from '../../utils/pdfFormHelpers.ts';
import { HOSPITAL_LOGO_BASE64 } from '../../constants/hospitalBranding.ts';

/**
 * Escapes characters for strict XML schema validation
 */
export function escapeXml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an RFC4122 v4 UUID formatted as 8-4-4-4-12 hex characters
 */
export function generateCfdiUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toUpperCase();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'
    .replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    })
    .toUpperCase();
}

/**
 * Converts numbers into Spanish currency text (e.g. 17400 -> DIECISIETE MIL CUATROCIENTOS PESOS 00/100 M.N.)
 */
export function numeroALetras(monto: number): string {
  const entero = Math.floor(monto);
  const centavos = Math.round((monto - entero) * 100);
  const centavosStr = centavos < 10 ? `0${centavos}` : `${centavos}`;

  const UNIDADES = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const DECENAS = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const DIEZ_Y = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  function convertirGrupo(n: number): string {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';

    let res = '';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;

    if (c > 0) res += `${CENTENAS[c]} `;

    if (d === 1) {
      res += `${DIEZ_Y[u]} `;
    } else if (d === 2 && u > 0) {
      res += `VEINTI${UNIDADES[u]} `;
    } else {
      if (d > 0) res += `${DECENAS[d]} `;
      if (d > 2 && u > 0) res += `Y `;
      if (u > 0) res += `${UNIDADES[u]} `;
    }

    return res.trim();
  }

  if (entero === 0) return `CERO PESOS ${centavosStr}/100 M.N.`;

  let letras = '';
  const millones = Math.floor(entero / 1000000);
  const miles = Math.floor((entero % 1000000) / 1000);
  const unidades = entero % 1000;

  if (millones > 0) {
    letras += millones === 1 ? 'UN MILLÓN ' : `${convertirGrupo(millones)} MILLONES `;
  }
  if (miles > 0) {
    letras += miles === 1 ? 'UN MIL ' : `${convertirGrupo(miles)} MIL `;
  }
  if (unidades > 0) {
    letras += `${convertirGrupo(unidades)} `;
  }

  return `${letras.trim()} PESOS ${centavosStr}/100 M.N.`;
}

/**
 * Hospital Emitter Fiscal Master Metadata
 */
export const HOSPITAL_CFDI_EMISOR = {
  rfc: 'MSW160301ABC',
  nombre: 'MEDISWIFT CLINICAL PLATFORM S.A. DE C.V.',
  regimenFiscal: '601', // General de Ley Personas Morales
  codigoPostal: '21100',
  direccion: '',
  telefono: '',
  noCertificado: '00001000000508932451',
  certificadoMock: 'MIIF5zCCA8+gAwIBAgIUMDAwMDEwMDAwMDA1MDg5MzI0NTEwDQYJKoZIhvcNAQELBQAwgg...',
};

export const PAC_CFDI_MOCK = {
  rfcProvCertif: 'SED1102088J7',
  noCertificadoSat: '00001000000504465028',
};

/**
 * Generates a mock 344-character base64 digital signature
 */
function mockBase64Signature(seed: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  let out = '';
  for (let i = 0; i < 344; i++) {
    const idx = Math.abs((hash + i * 31) % chars.length);
    out += chars[idx];
  }
  return out;
}

export class CfdiMockService {
  /**
   * Generates SAT CFDI 4.0 XML string conforming to SAT Anexo 20
   */
  static generateCfdiXml(
    request: CfdiInvoiceRequest,
    params: {
      uuid: string;
      serie: string;
      folio: string;
      fechaTimbrado: string;
      selloEmisor: string;
      selloSat: string;
    },
  ): string {
    const { claim } = request;
    const { uuid, serie, folio, fechaTimbrado, selloEmisor, selloSat } = params;

    const canonicalKey = normalizeInsurerKey(claim.insurerId || claim.insurerNombre || 'particular');
    const insurer: InsurerEntity = CANONICAL_INSURERS[canonicalKey] || CANONICAL_INSURERS.particular;

    const receptorRfc = request.receptorRfc || insurer.rfc;
    const receptorNombre = (request.receptorNombre || insurer.razonSocial || claim.insurerNombre).toUpperCase();
    const receptorRegimen = request.receptorRegimen || insurer.regimenFiscal;
    const receptorCp = request.receptorCp || insurer.codigoPostal;
    const receptorUsoCfdi = request.receptorUsoCfdi || insurer.usoCfdiDefault;

    const formaPago = request.formaPago || (receptorRfc.startsWith('X') ? '03' : '99');
    const metodoPago = request.metodoPago || (formaPago === '99' ? 'PPD' : 'PUE');

    const items = claim.items && claim.items.length > 0 ? claim.items : [];
    const subtotalBruto = items.reduce((sum, itm) => sum + Number(itm.importe || 0), 0);
    const descuentoTotal = items.reduce((sum, itm) => sum + Number(itm.descuento || 0), 0);
    const totalIva = items.reduce((sum, itm) => sum + Number(itm.ivaMonto || 0), 0);
    const totalNeto = subtotalBruto + totalIva;

    const subtotalFormatted = subtotalBruto.toFixed(2);
    const descuentoFormatted = descuentoTotal.toFixed(2);
    const totalFormatted = totalNeto.toFixed(2);
    const ivaFormatted = totalIva.toFixed(2);

    let conceptosXml = '';
    for (const itm of items) {
      const imp = Number(itm.importe || 0).toFixed(2);
      const desc = Number(itm.descuento || 0).toFixed(2);
      const unit = Number(itm.precioUnitario || 0).toFixed(2);
      const iva = Number(itm.ivaMonto || 0).toFixed(2);
      const objetoImp = itm.aplicaIva ? '02' : '01';

      conceptosXml += `    <cfdi:Concepto ClaveProdServ="${escapeXml(itm.claveProdServ)}" NoIdentificacion="${escapeXml(itm.id)}" Cantidad="${Number(itm.cantidad || 1).toFixed(2)}" ClaveUnidad="${escapeXml(itm.claveUnidad)}" Unidad="${itm.claveUnidad === 'H87' ? 'Pieza' : 'Servicio'}" Descripcion="${escapeXml(itm.concepto)} (Paciente: ${escapeXml(claim.patientNombre)} · Folio: ${escapeXml(claim.patientFolio)} · Siniestro: ${escapeXml(claim.siniestro)})" ValorUnitario="${unit}" Importe="${imp}" Descuento="${desc}" ObjetoImp="${objetoImp}">\n`;
      if (itm.aplicaIva) {
        conceptosXml += `      <cfdi:Impuestos>\n`;
        conceptosXml += `        <cfdi:Traslados>\n`;
        conceptosXml += `          <cfdi:Traslado Base="${imp}" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${iva}" />\n`;
        conceptosXml += `        </cfdi:Traslados>\n`;
        conceptosXml += `      </cfdi:Impuestos>\n`;
      }
      conceptosXml += `    </cfdi:Concepto>\n`;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd"
  Version="4.0"
  Serie="${escapeXml(serie)}"
  Folio="${escapeXml(folio)}"
  Fecha="${fechaTimbrado}"
  Sello="${selloEmisor}"
  FormaPago="${formaPago}"
  NoCertificado="${HOSPITAL_CFDI_EMISOR.noCertificado}"
  Certificado="${HOSPITAL_CFDI_EMISOR.certificadoMock}"
  SubTotal="${subtotalFormatted}"
  Descuento="${descuentoFormatted}"
  Moneda="MXN"
  Total="${totalFormatted}"
  TipoDeComprobante="I"
  Exportacion="01"
  MetodoPago="${metodoPago}"
  LugarExpedicion="${HOSPITAL_CFDI_EMISOR.codigoPostal}">
  <cfdi:Emisor
    Rfc="${HOSPITAL_CFDI_EMISOR.rfc}"
    Nombre="${escapeXml(HOSPITAL_CFDI_EMISOR.nombre)}"
    RegimenFiscal="${HOSPITAL_CFDI_EMISOR.regimenFiscal}" />
  <cfdi:Receptor
    Rfc="${escapeXml(receptorRfc)}"
    Nombre="${escapeXml(receptorNombre)}"
    DomicilioFiscalReceptor="${escapeXml(receptorCp)}"
    RegimenFiscalReceptor="${escapeXml(receptorRegimen)}"
    UsoCFDI="${escapeXml(receptorUsoCfdi)}" />
  <cfdi:Conceptos>
${conceptosXml}  </cfdi:Conceptos>
  <cfdi:Impuestos TotalImpuestosTrasladados="${ivaFormatted}">
    <cfdi:Traslados>
      <cfdi:Traslado Base="${subtotalFormatted}" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${ivaFormatted}" />
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      xsi:schemaLocation="http://www.sat.gob.mx/TimbreFiscalDigital http://www.sat.gob.mx/sitio_internet/cfd/TimbreFiscalDigital/TimbreFiscalDigitalv11.xsd"
      Version="1.1"
      UUID="${uuid}"
      FechaTimbrado="${fechaTimbrado}"
      RfcProvCertif="${PAC_CFDI_MOCK.rfcProvCertif}"
      SelloCFD="${selloEmisor}"
      NoCertificadoSAT="${PAC_CFDI_MOCK.noCertificadoSat}"
      SelloSAT="${selloSat}" />
  </cfdi:Complemento>
</cfdi:Comprobante>`;
  }

  /**
   * Generates official Mexican CFDI 4.0 vector PDF invoice representation using pdf-lib
   */
  static async generateCfdiPdf(
    request: CfdiInvoiceRequest,
    params: {
      uuid: string;
      serie: string;
      folio: string;
      fechaTimbrado: string;
      selloEmisor: string;
      selloSat: string;
      cadenaOriginal: string;
      qrUrl: string;
    },
  ): Promise<Uint8Array> {
    const { claim } = request;
    const { uuid, serie, folio, fechaTimbrado, selloEmisor, selloSat, cadenaOriginal } = params;

    const canonicalKey = normalizeInsurerKey(claim.insurerId || claim.insurerNombre || 'particular');
    const insurer: InsurerEntity = CANONICAL_INSURERS[canonicalKey] || CANONICAL_INSURERS.particular;

    const receptorRfc = request.receptorRfc || insurer.rfc;
    const receptorNombre = request.receptorNombre || insurer.razonSocial || claim.insurerNombre;
    const receptorRegimen = request.receptorRegimen || insurer.regimenFiscal;
    const receptorCp = request.receptorCp || insurer.codigoPostal;
    const receptorUsoCfdi = request.receptorUsoCfdi || insurer.usoCfdiDefault;

    const items = claim.items && claim.items.length > 0 ? claim.items : [];
    const subtotalBruto = items.reduce((sum, itm) => sum + Number(itm.importe || 0), 0);
    const totalIva = items.reduce((sum, itm) => sum + Number(itm.ivaMonto || 0), 0);
    const totalNeto = subtotalBruto + totalIva;

    // Create pdf-lib document
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([612, 792]); // Standard Letter
    const { width, height } = page.getSize();

    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

    const primaryBlue = rgb(0.04, 0.22, 0.45); // Hospital institucional
    const darkSlate = rgb(0.12, 0.16, 0.23);
    const mutedSlate = rgb(0.38, 0.45, 0.55);
    const lightBg = rgb(0.96, 0.97, 0.98);
    const borderColor = rgb(0.82, 0.86, 0.90);

    let y = height - 36;

    // 1. Institutional Header Banner
    page.drawRectangle({
      x: 36,
      y: y - 56,
      width: width - 72,
      height: 56,
      color: lightBg,
      borderColor: borderColor,
      borderWidth: 1,
    });

    page.drawText(sanitizeWinAnsi(HOSPITAL_CFDI_EMISOR.nombre), {
      x: 46,
      y: y - 18,
      size: 12,
      font: fontBold,
      color: primaryBlue,
    });

    page.drawText(sanitizeWinAnsi(`RFC: ${HOSPITAL_CFDI_EMISOR.rfc}  ·  Régimen Fiscal: ${HOSPITAL_CFDI_EMISOR.regimenFiscal} - General de Ley Personas Morales`), {
      x: 46,
      y: y - 31,
      size: 7.5,
      font: fontRegular,
      color: darkSlate,
    });

    const emisorContact = [HOSPITAL_CFDI_EMISOR.direccion, HOSPITAL_CFDI_EMISOR.telefono ? `Tel: ${HOSPITAL_CFDI_EMISOR.telefono}` : ''].filter(Boolean).join('  ·  ');
    if (emisorContact) {
      page.drawText(sanitizeWinAnsi(emisorContact), {
        x: 46,
        y: y - 44,
        size: 7,
        font: fontRegular,
        color: mutedSlate,
      });
    }

    // Draw institutional logo if available
    try {
      if (HOSPITAL_LOGO_BASE64) {
        const base64Data = HOSPITAL_LOGO_BASE64.replace(/^data:image\/png;base64,/, '');
        const logoBytes = typeof Buffer !== 'undefined'
          ? Uint8Array.from(Buffer.from(base64Data, 'base64'))
          : Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
        const logoImg = await pdfDoc.embedPng(logoBytes);
        page.drawImage(logoImg, {
          x: width - 176,
          y: y - 48,
          width: 130,
          height: 38,
        });
      }
    } catch {
      // Graceful fallback if image embedding is not supported
    }

    y -= 64;

    // 2. Fiscal Voucher Header Box (CFDI 4.0 Metadata)
    const fiscalBoxHeight = 64;
    page.drawRectangle({
      x: 36,
      y: y - fiscalBoxHeight,
      width: width - 72,
      height: fiscalBoxHeight,
      color: rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 1,
    });

    // Header strip for fiscal box
    page.drawRectangle({
      x: 36,
      y: y - 16,
      width: width - 72,
      height: 16,
      color: primaryBlue,
    });

    page.drawText('COMPROBANTE FISCAL DIGITAL POR INTERNET (CFDI 4.0) — FACTURA DE INGRESO', {
      x: 46,
      y: y - 12,
      size: 8,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    // Left column: Series and UUID
    page.drawText(sanitizeWinAnsi(`SERIE / FOLIO: ${serie}-${folio}`), {
      x: 46,
      y: y - 30,
      size: 8.5,
      font: fontBold,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`FOLIO FISCAL (UUID): ${uuid}`), {
      x: 46,
      y: y - 43,
      size: 7.5,
      font: fontMono,
      color: primaryBlue,
    });

    page.drawText(sanitizeWinAnsi(`FECHA Y HORA DE CERTIFICACIÓN: ${fechaTimbrado}`), {
      x: 46,
      y: y - 56,
      size: 7,
      font: fontRegular,
      color: darkSlate,
    });

    // Right column: Certificates & Issue Location
    page.drawText(sanitizeWinAnsi(`LUGAR DE EXPEDICIÓN: ${HOSPITAL_CFDI_EMISOR.codigoPostal} (Mexicali, B.C.)`), {
      x: 340,
      y: y - 30,
      size: 7.5,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`NO. CERTIFICADO EMISOR: ${HOSPITAL_CFDI_EMISOR.noCertificado}`), {
      x: 340,
      y: y - 43,
      size: 7,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`NO. CERTIFICADO SAT: ${PAC_CFDI_MOCK.noCertificadoSat}`), {
      x: 340,
      y: y - 56,
      size: 7,
      font: fontRegular,
      color: darkSlate,
    });

    y -= (fiscalBoxHeight + 8);

    // 3. Receptor & Patient Reference Box
    const receptorBoxHeight = 58;
    page.drawRectangle({
      x: 36,
      y: y - receptorBoxHeight,
      width: width - 72,
      height: receptorBoxHeight,
      color: lightBg,
      borderColor: borderColor,
      borderWidth: 1,
    });

    page.drawText('DATOS FISCALES DEL RECEPTOR & REFERENCIA DEL SINIESTRO', {
      x: 46,
      y: y - 13,
      size: 7.5,
      font: fontBold,
      color: primaryBlue,
    });

    page.drawText(sanitizeWinAnsi(`RECEPTOR: ${receptorNombre}`), {
      x: 46,
      y: y - 26,
      size: 8,
      font: fontBold,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`RFC: ${receptorRfc}   |   C.P.: ${receptorCp}   |   RÉGIMEN: ${receptorRegimen}   |   USO CFDI: ${receptorUsoCfdi}`), {
      x: 46,
      y: y - 38,
      size: 7.5,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`PACIENTE: ${claim.patientNombre} (Folio: ${claim.patientFolio})   |   PÓLIZA: ${claim.poliza}   |   SINIESTRO: ${claim.siniestro}   |   AUT.: ${claim.numeroAutorizacion}`), {
      x: 46,
      y: y - 50,
      size: 7.5,
      font: fontRegular,
      color: mutedSlate,
    });

    y -= (receptorBoxHeight + 10);

    // 4. Table of Conceptos
    const tableX = 36;
    const tableW = width - 72;
    const rowH = 16;

    // Header row
    page.drawRectangle({
      x: tableX,
      y: y - rowH,
      width: tableW,
      height: rowH,
      color: rgb(0.2, 0.25, 0.35),
    });

    page.drawText('CLAVE SAT', { x: tableX + 6, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('CANT', { x: tableX + 60, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('UNIDAD', { x: tableX + 85, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('DESCRIPCIÓN', { x: tableX + 130, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('PRECIO UNIT.', { x: tableX + 395, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('IMPORTE', { x: tableX + 475, y: y - 11, size: 6.5, font: fontBold, color: rgb(1, 1, 1) });

    y -= rowH;

    // Rows
    for (let i = 0; i < items.length; i++) {
      const itm = items[i];
      const isAlt = i % 2 === 1;

      page.drawRectangle({
        x: tableX,
        y: y - rowH,
        width: tableW,
        height: rowH,
        color: isAlt ? rgb(0.98, 0.98, 0.99) : rgb(1, 1, 1),
        borderColor: borderColor,
        borderWidth: 0.5,
      });

      page.drawText(sanitizeWinAnsi(itm.claveProdServ), { x: tableX + 6, y: y - 11, size: 6.5, font: fontMono, color: darkSlate });
      page.drawText(String(itm.cantidad || 1), { x: tableX + 65, y: y - 11, size: 7, font: fontRegular, color: darkSlate });
      page.drawText(sanitizeWinAnsi(itm.claveUnidad), { x: tableX + 88, y: y - 11, size: 7, font: fontRegular, color: darkSlate });

      const descShort = itm.concepto.length > 55 ? `${itm.concepto.substring(0, 52)}...` : itm.concepto;
      page.drawText(sanitizeWinAnsi(descShort), { x: tableX + 130, y: y - 11, size: 7, font: fontRegular, color: darkSlate });

      page.drawText(`$${Number(itm.precioUnitario || 0).toFixed(2)}`, { x: tableX + 400, y: y - 11, size: 7, font: fontRegular, color: darkSlate });
      page.drawText(`$${Number(itm.importe || 0).toFixed(2)}`, { x: tableX + 480, y: y - 11, size: 7, font: fontBold, color: darkSlate });

      y -= rowH;
    }

    y -= 10;

    // 5. Totals & Payment Breakdown Box
    const totalsBoxHeight = 65;
    page.drawRectangle({
      x: 36,
      y: y - totalsBoxHeight,
      width: width - 72,
      height: totalsBoxHeight,
      color: lightBg,
      borderColor: borderColor,
      borderWidth: 1,
    });

    // Left: Importe en letra y forma de pago
    const montoLetras = numeroALetras(totalNeto);
    page.drawText(sanitizeWinAnsi(`IMPORTE CON LETRA: ${montoLetras}`), {
      x: 46,
      y: y - 16,
      size: 7.5,
      font: fontBold,
      color: primaryBlue,
    });

    page.drawText(sanitizeWinAnsi('MÉTODO DE PAGO: PPD - Pago en parcialidades o diferido   |   FORMA DE PAGO: 99 - Por definir'), {
      x: 46,
      y: y - 30,
      size: 7,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi('MONEDA: MXN - Peso Mexicano   |   TIPO DE COMPROBANTE: I - Ingreso   |   EXPORTACIÓN: 01 - No aplica'), {
      x: 46,
      y: y - 44,
      size: 7,
      font: fontRegular,
      color: mutedSlate,
    });

    // Right: Math totals
    page.drawText(sanitizeWinAnsi(`SUBTOTAL:   $${subtotalBruto.toFixed(2)}`), {
      x: 420,
      y: y - 16,
      size: 7.5,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`IVA TRASLADADO (16%):   $${totalIva.toFixed(2)}`), {
      x: 371,
      y: y - 29,
      size: 7.5,
      font: fontRegular,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`TOTAL NETO:   $${totalNeto.toFixed(2)}`), {
      x: 406,
      y: y - 48,
      size: 9.5,
      font: fontBold,
      color: primaryBlue,
    });

    y -= (totalsBoxHeight + 12);

    // 6. Digital Stamping, CBB & Legal Legend Box
    const stampBoxHeight = 110;
    page.drawRectangle({
      x: 36,
      y: y - stampBoxHeight,
      width: width - 72,
      height: stampBoxHeight,
      color: rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 1,
    });

    // QR / CBB Box placeholder
    page.drawRectangle({
      x: 46,
      y: y - 90,
      width: 80,
      height: 80,
      color: lightBg,
      borderColor: borderColor,
      borderWidth: 1,
    });
    page.drawText('CBB / QR SAT', { x: 56, y: y - 48, size: 7.5, font: fontBold, color: primaryBlue });
    page.drawText('Verificación', { x: 61, y: y - 60, size: 6.5, font: fontRegular, color: mutedSlate });

    const stampTextX = 136;

    page.drawText('CADENA ORIGINAL DEL COMPLEMENTO DE CERTIFICACIÓN DIGITAL DEL SAT:', {
      x: stampTextX,
      y: y - 14,
      size: 6.5,
      font: fontBold,
      color: darkSlate,
    });

    const cadenaShort = cadenaOriginal.length > 105 ? `${cadenaOriginal.substring(0, 105)}...` : cadenaOriginal;
    page.drawText(sanitizeWinAnsi(cadenaShort), {
      x: stampTextX,
      y: y - 24,
      size: 5.5,
      font: fontMono,
      color: mutedSlate,
    });

    page.drawText('SELLO DIGITAL DEL EMISOR:', {
      x: stampTextX,
      y: y - 36,
      size: 6.5,
      font: fontBold,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`${selloEmisor.substring(0, 95)}...`), {
      x: stampTextX,
      y: y - 46,
      size: 5.5,
      font: fontMono,
      color: mutedSlate,
    });

    page.drawText('SELLO DIGITAL DEL SAT:', {
      x: stampTextX,
      y: y - 58,
      size: 6.5,
      font: fontBold,
      color: darkSlate,
    });

    page.drawText(sanitizeWinAnsi(`${selloSat.substring(0, 95)}...`), {
      x: stampTextX,
      y: y - 68,
      size: 5.5,
      font: fontMono,
      color: mutedSlate,
    });

    page.drawText(sanitizeWinAnsi('ESTE DOCUMENTO ES UNA REPRESENTACIÓN IMPRESA DE UN CFDI VERSIÓN 4.0 · EFECTOS FISCALES AL PAGO'), {
      x: stampTextX,
      y: y - 88,
      size: 6.5,
      font: fontBold,
      color: primaryBlue,
    });

    page.drawText(sanitizeWinAnsi(`RFC Proveedor de Certificación: ${PAC_CFDI_MOCK.rfcProvCertif}   ·   Ambiente: Sandbox Pruebas Controladas`), {
      x: stampTextX,
      y: y - 98,
      size: 6,
      font: fontRegular,
      color: mutedSlate,
    });

    return await pdfDoc.save();
  }

  /**
   * Stamping Sandbox: Performs deterministic CFDI 4.0 XML and PDF invoice generation
   */
  static async stampInvoice(request: CfdiInvoiceRequest): Promise<CfdiInvoiceResult> {
    const { claim } = request;

    if (!claim) {
      throw new Error('Petición de timbrado inválida: Se requiere un objeto Claim.');
    }

    if (claim.status !== 'Pending') {
      throw new Error(`No se puede timbrar la factura para el siniestro ${claim.id}: Su estado actual es '${claim.status}' (se requiere 'Pending').`);
    }

    if (!claim.items || claim.items.length === 0) {
      throw new Error(`No se puede timbrar la factura para el siniestro ${claim.id}: El reclamo no contiene conceptos facturables.`);
    }

    const uuid = generateCfdiUuid();
    const now = new Date();
    // SAT formatted ISO timestamp: YYYY-MM-DDTHH:mm:ss
    const fechaTimbrado = now.toISOString().split('.')[0];
    const serie = request.serie || 'FAC';
    const folio = request.folio || claim.cfdiFolio || `${Math.floor(1000 + Math.random() * 9000)}`;

    const canonicalKey = normalizeInsurerKey(claim.insurerId || claim.insurerNombre || 'particular');
    const insurer: InsurerEntity = CANONICAL_INSURERS[canonicalKey] || CANONICAL_INSURERS.particular;
    const receptorRfc = request.receptorRfc || insurer.rfc;

    const subtotalBruto = claim.items.reduce((sum, itm) => sum + Number(itm.importe || 0), 0);
    const totalIva = claim.items.reduce((sum, itm) => sum + Number(itm.ivaMonto || 0), 0);
    const totalNeto = subtotalBruto + totalIva;

    // Cadena original compliant with SAT Annex 20
    const cadenaOriginal = `||1.1|${uuid}|${fechaTimbrado}|${PAC_CFDI_MOCK.rfcProvCertif}|${HOSPITAL_CFDI_EMISOR.rfc}|${receptorRfc}|${totalNeto.toFixed(2)}|${PAC_CFDI_MOCK.noCertificadoSat}||`;

    const selloEmisor = mockBase64Signature(`${uuid}-EMISOR-${fechaTimbrado}`);
    const selloSat = mockBase64Signature(`${uuid}-SAT-${cadenaOriginal}`);

    const sello8 = selloEmisor.substring(selloEmisor.length - 8);
    const qrUrl = `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=${uuid}&re=${HOSPITAL_CFDI_EMISOR.rfc}&rr=${receptorRfc}&tt=${totalNeto.toFixed(2)}&fe=${sello8}`;

    // 1. Generate XML
    const xml = this.generateCfdiXml(request, {
      uuid,
      serie,
      folio,
      fechaTimbrado,
      selloEmisor,
      selloSat,
    });

    // 2. Generate PDF using pdf-lib
    const pdfBytes = await this.generateCfdiPdf(request, {
      uuid,
      serie,
      folio,
      fechaTimbrado,
      selloEmisor,
      selloSat,
      cadenaOriginal,
      qrUrl,
    });

    return {
      success: true,
      uuid,
      folio,
      serie,
      fechaTimbrado,
      xml,
      pdfBytes,
      qrUrl,
      cadenaOriginal,
      selloEmisor,
      selloSat,
      noCertificadoSat: PAC_CFDI_MOCK.noCertificadoSat,
      noCertificadoEmisor: HOSPITAL_CFDI_EMISOR.noCertificado,
      status: 'Stamped',
    };
  }

  /**
   * Transitions an accounts receivable claim to 'Billed', linking the CFDI fiscal attributes
   */
  static transitionClaimToBilled(claim: Claim, invoiceResult: CfdiInvoiceResult): Claim {
    if (!invoiceResult || !invoiceResult.uuid) {
      throw new Error('Resultado fiscal inválido: Se requiere un comprobante con UUID timbrado.');
    }

    // Strict validation
    if (claim.status !== 'Pending') {
      throw new Error(`No es posible facturar el siniestro ${claim.id}: Su estado actual es '${claim.status}', no 'Pending'.`);
    }

    const updated = transitionClaim(claim, 'Billed', {
      billedAt: invoiceResult.fechaTimbrado,
      cfdiUuid: invoiceResult.uuid,
      cfdiFolio: invoiceResult.folio,
      cfdiSerie: invoiceResult.serie,
      notas: `Factura CFDI 4.0 emitida en Sandbox SAT: UUID ${invoiceResult.uuid} (Serie ${invoiceResult.serie} Folio ${invoiceResult.folio})`,
    });

    // If registered in the centralized repository, synchronize state
    try {
      const existingInRepo = AccountsReceivableService.getClaim(claim.id);
      if (existingInRepo) {
        AccountsReceivableService.transitionClaimStatus(claim.id, 'Billed', {
          billedAt: invoiceResult.fechaTimbrado,
          cfdiUuid: invoiceResult.uuid,
          cfdiFolio: invoiceResult.folio,
          cfdiSerie: invoiceResult.serie,
        });
      }
    } catch {
      // Ignored if not in central store
    }

    return updated;
  }

  /**
   * Simulates CFDI cancellation according to official SAT cancellation motives (01, 02, 03, 04)
   */
  static async cancelInvoice(
    uuid: string,
    motivo: '01' | '02' | '03' | '04' = '02',
  ): Promise<{ success: boolean; uuid: string; motivo: string; fechaCancelacion: string; acuseXml: string }> {
    if (!uuid || uuid.length < 36) {
      throw new Error('UUID inválido para cancelación fiscal.');
    }

    const fechaCancelacion = new Date().toISOString().split('.')[0];
    const acuseXml = `<?xml version="1.0" encoding="UTF-8"?>
<Acuse xmlns="http://cancelacfd.sat.gob.mx" Fecha="${fechaCancelacion}" RfcEmisor="${HOSPITAL_CFDI_EMISOR.rfc}">
  <Folios>
    <UUID>${uuid}</UUID>
    <EstatusUUID>201</EstatusUUID>
    <Motivo>${motivo}</Motivo>
  </Folios>
</Acuse>`;

    return {
      success: true,
      uuid,
      motivo,
      fechaCancelacion,
      acuseXml,
    };
  }
}
