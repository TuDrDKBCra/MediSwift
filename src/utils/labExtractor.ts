import type { LabResultItem } from '../types/auxiliary';

/**
 * Normaliza y analiza un valor numérico frente a un rango de referencia clínico.
 * Retorna true si el valor está fuera de los límites de normalidad.
 */
export function checkIsOutOfRange(resultado: string, referencia: string): boolean {
  if (!resultado || !referencia) return false;
  const numVal = parseFloat(resultado.replace(/[^\d.-]/g, ''));
  if (isNaN(numVal)) {
    // Comparación cualitativa (ej: Negativo vs Positivo)
    if (/negativ/i.test(referencia) && /positiv|reactiv/i.test(resultado)) return true;
    return false;
  }

  // Patrón "min - max" o "min a max" (ej: "70.0 - 99.0" o "12.0 - 16.5")
  const rangeMatch = referencia.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:-|–|—|a)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    if (!isNaN(min) && !isNaN(max)) {
      return numVal < min || numVal > max;
    }
  }

  // Patrón "< max" o "Menor a max" o "Hasta max"
  const maxMatch = referencia.match(/(?:<|menor\s+a|hasta)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (maxMatch) {
    const max = parseFloat(maxMatch[1]);
    if (!isNaN(max)) {
      return numVal > max;
    }
  }

  // Patrón "> min" o "Mayor a min"
  const minMatch = referencia.match(/(?:>|mayor\s+a)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (minMatch) {
    const min = parseFloat(minMatch[1]);
    if (!isNaN(min)) {
      return numVal < min;
    }
  }

  return false;
}

/**
 * Parser inteligente de texto copiado de analizadores, PDFs o reportes de laboratorio en México.
 * Soporta formatos tabulares, separados por tabuladores, columnas, dos puntos, paréntesis y corchetes.
 */
export function parseCopiedLabText(text: string): LabResultItem[] {
  if (!text || !text.trim()) return [];

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items: LabResultItem[] = [];

  for (const line of lines) {
    // Si la línea es muy corta o un encabezado administrativo obvio sin cifras clínicas, omitir
    if (
      line.length < 3 ||
      (/^(laboratorio|paciente|medico|folio|fecha|impreso|pagina|orden|sucursal|registro|recibo|atendio|responsable|cedula)/i.test(
        line
      ) &&
        !/\d+(\.\d+)?\s*(mg\/dL|g\/dL|%|fl|pg|u\/l|10\^|mmol|segundos|mEq)/i.test(line))
    ) {
      continue;
    }

    let parametro = '';
    let resultado = '';
    let unidades = '';
    let referencia = '';

    // Caso 1: Separado por tabuladores o 2+ espacios continuos o pleca "|" (formato de tabla copiada)
    const cols = line.split(/\t+|\s{3,}|\s*\|\s*/);
    if (cols.length >= 2) {
      const p = cols[0].replace(/[:\-–—.]/g, ' ').trim();
      const r = cols[1].trim();

      // Verificar si cols[1] parece un resultado (número o valor cualitativo)
      if (
        /^[<>]?\s*\d+(\.\d+)?|^negativo|^positivo|^transparente|^amarillo|^escasas?/i.test(r)
      ) {
        parametro = p;
        resultado = r;
        if (cols.length >= 4) {
          unidades = cols[2].trim();
          referencia = cols[3].trim();
        } else if (cols.length === 3) {
          // Determinar si cols[2] son unidades o referencia
          if (/(?:-|–|<|>|normal|negativo)/i.test(cols[2])) {
            referencia = cols[2].trim();
          } else {
            unidades = cols[2].trim();
          }
        }

        if (parametro && resultado) {
          items.push({
            id: crypto.randomUUID(),
            parametro,
            resultado,
            unidades,
            referencia,
            esFueraDeRango: checkIsOutOfRange(resultado, referencia),
            esAutomatico: true,
            bloqueado: true,
          });
          continue;
        }
      }
    }

    // Caso 2: Referencia entre paréntesis o corchetes: "Glucosa : 108 mg/dL (70 - 100)"
    const refMatch = line.match(/[([[]\s*([^()[\]]+)\s*[)\]]/);
    let lineSinRef = line;
    if (refMatch) {
      referencia = refMatch[1].trim();
      lineSinRef = line.replace(refMatch[0], ' ');
    }

    // Caso 3: Búsqueda del valor numérico o cualitativo en la línea
    const valMatch = lineSinRef.match(
      /(?:[:\s]|^)([<>]?\s*\d+(?:\.\d+)?(?:\s*[*HL])?|negativo|positivo|transparente|amarillo|escasas?|no reactivo|reactivo)(?:\s+([a-zA-Z%µ^\d/]+))?(.*)$/i
    );

    if (valMatch && valMatch.index !== undefined && valMatch.index > 0) {
      parametro = lineSinRef.substring(0, valMatch.index).replace(/[:\-–—.]/g, ' ').trim();
      resultado = valMatch[1].replace(/[*HL]/g, '').trim();
      unidades = valMatch[2] || '';
      const resto = (valMatch[3] || '').trim();
      if (!referencia && resto) {
        referencia = resto;
      }
    } else if (line.includes(':')) {
      // Caso 4: Formato clave : valor simple
      const parts = line.split(':');
      if (parts.length === 2) {
        parametro = parts[0].trim();
        resultado = parts[1].trim();
      }
    }

    if (parametro && resultado) {
      items.push({
        id: crypto.randomUUID(),
        parametro,
        resultado,
        unidades,
        referencia,
        esFueraDeRango: checkIsOutOfRange(resultado, referencia),
        esAutomatico: true,
        bloqueado: true,
      });
    }
  }

  return items;
}

/**
 * Extrae texto de un archivo PDF usando `window.pdfjsLib` (soporta FlateDecode/comprimidos)
 * reconstruyendo filas tabulares por coordenada Y, con fallback a pdf-lib si no está disponible.
 */
export async function extractTextFromPdfFile(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();

  // 1. Extractor primario: PDF.js bajo demanda (descomprime FlateDecode y respeta texto real)
  try {
    const { loadPdfJs } = await import('./pdfViewerHelper');
    const pdfjsLib =
      (window as unknown as { pdfjsLib?: { getDocument?: (src: { data: Uint8Array }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items?: Array<{ str?: unknown; transform?: unknown }> }> }> }> } } }).pdfjsLib ||
      (await loadPdfJs().catch(() => null));
    if (pdfjsLib && typeof pdfjsLib.getDocument === 'function') {
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer.slice(0)) });
      const pdf = await loadingTask.promise;
      const pageTexts: string[] = [];

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const items = Array.isArray(content?.items) ? content.items : [];

        // Agrupar fragmentos por línea (coordenada Y aproximada) y ordenar por X
        const rows: { y: number; cells: { x: number; str: string }[] }[] = [];
        for (const item of items) {
          const str = typeof item?.str === 'string' ? item.str.trim() : '';
          if (!str) continue;
          const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
          const x = Number(transform[4]) || 0;
          const y = Number(transform[5]) || 0;

          let row = rows.find((r) => Math.abs(r.y - y) <= 3.5);
          if (!row) {
            row = { y, cells: [] };
            rows.push(row);
          }
          row.cells.push({ x, str });
        }

        rows.sort((a, b) => b.y - a.y);
        for (const row of rows) {
          row.cells.sort((a, b) => a.x - b.x);
          const line = row.cells.map((c) => c.str).join('\t').trim();
          if (line) pageTexts.push(line);
        }
      }

      const joined = pageTexts.join('\n').trim();
      if (joined) return joined;
    }
  } catch (err) {
    console.warn('[labExtractor] pdfjsLib fallback a pdf-lib:', err);
  }

  // 2. Fallback: descomposición directa con pdf-lib (carga dinámica bajo demanda)
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const textSegments: string[] = [];

  const context = pdfDoc.context;
  const indirectObjects = context.enumerateIndirectObjects();

  for (const [, obj] of indirectObjects) {
    if (obj && typeof (obj as any).getContents === 'function') {
      try {
        const bytes = (obj as any).getContents();
        if (bytes && bytes.length > 0) {
          const rawText = new TextDecoder('latin1').decode(bytes);
          const tjRegex = /\(([^)]+)\)\s*Tj/g;
          let match: RegExpExecArray | null;
          while ((match = tjRegex.exec(rawText)) !== null) {
            if (match[1].trim()) textSegments.push(match[1]);
          }

          const tjArrRegex = /\[([^\]]+)\]\s*TJ/g;
          while ((match = tjArrRegex.exec(rawText)) !== null) {
            const inner = match[1].replace(/\(([^)]*)\)/g, '$1 ');
            if (inner.trim()) textSegments.push(inner);
          }
        }
      } catch {
        // Objeto no decodificable
      }
    }
  }

  if (textSegments.length === 0) {
    const rawBytes = new Uint8Array(arrayBuffer);
    const latinText = new TextDecoder('latin1').decode(rawBytes);
    const literalMatches = latinText.match(/\(([^)]{3,})\)\s*Tj/g);
    if (literalMatches) {
      literalMatches.forEach((m) => {
        textSegments.push(m.replace(/^\(|\)\s*Tj$/g, ''));
      });
    }
  }

  return textSegments.join('\n');
}

/**
 * Procesa cualquier archivo de laboratorio (PDF, Imagen, Texto) y extrae sus resultados.
 */
export async function extractLabDataFromFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<{ text: string; items: LabResultItem[]; count: number }> {
  let extractedText = '';

  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();

  onProgress?.('Analizando formato del archivo...');

  if (fileType.includes('text') || fileName.endsWith('.txt') || fileName.endsWith('.csv') || fileName.endsWith('.tsv')) {
    onProgress?.('Leyendo contenido de texto...');
    extractedText = await file.text();
  } else if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    onProgress?.('Extrayendo texto del documento PDF...');
    try {
      extractedText = await extractTextFromPdfFile(file);
    } catch (err) {
      console.warn('Fallo extracción nativa de PDF, leyendo texto plano:', err);
      extractedText = await file.text().catch(() => '');
    }
  } else if (fileType.startsWith('image/')) {
    onProgress?.('Iniciando reconocimiento óptico de caracteres (OCR)...');
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('spa');
      onProgress?.('Reconociendo parámetros en la imagen...');
      const ret = await worker.recognize(file);
      extractedText = ret.data.text;
      await worker.terminate();
    } catch (err) {
      console.error('Error al ejecutar OCR con Tesseract:', err);
      throw new Error('No se pudo procesar la imagen mediante OCR. Intente pegar el texto manualmente.', { cause: err });
    }
  }

  onProgress?.('Estructurando parámetros y valores clínicos...');
  const items = parseCopiedLabText(extractedText);

  return {
    text: extractedText,
    items,
    count: items.length,
  };
}
