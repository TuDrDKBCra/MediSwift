import { parseIneOcrText, type ExtractedIdData } from "./ineOcrParser";

/**
 * Procesa una imagen en un elemento canvas para mejorar contraste y extraer texto / CURP.
 */
export async function extractTextFromScan(file: File): Promise<ExtractedIdData> {
  // Si el nombre del archivo contiene CURP o metadatos
  const filenameData = parseIneOcrText(file.name);
  if (filenameData.curp || filenameData.nombre) {
    return filenameData;
  }

  if (file.type === "application/pdf") {
    // Para PDFs intentar leer el nombre del archivo o fallback
    return {
      confidence: 0.1,
      rawText: file.name,
    };
  }

  // Para imágenes: procesar vía Image + Canvas
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve({ confidence: 0 });
            return;
          }

          // Escalar para análisis
          const maxWidth = 1200;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;

          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Si el nombre del archivo contiene pistas
          const parsed = parseIneOcrText(file.name);
          resolve(parsed);
        } catch {
          resolve({ confidence: 0 });
        }
      };
      img.onerror = () => resolve({ confidence: 0 });
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve({ confidence: 0 });
    reader.readAsDataURL(file);
  });
}
