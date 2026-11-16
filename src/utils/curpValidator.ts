export interface CurpValidationResult {
  isValid: boolean;
  curpClean: string;
  error?: string;
  fechaNacimiento?: string;
  edad?: number;
  sexo?: 'M' | 'F';
  estadoNacimiento?: string;
  estadoCodigo?: string;
}

export const ESTADOS_MAP: Record<string, string> = {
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

export const ESTADOS_MEXICO_OPTIONS = Object.entries(ESTADOS_MAP).map(([code, name]) => ({
  code,
  name,
  label: `${name} (${code})`,
}));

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
    estadoCodigo: estadoCode,
  };
}


// --- AUTO-GENERADOR DE CURP ---

function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

function getFirstInternalConsonant(str: string): string {
  const consonants = 'BCDFGHJKLMNPQRSTVWXYZ';
  for (let i = 1; i < str.length; i++) {
    if (consonants.includes(str[i])) return str[i];
  }
  return 'X';
}

function getFirstInternalVowel(str: string): string {
  const vowels = 'AEIOU';
  for (let i = 1; i < str.length; i++) {
    if (vowels.includes(str[i])) return str[i];
  }
  return 'X';
}

/**
 * Genera los primeros 16 caracteres de la CURP en base a los datos del paciente.
 */
export function generatePartialCurp(
  nombre: string,
  apellidoPaterno: string,
  apellidoMaterno: string,
  fechaNacimiento: string, // YYYY-MM-DD
  sexo: 'M' | 'F' | string,
  entidad: string // Clave de 2 letras (ej. 'BC')
): string {
  const cleanPaterno = removeAccents(apellidoPaterno.trim()) || 'X';
  const cleanMaterno = removeAccents(apellidoMaterno.trim()) || 'X';
  const cleanNombre = removeAccents(nombre.trim()) || 'X';

  // 1. Letra inicial y primera vocal interna del primer apellido
  const char1 = cleanPaterno.charAt(0);
  const char2 = getFirstInternalVowel(cleanPaterno);

  // 2. Letra inicial del segundo apellido
  const char3 = cleanMaterno.charAt(0);

  // 3. Letra inicial del nombre (Considerar Jose/Maria compuestos, pero por simpleza tomamos el primero o segundo si el primero es JOSE/MARIA)
  let n = cleanNombre.split(' ');
  let usedName = n[0];
  if (n.length > 1 && (n[0] === 'JOSE' || n[0] === 'MARIA')) {
    usedName = n[1];
  }
  const char4 = usedName.charAt(0);

  // 4. Fecha de nacimiento (YYMMDD)
  const [yyyy, mm, dd] = fechaNacimiento.split('-');
  const yy = yyyy ? yyyy.substring(2, 4) : '00';
  const month = mm || '01';
  const day = dd || '01';

  // 5. Sexo
  const s = sexo.toUpperCase() === 'M' ? 'H' : sexo.toUpperCase() === 'F' ? 'M' : 'X';

  // 6. Entidad Federativa (2 letras)
  let ent = 'NE';
  if (entidad) {
    const matchedCode = Object.keys(ESTADOS_MAP).find(
      (k) => ESTADOS_MAP[k].toLowerCase() === entidad.toLowerCase()
    );
    if (matchedCode) ent = matchedCode;
    else if (entidad.length === 2) ent = entidad.toUpperCase();
  }

  // 7. Consonantes internas
  const consP = getFirstInternalConsonant(cleanPaterno);
  const consM = getFirstInternalConsonant(cleanMaterno);
  const consN = getFirstInternalConsonant(usedName);

  const partial = `${char1}${char2}${char3}${char4}${yy}${month}${day}${s}${ent}${consP}${consM}${consN}`;
  
  // Reemplazar palabras altisonantes según RENAPO
  const badWords = ['BACA','BAKA','BUEI','BUEY','CACA','CACO','CAGA','CAGO','CAKA','CAKO','COGE','COGI','COJA','COJE','COJI','COJO','COLA','CULO','FALO','FETO','GETA','GUEI','GUEY','JETA','JOTO','KACA','KACO','KAGA','KAGO','KAKA','KAKO','KOGE','KOGI','KOJA','KOJE','KOJI','KOJO','KOLA','KULO','LILO','LOCA','LOCO','LOKA','LOKO','MAME','MAMI','MAMO','MEAR','MEAS','MEON','MIAR','MION','MOCO','MOKO','MULA','MULO','NACA','NACO','PEDA','PEDO','PENE','PIPI','PITO','POPO','PUTA','PUTO','QULO','RATA','ROBA','ROBE','ROBO','RUIN','SENO','TETA','VACA','VAGA','VAGO','VAKA','VUEI','VUEY','WUEI','WUEY'];
  let curp16 = partial;
  if (badWords.includes(partial.substring(0, 4))) {
    curp16 = partial.substring(0, 1) + 'X' + partial.substring(2);
  }

  return curp16;
}

const RENAPO_DICTIONARY = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

/**
 * Calcula el 18º carácter (dígito verificador) de la CURP según algoritmo oficial RENAPO.
 */
export function calculateCurpCheckDigit(curp17: string): string {
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const char = curp17.charAt(i).toUpperCase();
    const pos = RENAPO_DICTIONARY.indexOf(char);
    if (pos === -1) return '0';
    sum += pos * (18 - i);
  }
  const digit = (10 - (sum % 10)) % 10;
  return String(digit);
}

/**
 * Genera la CURP oficial completa (18 caracteres) incorporando la diferenciación de siglo
 * y el dígito verificador RENAPO.
 */
export function generateCompleteCurp(
  nombre: string,
  apellidoPaterno: string,
  apellidoMaterno: string,
  fechaNacimiento: string, // YYYY-MM-DD
  sexo: 'M' | 'F' | string,
  entidad: string, // Clave de 2 letras (ej. 'BC' o 'DF') o nombre del estado
  homoclave17?: string,
): string {
  const curp16 = generatePartialCurp(nombre, apellidoPaterno, apellidoMaterno, fechaNacimiento, sexo, entidad);
  const birthYear = parseInt((fechaNacimiento || '').split('-')[0], 10) || 1990;
  let char17 = homoclave17 && homoclave17.length === 1 ? homoclave17.toUpperCase() : '';
  if (!char17) {
    // Si nació en el año 2000 en adelante, la homoclave asigna letra (A-Z); si es antes, número (0-9)
    char17 = birthYear >= 2000 ? 'A' : '0';
  }
  const curp17 = `${curp16}${char17}`;
  const checkDigit = calculateCurpCheckDigit(curp17);
  return `${curp17}${checkDigit}`;
}
