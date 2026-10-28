/**
 * Extractor universal e inteligente de datos de identificaciones.
 * Soporta análisis de texto frontal, MRZ universal (Pasaportes, IDs), y formato INE.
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

const CURP_REGEX = /[A-Z]{4}\s?\d{6}\s?[HM]\s?[A-Z]{5}\s?[A-Z0-9]\s?\d/i;

/**
 * Extrae fecha de nacimiento y sexo a partir de una CURP válida.
 */
export function parseCurpData(curp: string): { fechaNacimiento?: string; edad?: number; sexo?: "M" | "F" } {
  const match = curp.toUpperCase().match(CURP_REGEX);
  if (!match) return {};

  const clean = match[0].replace(/\s+/g, '');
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

  const currentYear = new Date().getFullYear();
  const currentYY = currentYear % 100;
  const char16 = clean.charAt(16);
  const isCentury21 = /[A-Z]/.test(char16) || (!/[0-9]/.test(char16) && yy <= currentYY);
  const fullYear = isCentury21 ? 2000 + yy : 1900 + yy;

  const mmFormatted = mm.toString().padStart(2, "0");
  const ddFormatted = dd.toString().padStart(2, "0");
  const fechaNacimiento = `${fullYear}-${mmFormatted}-${ddFormatted}`;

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
 * Analiza texto libre u OCR de una credencial/pasaporte para extraer campos estructurados.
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

  // 1. Búsqueda de CURP (exclusivo MX pero muy seguro si existe)
  for (const line of lines) {
    const curpMatch = line.match(CURP_REGEX);
    if (curpMatch) {
      result.curp = curpMatch[0].replace(/\s+/g, '').toUpperCase();
      const fromCurp = parseCurpData(result.curp);
      if (fromCurp.fechaNacimiento) result.fechaNacimiento = fromCurp.fechaNacimiento;
      if (fromCurp.edad !== undefined) result.edad = fromCurp.edad;
      if (fromCurp.sexo) result.sexo = fromCurp.sexo;
      result.confidence += 0.45;
      break;
    }
  }

  // 2. Extracción de Nombre mediante formato Universal MRZ (Pasaportes, IDs Internacionales)
  if (!result.nombre) {
    for (const line of lines) {
      if (line.includes("<<")) {
        let mrzNamePart = line;
        // Si es pasaporte TD3 "P<UTOERIKSSON<<ANNA<MARIA<<"
        if (/^[PVI]<[A-Z]{3}/.test(line)) {
           mrzNamePart = line.substring(5);
        } else if (/^[A-Z0-9I]+<+[A-Z0-9]+<</.test(line)) {
           // Probablemente línea 1 de un TD1 (ID), saltarla ya que el nombre está en la 3.
           continue;
        }

        const parts = mrzNamePart.split("<<").filter(Boolean);
        if (parts.length >= 2) {
          const surname = parts[0].replace(/[^a-zA-ZñÑ]/g, "").trim();
          const givenNames = parts[1].replace(/</g, " ").replace(/[^a-zA-ZñÑ\s]/g, "").trim();
          if (surname && givenNames) {
            result.nombre = `${givenNames} ${surname}`.trim();
            result.confidence += 0.35;
            break;
          }
        }
      }
    }
  }

  // 3. Extracción de Nombre mediante etiquetas (Universal: MX, US, etc.)
  if (!result.nombre) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].toUpperCase().trim();
      if (/(NOMBRE|APELLIDO|NAME|SURNAME|GIVEN NAME)/i.test(line)) {
        const candidates = [];
        for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
          const nextLine = lines[j].trim();
          if (/^(DOMICILIO|EDAD|SEXO|FOLIO|CLAVE|CURP|ESTADO|MUNICIPIO|SECCION|VIGENCIA|ADDRESS|DOB|DATE OF BIRTH|SEX|GENDER|NATIONALITY|EXPIRY|ISSUE)/i.test(nextLine)) {
            break;
          }
          const cleanName = nextLine.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, "").trim();
          if (cleanName.length > 2 && !cleanName.includes("<<")) {
            candidates.push(cleanName);
          }
        }
        if (candidates.length > 0) {
          // Si encontró 3 componentes (formato INE típico: Paterno, Materno, Nombres)
          if (candidates.length === 3 && line === "NOMBRE") {
            result.nombre = `${candidates[2]} ${candidates[0]} ${candidates[1]}`.replace(/\s+/g, " ");
          } 
          // Si encontró 2 componentes (apellidos, nombres)
          else if (candidates.length === 2 && line === "NOMBRE") {
            result.nombre = `${candidates[1]} ${candidates[0]}`.replace(/\s+/g, " ");
          } 
          else {
            result.nombre = candidates.join(" ").replace(/\s+/g, " ");
          }
          result.confidence += 0.35;
          break;
        }
      }
    }
  }

  // 4. Fecha de nacimiento Universal (DOB, Date of Birth, Nacimiento)
  if (!result.fechaNacimiento) {
    const compact = text.replace(/\s+/g, ' ');
    const labeled = compact.match(/(NACIMIENTO|DOB|DATE OF BIRTH|BIRTH|FECHA DE NACIMIENTO)\s*[:.]?\s*(\d{2})[\/\-.](\d{2})[\/\-.](\d{2,4})/i);
    const loose = compact.match(/\b(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})\b/);
    const hit = labeled || loose;
    if (hit) {
      // Offset matches depending on if it's labeled or loose
      const offset = labeled ? 2 : 1;
      let dd = hit[offset];
      let mm = hit[offset + 1];
      let yyyy = hit[offset + 2];
      
      // Auto-corrige formatos de mes y día (muy simple, asume formato local según si es mayor a 12)
      if (parseInt(mm, 10) > 12 && parseInt(dd, 10) <= 12) {
        const temp = dd; dd = mm; mm = temp;
      }

      if (yyyy.length === 2) yyyy = (parseInt(yyyy, 10) > 30 ? '19' : '20') + yyyy;
      result.fechaNacimiento = `${yyyy}-${mm}-${dd}`;
      const birth = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
      if (!Number.isNaN(birth.getTime())) {
        const today = new Date();
        let edad = today.getFullYear() - birth.getFullYear();
        if (
          today.getMonth() < birth.getMonth() ||
          (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
        ) {
          edad -= 1;
        }
        result.edad = Math.max(0, edad);
      }
      result.confidence += 0.15;
    }
  }

  // 5. Búsqueda de Sexo/Gender
  if (!result.sexo) {
    for (const line of lines) {
      if (/(SEXO|SEX|GENDER)\s*[:.]?\s*([HMF])/i.test(line)) {
        const match = line.match(/(SEXO|SEX|GENDER)\s*[:.]?\s*([HMF])/i);
        if (match) {
          const char = match[2].toUpperCase();
          result.sexo = char === "H" || char === "M" && line.toUpperCase().includes('SEXO') ? "M" : char === "M" && (line.toUpperCase().includes('SEX') || line.toUpperCase().includes('GENDER')) ? "M" : "F";
          // Fix for "M" meaning Male in english and Mujer in spanish:
          if (char === "M") {
            if (line.toUpperCase().includes("SEXO")) result.sexo = "F"; // Mujer
            else result.sexo = "M"; // Male
          }
          result.confidence += 0.15;
          break;
        }
      }
    }
  }

  return result;
}
