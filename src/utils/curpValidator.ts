export interface CurpValidationResult {
  isValid: boolean;
  curpClean: string;
  error?: string;
  fechaNacimiento?: string;
  edad?: number;
  sexo?: 'M' | 'F';
  estadoNacimiento?: string;
}

const ESTADOS_MAP: Record<string, string> = {
  AS: 'Aguascalientes',
  BC: 'Baja California',
  BS: 'Baja California Sur',
  CC: 'Campeche',
  CL: 'Coahuila',
  CM: 'Colima',
  CS: 'Chiapas',
  CH: 'Chihuahua',
  DF: 'Ciudad de México',
  DG: 'Durango',
  GT: 'Guanajuato',
  GR: 'Guerrero',
  HG: 'Hidalgo',
  JC: 'Jalisco',
  MC: 'Estado de México',
  MN: 'Michoacán',
  MS: 'Morelos',
  NT: 'Nayarit',
  NL: 'Nuevo León',
  OC: 'Oaxaca',
  PL: 'Puebla',
  QT: 'Querétaro',
  QR: 'Quintana Roo',
  SP: 'San Luis Potosí',
  SL: 'Sinaloa',
  SR: 'Sonora',
  TC: 'Tabasco',
  TS: 'Tamaulipas',
  TL: 'Tlaxcala',
  VZ: 'Veracruz',
  YN: 'Yucatán',
  ZS: 'Zacatecas',
  NE: 'Nacido en el Extranjero',
};

const CURP_REGEX = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;

export function validateCurp(rawCurp: string): CurpValidationResult {
  const curpClean = (rawCurp || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!curpClean) {
    return { isValid: false, curpClean: '', error: 'La CURP no puede estar vacía' };
  }

  if (curpClean.length !== 18) {
    return {
      isValid: false,
      curpClean,
      error: `Longitud incorrecta (${curpClean.length}/18 caracteres). Debe tener exactamente 18 caracteres.`,
    };
  }

  if (!CURP_REGEX.test(curpClean)) {
    return {
      isValid: false,
      curpClean,
      error: 'Estructura inválida. Debe seguir el formato oficial RENAPO (ej. ABCD900101HBCXYZ01).',
    };
  }

  const estadoCode = curpClean.substring(11, 13);
  const estadoNacimiento = ESTADOS_MAP[estadoCode];
  if (!estadoNacimiento) {
    return {
      isValid: false,
      curpClean,
      error: `Clave de entidad federativa desconocida (${estadoCode}).`,
    };
  }

  const yyStr = curpClean.substring(4, 6);
  const mmStr = curpClean.substring(6, 8);
  const ddStr = curpClean.substring(8, 10);
  const sexChar = curpClean.charAt(10);

  const yy = parseInt(yyStr, 10);
  const mm = parseInt(mmStr, 10);
  const dd = parseInt(ddStr, 10);

  if (isNaN(yy) || isNaN(mm) || isNaN(dd) || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return { isValid: false, curpClean, error: 'Fecha contenida en la CURP es inválida' };
  }

  const currentYear = new Date().getFullYear();
  const currentYY = currentYear % 100;
  // El caracter 16 determina siglo: si es número, siglo XX (1900-1999); si es letra, siglo XXI (2000-2099)
  const char16 = curpClean.charAt(16);
  const isCentury21 = /[A-Z]/.test(char16) || (!/[0-9]/.test(char16) && yy <= currentYY);
  const fullYear = isCentury21 ? 2000 + yy : 1900 + yy;

  const mmFormatted = mm.toString().padStart(2, '0');
  const ddFormatted = dd.toString().padStart(2, '0');
  const fechaNacimiento = `${fullYear}-${mmFormatted}-${ddFormatted}`;

  const birthDate = new Date(fullYear, mm - 1, dd);
  const today = new Date();
  let edad = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    edad--;
  }

  const sexo: 'M' | 'F' = sexChar === 'H' ? 'M' : 'F';

  return {
    isValid: true,
    curpClean,
    fechaNacimiento,
    edad: Math.max(0, edad),
    sexo,
    estadoNacimiento,
  };
}
