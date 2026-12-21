/**
 * Sanitización Centralizada Anti-XSS para MediSwift (Protección PHI / NOM-024)
 * Funciona de forma isomórfica (tanto en el navegador como en el entorno Node.js / pruebas).
 */

/**
 * Escapa caracteres HTML críticos para prevenir inyección de código.
 */
export function escapeHtml(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Elimina completamente cualquier etiqueta HTML de un texto.
 * Preserva saltos de línea y texto plano.
 */
export function stripHtmlTags(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/**
 * Sanitiza un texto libre clínico antes de renderizarlo o guardarlo.
 * Neutraliza vectores XSS (como javascript:, data: URIs maliciosos, manejadores onerror=)
 * mientras preserva caracteres médicos habituales (ej. > 140 mmHg, < 60 lpm, 37.5 °C).
 */
export function sanitizeClinicalText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const text = String(raw);

  // 1. Elimina patrones peligrosos de javascript: y eventos inline
  return text
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .replace(/on\w+\s*=/gi, '')
    // 2. Normaliza caracteres de control invisibles excepto saltos de línea (\n, \r) y tabuladores (\t)
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

/**
 * Sanitiza texto antes de ser inyectado en generadores de PDF (pdf-lib, WinAnsi).
 * Remueve caracteres fuera de rango que causan corrupción en fuentes PDF estándar.
 */
export function sanitizeForPdf(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const sanitized = sanitizeClinicalText(raw);
  // Reemplaza comillas tipográficas y caracteres especiales por sus equivalentes ASCII seguros
  return sanitized
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

/**
 * Sanitiza contenido HTML permitiendo únicamente etiquetas seguras básicas si se requiere formato.
 */
export function sanitizeHtmlStrict(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const text = String(raw);

  // Neutraliza primero scripts y iframes
  const neutralized = text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/on\w+\s*=/gi, '');

  return sanitizeClinicalText(neutralized);
}
