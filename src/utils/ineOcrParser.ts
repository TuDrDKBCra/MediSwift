/**
 * Extractor universal e inteligente de datos de identificaciones oficiales.
 * Soporta INE/IFE (frente, reverso MRZ TD1 y QR), Constancias CURP, Pasaportes (TD3) y Licencias.
 */
import { ESTADOS_MAP } from './curpValidator';

export interface ExtractedIdData {
  nombre?: string;
  primerNombre?: string;
  segundoNombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  curp?: string;
  fechaNacimiento?: string; // YYYY-MM-DD
  edad?: number;
  sexo?: 'M' | 'F';
  claveElector?: string;
  entidad?: string;
  documentType?: 'INE' | 'Pasaporte' | 'CURP' | 'Licencia' | 'QR' | 'Identificación';
  rawText?: string;
  confidence: number; // 0 to 1
}

const STRICT_CURP_REGEX = /[A-Z]{4}\s?\d{6}\s?[HM]\s?[A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}\s?[A-Z0-9]\s?\d/i;
const LOOSE_CURP_REGEX = /[A-Z0-9]{4}[\s-]?\d{6}[\s-]?[HM][\s-]?[A-Z]{5}[\s-]?[A-Z0-9]{2}/i;
const CLAVE_ELECTOR_REGEX = /[A-Z]{6}\s?\d{6}\s?\d{2}\s?[HM]\s?\d{3}/i;

const MONTH_MAP: Record<string, string> = {
  ENE: '01', JAN: '01',
  FEB: '02',
  MAR: '03',
  ABR: '04', APR: '04',
  MAY: '05',
  JUN: '06',
  JUL: '07',
  AGO: '08', AUG: '08',
  SEP: '09', SET: '09',
  OCT: '10',
  NOV: '11',
  DIC: '12', DEC: '12',
};

const HEADER_NOISE_REGEX = /^(INSTITUTO|NACIONAL|ELECTORAL|FEDERAL|CREDENCIAL|PARA|VOTAR|ESTADOS|UNIDOS|MEXICANOS|MEXICO|GOBIERNO|SECRETARIA|REGISTRO|POBLACION|CONSTANCIA|CLAVE|UNICA|IDENTIDAD|PASAPORTE|LICENCIA|CONDUCIR|PASSPORT|DRIVER|LICENSE|DE|LA|DEL|EL|LOS|LAS|Y)$/i;

function coerceLetters(str: string): string {
  return str
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/2/g, 'Z')
    .replace(/4/g, 'A')
    .replace(/5/g, 'S')
    .replace(/6/g, 'G')
    .replace(/8/g, 'B');
}

function coerceDigits(str: string): string {
  return str
    .replace(/[OQD]/g, '0')
    .replace(/[IL|!]/g, '1')
    .replace(/Z/g, '2')
    .replace(/A/g, '4')
    .replace(/S/g, '5')
    .replace(/G/g, '6')
    .replace(/T/g, '7')
    .replace(/B/g, '8');
}

function repairCurpCandidate(rawToken: string): string | null {
  const clean = rawToken.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 18) return null;

  const p0_3 = coerceLetters(clean.slice(0, 4));
  const p4_9 = coerceDigits(clean.slice(4, 10));
  const p10 = clean.charAt(10) === 'H' || clean.charAt(10) === 'M' ? clean.charAt(10) : '';
  const p11_12 = coerceLetters(clean.slice(11, 13));
  const p13_15 = coerceLetters(clean.slice(13, 16));
  const yy = parseInt(p4_9.slice(0, 2), 10);
  const currentYY = new Date().getFullYear() % 100;
  // Si el año YY supera al actual (ej. 85 > 26), corresponde al siglo XX: el pos 16 es dígito (repara O->0, I->1)
  const rawP16 = clean.charAt(16);
  const p16 = yy > currentYY && !/[0-9]/.test(rawP16) ? coerceDigits(rawP16) : rawP16;
  const p17 = coerceDigits(clean.charAt(17));

  if (!p10) return null;
  if (!ESTADOS_MAP[p11_12]) return null;

  const candidate = `${p0_3}${p4_9}${p10}${p11_12}${p13_15}${p16}${p17}`;
  if (!/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(candidate)) return null;

  const mm = parseInt(p4_9.slice(2, 4), 10);
  const dd = parseInt(p4_9.slice(4, 6), 10);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

  return candidate;
}

function ageFromIsoDate(isoDate: string): number | undefined {
  const [yyyy, mm, dd] = isoDate.split('-').map(Number);
  if (!yyyy || !mm || !dd) return undefined;
  const birth = new Date(yyyy, mm - 1, dd);
  if (Number.isNaN(birth.getTime())) return undefined;
  const today = new Date();
  let edad = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    edad -= 1;
  }
  return Math.max(0, edad);
}

function birthFromYYMMDD(yy: number, mm: number, dd: number, char16?: string): { fechaNacimiento?: string; edad?: number } {
  if (Number.isNaN(yy) || Number.isNaN(mm) || Number.isNaN(dd) || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return {};
  }
  const currentYear = new Date().getFullYear();
  const currentYY = currentYear % 100;
  // Un año YY > año actual pertenece siempre al siglo XX (evita falsos futuros como 2085 por OCR O/0 en pos 16)
  const isCentury21 =
    yy <= currentYY &&
    (char16 !== undefined ? /[A-Z]/.test(char16) : true);
  const fullYear = isCentury21 ? 2000 + yy : 1900 + yy;
  const fechaNacimiento = `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  return {
    fechaNacimiento,
    edad: ageFromIsoDate(fechaNacimiento),
  };
}

/**
 * Extrae fecha de nacimiento, edad, sexo y entidad a partir de una CURP válida.
 */
export function parseCurpData(curp: string): {
  fechaNacimiento?: string;
  edad?: number;
  sexo?: 'M' | 'F';
  entidad?: string;
} {
  const clean = (curp || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const match = clean.match(/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/);
  if (!match) return {};

  const yy = parseInt(clean.substring(4, 6), 10);
  const mm = parseInt(clean.substring(6, 8), 10);
  const dd = parseInt(clean.substring(8, 10), 10);
  const sexChar = clean.charAt(10);
  const entidad = clean.substring(11, 13);
  const { fechaNacimiento, edad } = birthFromYYMMDD(yy, mm, dd, clean.charAt(16));
  if (!fechaNacimiento) return {};

  const sexo: 'M' | 'F' | undefined = sexChar === 'H' ? 'M' : sexChar === 'M' ? 'F' : undefined;
  return {
    fechaNacimiento,
    edad,
    sexo,
    entidad: ESTADOS_MAP[entidad] ? entidad : undefined,
  };
}

function cleanNameLine(raw: string): string {
  // Elimina etiquetas de columna derecha que Tesseract llega a concatenar en la misma línea
  const withoutRightCol = raw
    .replace(/\b(SEXO|SEX|GENDER|FECHA\s*(?:DE)?\s*NACIMIENTO|NACIMIENTO|EDAD|DOMICILIO|CLAVE|CURP|ESTADO|MUNICIPIO|SECCION|VIGENCIA|EMISION|REGISTRO|FOLIO|A[ÑN]O)\b.*$/i, '')
    .replace(/\b\d{2}[./-]\d{2}[./-]\d{2,4}\b.*$/, '');

  const cleaned = withoutRightCol
    .replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';

  // Filtra líneas compuestas solo de encabezados de credencial o iniciales sueltas inválidas
  const nonNoiseWords = words.filter((w) => !HEADER_NOISE_REGEX.test(w));
  if (nonNoiseWords.length === 0) return '';
  if (cleaned.length < 2) return '';
  if (words.length === 1 && (cleaned === 'H' || cleaned === 'M' || cleaned === 'F')) return '';

  return cleaned;
}

function splitFirstAndRest(str: string): [string, string] {
  const tokens = str.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return ['', ''];
  if (tokens.length === 1) return [tokens[0], ''];
  // Respeta partículas comunes en apellidos/nombres compuestos
  const particles = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'SAN', 'SANTA', 'SANTO', 'MC', 'MAC', 'VAN', 'VON', 'DA', 'DI']);
  let splitIdx = 1;
  if (particles.has(tokens[0].toUpperCase()) && tokens.length >= 2) {
    splitIdx = 2;
    if ((tokens[0].toUpperCase() === 'DE' || tokens[0].toUpperCase() === 'A') && tokens.length >= 3 && /^(LA|LAS|LOS|EL)$/i.test(tokens[1])) {
      splitIdx = 3;
    }
  }
  return [tokens.slice(0, splitIdx).join(' '), tokens.slice(splitIdx).join(' ')];
}

function applyThreeLineMexicanName(result: ExtractedIdData, parts: string[]): void {
  if (parts.length >= 4) {
    result.apellidoPaterno = parts[0];
    result.apellidoMaterno = parts[1];
    result.primerNombre = parts[2];
    result.segundoNombre = parts.slice(3).join(' ');
    result.nombre = `${result.primerNombre} ${result.segundoNombre} ${result.apellidoPaterno} ${result.apellidoMaterno}`.replace(/\s+/g, ' ').trim();
  } else if (parts.length === 3) {
    result.apellidoPaterno = parts[0];
    result.apellidoMaterno = parts[1];
    const [n1, n2] = splitFirstAndRest(parts[2]);
    result.primerNombre = n1;
    result.segundoNombre = n2;
    result.nombre = `${parts[2]} ${parts[0]} ${parts[1]}`.replace(/\s+/g, ' ').trim();
  } else if (parts.length === 2) {
    const [ap1, ap2] = splitFirstAndRest(parts[0]);
    const [n1, n2] = splitFirstAndRest(parts[1]);
    result.apellidoPaterno = ap1;
    result.apellidoMaterno = ap2;
    result.primerNombre = n1;
    result.segundoNombre = n2;
    result.nombre = `${parts[1]} ${parts[0]}`.replace(/\s+/g, ' ').trim();
  } else if (parts.length === 1) {
    result.nombre = parts[0];
  }
}

function parsePipeQrText(text: string): ExtractedIdData | null {
  const parts = text.split('|').map((p) => p.trim());
  if (parts.length < 4) return null;
  const maybeCurp = repairCurpCandidate(parts[0]);
  if (!maybeCurp) return null;
  const fromCurp = parseCurpData(maybeCurp);
  const res: ExtractedIdData = {
    curp: maybeCurp,
    fechaNacimiento: fromCurp.fechaNacimiento,
    edad: fromCurp.edad,
    sexo: fromCurp.sexo,
    entidad: fromCurp.entidad,
    documentType: 'QR',
    rawText: text,
    confidence: 0.9,
  };
  if (parts[1] && parts[2] && parts[3]) {
    res.apellidoPaterno = parts[1];
    res.apellidoMaterno = parts[2];
    const [n1, n2] = splitFirstAndRest(parts[3]);
    res.primerNombre = n1;
    res.segundoNombre = n2;
    res.nombre = `${parts[3]} ${parts[1]} ${parts[2]}`.replace(/\s+/g, ' ').trim();
  }
  return res;
}

/**
 * Analiza texto libre, MRZ, QR o salidas de OCR de una credencial oficial.
 */
export function parseIneOcrText(text: string): ExtractedIdData {
  const result: ExtractedIdData = {
    confidence: 0,
    rawText: text,
  };

  if (!text || typeof text !== 'string') return result;

  // 0. Caso rápido: código QR de constancia CURP con delimitador "|"
  if (text.includes('|')) {
    const qrParsed = parsePipeQrText(text);
    if (qrParsed) return qrParsed;
  }

  const upperWhole = text.toUpperCase();
  if (/INSTITUTO\s+NACIONAL\s+ELECTORAL|INSTITUTO\s+FEDERAL\s+ELECTORAL|CREDENCIAL\s+PARA\s+VOTAR|IDMEX/.test(upperWhole)) {
    result.documentType = 'INE';
  } else if (/PASAPORTE|PASSPORT|P<[A-Z]{3}/.test(upperWhole)) {
    result.documentType = 'Pasaporte';
  } else if (/CONSTANCIA\s+DE\s+LA\s+CLAVE|REGISTRO\s+NACIONAL\s+DE\s+POBLACI/.test(upperWhole)) {
    result.documentType = 'CURP';
  } else if (/LICENCIA\s+(?:PARA\s+)?CONDUCIR|DRIVER/.test(upperWhole)) {
    result.documentType = 'Licencia';
  }

  const lines = text
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Búsqueda estricta y con reparación posicional de CURP (18 caracteres)
  for (const line of lines) {
    const strict = line.toUpperCase().match(STRICT_CURP_REGEX);
    if (strict) {
      const cleaned = repairCurpCandidate(strict[0]) || strict[0].replace(/\s+/g, '');
      const parsed = parseCurpData(cleaned);
      if (parsed.fechaNacimiento) {
        result.curp = cleaned;
        result.fechaNacimiento = parsed.fechaNacimiento;
        result.edad = parsed.edad;
        result.sexo = parsed.sexo;
        result.entidad = parsed.entidad;
        result.confidence += 0.45;
        break;
      }
    }
  }

  if (!result.curp) {
    const tokenCandidates: string[] = [];
    for (const m of upperWhole.matchAll(/\bCURP\s*[:.]?\s*([A-Z0-9]{4}[\s-]?[A-Z0-9]{6}[\s-]?[A-Z0-9]{8})/g)) {
      if (m[1]) tokenCandidates.push(m[1]);
    }
    for (const m of upperWhole.matchAll(/\b([A-Z0-9]{18})\b/g)) {
      if (m[1]) tokenCandidates.push(m[1]);
    }
    for (const m of upperWhole.matchAll(/\b([A-Z0-9]{4}[\s-]?[A-Z0-9]{6}[\s-]?[A-Z0-9]{8})\b/g)) {
      if (m[1]) tokenCandidates.push(m[1]);
    }
    for (const cand of tokenCandidates) {
      const repaired = repairCurpCandidate(cand);
      if (repaired) {
        const parsed = parseCurpData(repaired);
        if (parsed.fechaNacimiento) {
          result.curp = repaired;
          result.fechaNacimiento = parsed.fechaNacimiento;
          result.edad = parsed.edad;
          result.sexo = parsed.sexo;
          result.entidad = parsed.entidad;
          result.confidence += 0.4;
          break;
        }
      }
    }
  }

  if (!result.curp) {
    const loose = upperWhole.match(LOOSE_CURP_REGEX);
    if (loose) {
      const repaired = repairCurpCandidate(loose[0]);
      if (repaired) {
        const parsed = parseCurpData(repaired);
        if (parsed.fechaNacimiento) {
          result.curp = repaired;
          result.fechaNacimiento = parsed.fechaNacimiento;
          result.edad = parsed.edad;
          result.sexo = parsed.sexo;
          result.entidad = parsed.entidad;
          result.confidence += 0.4;
        }
      }
    }
  }

  // 1b. Clave de Elector (para INE MX: también contiene YYMMDD y sexo)
  const ceMatch = upperWhole.match(CLAVE_ELECTOR_REGEX);
  if (ceMatch) {
    result.claveElector = ceMatch[0].replace(/\s+/g, '');
  }

  // 2. Extracción Universal MRZ (Pasaportes TD3 y reverso de INE TD1)
  for (const line of lines) {
    const cleanLine = line.replace(/\s+/g, '').toUpperCase();
    if (!result.nombre && cleanLine.includes('<<')) {
      let mrzNamePart: string | null = cleanLine;
      if (/^[PVI]<[A-Z]{3}/.test(cleanLine)) {
        // Si tiene dígitos en los primeros 14 chars suele ser línea 1 de TD1 (documento), no nombre
        mrzNamePart = /\d/.test(cleanLine.slice(2, 16)) ? null : cleanLine.substring(5);
      } else if (/^IDMEX|\d{4,}/.test(cleanLine)) {
        // Línea 1 o 2 de TD1 / pasaporte con números de folio
        mrzNamePart = null;
      }

      if (mrzNamePart) {
        const parts = mrzNamePart.split('<<').filter(Boolean);
        if (parts.length >= 2) {
          const surnameClean = parts[0].replace(/<+/g, ' ').replace(/[^a-zA-ZñÑ\s]/g, '').trim();
          const givenClean = parts[1].replace(/<+/g, ' ').replace(/[^a-zA-ZñÑ\s]/g, '').trim();
          if (surnameClean.length >= 2 && givenClean.length >= 2) {
            const [ap1, ap2] = splitFirstAndRest(surnameClean);
            const [n1, n2] = splitFirstAndRest(givenClean);
            result.apellidoPaterno = ap1;
            result.apellidoMaterno = ap2;
            result.primerNombre = n1;
            result.segundoNombre = n2;
            result.nombre = `${givenClean} ${surnameClean}`.replace(/\s+/g, ' ').trim();
            result.confidence += 0.35;
          }
        }
      }
    }

    // Línea 2 de MRZ TD1 (INE reverso: YYMMDD + dig + Sex + YYMMDD...) o TD3 pasaporte
    if (!result.fechaNacimiento || !result.sexo) {
      const mrzDobMatch = cleanLine.match(/^(\d{6})\d([HMF<])(\d{6})\d/);
      const td3DobMatch = cleanLine.match(/[A-Z<]{3}(\d{6})\d([HMF<])(\d{6})\d/);
      const dobHit = mrzDobMatch || td3DobMatch;
      if (dobHit) {
        const yymmdd = dobHit[1];
        const yy = parseInt(yymmdd.slice(0, 2), 10);
        const mm = parseInt(yymmdd.slice(2, 4), 10);
        const dd = parseInt(yymmdd.slice(4, 6), 10);
        if (!result.fechaNacimiento) {
          const b = birthFromYYMMDD(yy, mm, dd);
          if (b.fechaNacimiento) {
            result.fechaNacimiento = b.fechaNacimiento;
            result.edad = b.edad;
            result.confidence += 0.15;
          }
        }
        if (!result.sexo && dobHit[2] !== '<') {
          result.sexo = dobHit[2] === 'F' ? 'F' : 'M';
          result.confidence += 0.1;
        }
      }
    }
  }

  // 3. Etiquetas explícitas separadas (Constancias CURP GOB.MX / IFE clásico / Licencias)
  if (!result.nombre) {
    let pPat = '';
    let pMat = '';
    let pNom = '';
    for (let i = 0; i < lines.length; i++) {
      const up = lines[i].toUpperCase();
      const valSameLine = (re: RegExp) => {
        const m = lines[i].match(re);
        return m && m[1] ? cleanNameLine(m[1]) : '';
      };
      const nextClean = i + 1 < lines.length ? cleanNameLine(lines[i + 1]) : '';

      if (/PRIMER\s*APELLIDO|APELLIDO\s*PATERNO/i.test(up) && !pPat) {
        pPat = valSameLine(/(?:PRIMER\s*APELLIDO|APELLIDO\s*PATERNO)\s*[:.]?\s*(.+)$/i) || nextClean;
      } else if (/SEGUNDO\s*APELLIDO|APELLIDO\s*MATERNO/i.test(up) && !pMat) {
        pMat = valSameLine(/(?:SEGUNDO\s*APELLIDO|APELLIDO\s*MATERNO)\s*[:.]?\s*(.+)$/i) || nextClean;
      } else if (/NOMBRES?\s*\(S\)|PRIMER\s*NOMBRE/i.test(up) && !pNom) {
        pNom = valSameLine(/(?:NOMBRES?\s*\(S\)|PRIMER\s*NOMBRE)\s*[:.]?\s*(.+)$/i) || nextClean;
      }
    }
    if (pPat && pNom) {
      const parts = [pPat, pMat, pNom].filter(Boolean);
      applyThreeLineMexicanName(result, parts);
      if (result.nombre) result.confidence += 0.35;
    }
  }

  // 4. Extracción de Nombre mediante bloque "NOMBRE" (INE Frontal estándar) o etiqueta NAME
  if (!result.nombre) {
    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const upperLine = rawLine.toUpperCase().trim();
      const isIneNombreHeader = /(?:^|\b)(N[O0]M[B8]RE|NAME|GIVEN\s*NAME|SURNAME)\b/i.test(upperLine);
      if (!isIneNombreHeader) continue;

      // Evita dispararse en encabezados como "NOMBRE COMPLETO DE..." si no tiene contenido
      const candidates: string[] = [];

      // ¿El valor viene en la misma línea después de "NOMBRE:"?
      const inlineMatch = rawLine.match(/(?:N[O0]M[B8]RE|NAME|GIVEN\s*NAME|SURNAME)\s*[:.]\s*(.+)$/i);
      if (inlineMatch && inlineMatch[1]) {
        const inlineClean = cleanNameLine(inlineMatch[1]);
        if (inlineClean.length >= 2) candidates.push(inlineClean);
      }

      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        const nextLine = lines[j].trim();
        if (/^(DOMICILIO|CALLE|COLONIA|EDAD|CLAVE|CURP|ESTADO|MUNICIPIO|LOCALIDAD|SECCION|VIGENCIA|EMISION|REGISTRO|A[ÑN]O|FOLIO|ADDRESS|DOB|DATE OF BIRTH|NATIONALITY|EXPIRY|ISSUE)/i.test(nextLine)) {
          break;
        }
        const cleaned = cleanNameLine(nextLine);
        if (cleaned.length >= 2 && !nextLine.includes('<<')) {
          candidates.push(cleaned);
        }
      }

      if (candidates.length > 0) {
        const looksLikeMexicanIneBlock =
          /N[O0]M[B8]RE/i.test(upperLine) &&
          !inlineMatch &&
          candidates.length >= 2;

        if (looksLikeMexicanIneBlock) {
          applyThreeLineMexicanName(result, candidates);
        } else {
          result.nombre = candidates.join(' ').replace(/\s+/g, ' ').trim();
        }
        if (result.nombre) {
          result.confidence += 0.35;
          break;
        }
      }
    }
  }

  // 5. Fallback de Fecha de Nacimiento si la CURP y el MRZ no la dieron
  if (!result.fechaNacimiento) {
    const compact = text.replace(/\s+/g, ' ');
    const labeledNum = compact.match(/(?:NACIMIENTO|F\.?\s*NAC|DOB|DATE\s*OF\s*BIRTH|BIRTH)\s*[:.]?\s*(\d{2})[\s./-](\d{2})[\s./-](\d{2,4})/i);
    const labeledTextMonth = compact.match(/(?:NACIMIENTO|DOB|BIRTH)\s*[:.]?\s*(\d{1,2})[\s/-]+(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|SET|OCT|NOV|DIC|JAN|APR|AUG|DEC)[A-Z]*[\s/-]+(\d{4})/i);

    let ddStr = '';
    let mmStr = '';
    let yyyyStr = '';

    if (labeledNum) {
      ddStr = labeledNum[1];
      mmStr = labeledNum[2];
      yyyyStr = labeledNum[3];
    } else if (labeledTextMonth) {
      ddStr = labeledTextMonth[1].padStart(2, '0');
      mmStr = MONTH_MAP[labeledTextMonth[2].toUpperCase().slice(0, 3)] || '';
      yyyyStr = labeledTextMonth[3];
    } else {
      // Búsqueda suelta excluyendo líneas de vigencia/emisión/registro
      for (const line of lines) {
        if (/(VIGENCIA|EMISION|REGISTRO|EXPIRY|EXPIRES|ISSUE)/i.test(line)) continue;
        const m = line.match(/\b(\d{2})[./-](\d{2})[./-](\d{4})\b/);
        if (m) {
          const yr = parseInt(m[3], 10);
          if (yr >= 1910 && yr <= new Date().getFullYear()) {
            ddStr = m[1];
            mmStr = m[2];
            yyyyStr = m[3];
            break;
          }
        }
      }
    }

    if (ddStr && mmStr && yyyyStr) {
      let dd = ddStr;
      let mm = mmStr;
      let yyyy = yyyyStr;
      if (parseInt(mm, 10) > 12 && parseInt(dd, 10) <= 12) {
        const temp = dd;
        dd = mm;
        mm = temp;
      }
      if (yyyy.length === 2) {
        yyyy = (parseInt(yyyy, 10) > 30 ? '19' : '20') + yyyy;
      }
      const mmNum = parseInt(mm, 10);
      const ddNum = parseInt(dd, 10);
      const yyyyNum = parseInt(yyyy, 10);
      if (mmNum >= 1 && mmNum <= 12 && ddNum >= 1 && ddNum <= 31 && yyyyNum >= 1900 && yyyyNum <= new Date().getFullYear()) {
        result.fechaNacimiento = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
        result.edad = ageFromIsoDate(result.fechaNacimiento);
        result.confidence += 0.15;
      }
    }
  }

  // Fallback de Fecha de Nacimiento desde Clave de Elector
  if (!result.fechaNacimiento && result.claveElector) {
    const m = result.claveElector.match(/^[A-Z]{6}(\d{2})(\d{2})(\d{2})\d{2}([HM])\d{3}$/);
    if (m) {
      const b = birthFromYYMMDD(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
      if (b.fechaNacimiento) {
        result.fechaNacimiento = b.fechaNacimiento;
        result.edad = b.edad;
        result.confidence += 0.1;
      }
    }
  }

  // 6. Búsqueda de Sexo/Gender
  if (!result.sexo) {
    for (const line of lines) {
      const match = line.match(/(SEXO|SEX|GENDER)\s*[:.]?\s*(MASCULINO|FEMENINO|HOMBRE|MUJER|MALE|FEMALE|[HMF])\b/i);
      if (match) {
        const token = match[2].toUpperCase();
        if (token === 'H' || token === 'MASCULINO' || token === 'HOMBRE' || token === 'MALE') {
          result.sexo = 'M';
        } else if (token === 'F' || token === 'FEMENINO' || token === 'MUJER' || token === 'FEMALE') {
          result.sexo = 'F';
        } else if (token === 'M') {
          result.sexo = line.toUpperCase().includes('SEXO') ? 'F' : 'M';
        }
        if (result.sexo) {
          result.confidence += 0.15;
          break;
        }
      }
    }
  }

  // Fallback Sexo desde Clave de Elector
  if (!result.sexo && result.claveElector) {
    const ch = result.claveElector.charAt(14);
    if (ch === 'H' || ch === 'M') {
      result.sexo = ch === 'H' ? 'M' : 'F';
    }
  }

  return result;
}
