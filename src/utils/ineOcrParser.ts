/**
 * Extractor inteligente de datos de identificaciones mexicanas (INE/IFE/CURP).
 * Soporta análisis de texto frontal, CURP y Machine Readable Zone (MRZ) posterior.
 */

export interface ExtractedIdData {
  nombre?: string;
  curp?: string;
  fechaNacimiento?: string; // YYYY-MM-DD
  edad?: number;
  sexo?: "M" | "F";
  claveElector?: string;
  entidad?: string;
  rawText?: string;
  confidence: number; // 0 to 1
}

const CURP_REGEX = /[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d/i;

/**
 * Extrae fecha de nacimiento y sexo a partir de una CURP válida.
 */
export function parseCurpData(curp: string): { fechaNacimiento?: string; edad?: number; sexo?: "M" | "F" } {
  const match = curp.toUpperCase().match(CURP_REGEX);
  if (!match) return {};

  const clean = match[0];
  const yyStr = clean.substring(4, 6);
  const mmStr = clean.substring(6, 8);
  const ddStr = clean.substring(8, 10);
  const sexChar = clean.charAt(10);

  const yy = parseInt(yyStr, 10);
  const mm = parseInt(mmStr, 10);
  const dd = parseInt(ddStr, 10);

  if (isNaN(yy) || isNaN(mm) || isNaN(dd) || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return {};
  }

  // Determinar siglo (si yy > año actual % 100 -> siglo XX, de lo contrario siglo XXI)
  const currentYear = new Date().getFullYear();
  const currentYY = currentYear % 100;
  const fullYear = yy > currentYY ? 1900 + yy : 2000 + yy;

  const mmFormatted = mm.toString().padStart(2, "0");
  const ddFormatted = dd.toString().padStart(2, "0");
  const fechaNacimiento = `${fullYear}-${mmFormatted}-${ddFormatted}`;

  // Calcular edad exacta
  const birthDate = new Date(fullYear, mm - 1, dd);
  const today = new Date();
  let edad = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    edad--;
  }

  const sexo: "M" | "F" | undefined = sexChar === "H" ? "M" : sexChar === "M" ? "F" : undefined;

  return {
    fechaNacimiento,
    edad: Math.max(0, edad),
    sexo,
  };
}

/**
 * Analiza texto libre u OCR de una credencial para extraer campos estructurados.
 */
export function parseIneOcrText(text: string): ExtractedIdData {
  const result: ExtractedIdData = {
    confidence: 0,
    rawText: text,
  };

  if (!text || typeof text !== "string") return result;

  const lines = text
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Búsqueda de CURP
  for (const line of lines) {
    const curpMatch = line.match(CURP_REGEX);
    if (curpMatch) {
      result.curp = curpMatch[0].toUpperCase();
      const fromCurp = parseCurpData(result.curp);
      if (fromCurp.fechaNacimiento) result.fechaNacimiento = fromCurp.fechaNacimiento;
      if (fromCurp.edad !== undefined) result.edad = fromCurp.edad;
      if (fromCurp.sexo) result.sexo = fromCurp.sexo;
      result.confidence += 0.45;
      break;
    }
  }

  // 2. Búsqueda de Nombre en formato INE frontal
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toUpperCase();
    if (line.includes("NOMBRE") || line.includes("APELLIDO PATERNO")) {
      const candidates = [];
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const nextLine = lines[j].trim();
        if (!/^(DOMICILIO|EDAD|SEXO|FOLIO|CLAVE|CURP|ESTADO|MUNICIPIO|SECCION|VIGENCIA)/i.test(nextLine)) {
          const cleanName = nextLine.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, "").trim();
          if (cleanName.length > 2) {
            candidates.push(cleanName);
          }
        } else {
          break;
        }
      }
      if (candidates.length > 0) {
        result.nombre = candidates.join(" ").replace(/\s+/g, " ");
        result.confidence += 0.35;
        break;
      }
    }
  }

  // 3. Fallback de Nombre por MRZ en reverso (IDMEX...)
  if (!result.nombre) {
    for (const line of lines) {
      if (line.includes("<<") && line.length > 10) {
        const parts = line.split("<<").filter(Boolean);
        if (parts.length >= 2) {
          const apPaterno = parts[0].replace(/[^a-zA-ZñÑ]/g, "").trim();
          const rest = parts[1].split("<").filter(Boolean);
          const apMaterno = rest[0]?.replace(/[^a-zA-ZñÑ]/g, "").trim() || "";
          const nombres = rest.slice(1).join(" ").replace(/[^a-zA-ZñÑ\s]/g, "").trim();
          if (apPaterno && nombres) {
            result.nombre = `${nombres} ${apPaterno} ${apMaterno}`.trim();
            result.confidence += 0.35;
            break;
          }
        }
      }
    }
  }

  // 4. Búsqueda de Sexo si aún no se tiene
  if (!result.sexo) {
    for (const line of lines) {
      if (/SEXO\s*[:.]?\s*([HM])/i.test(line)) {
        const match = line.match(/SEXO\s*[:.]?\s*([HM])/i);
        if (match) {
          result.sexo = match[1].toUpperCase() === "H" ? "M" : "F";
          result.confidence += 0.15;
          break;
        }
      }
    }
  }

  return result;
}
