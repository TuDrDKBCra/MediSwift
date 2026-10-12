/**
 * Normaliza y limpia una URL o path de imagen pegado por el usuario.
 * Elimina comillas envolventes, markdown, tags o espacios accidentales.
 */
export function cleanImageSource(raw: string): string {
  if (!raw) return '';
  let str = raw.trim();

  // Quitar comillas envolventes dobles o simples: "https://..." -> https://...
  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }

  // Quitar formato Markdown: ![alt](url) -> url
  const mdMatch = str.match(/!\[.*?\]\((.*?)\)/);
  if (mdMatch && mdMatch[1]) {
    str = mdMatch[1].trim();
  }

  // Quitar etiquetas <img>: <img src="url" ...> -> url
  const imgMatch = str.match(/src=["'](.*?)["']/);
  if (imgMatch && imgMatch[1]) {
    str = imgMatch[1].trim();
  }

  // Quitar delimitadores de ángulo: <https://...> -> https://...
  if (str.startsWith('<') && str.endsWith('>')) {
    str = str.slice(1, -1).trim();
  }

  return str;
}

/**
 * Procesa un evento de portapapeles (onPaste) para extraer automáticamente
 * ya sea una imagen binaria o una URL / path de texto limpio.
 */
export function extractFromClipboardEvent(
  e: React.ClipboardEvent
): Promise<{ type: 'image' | 'url'; value: string } | null> {
  return new Promise((resolve) => {
    // 1. Revisar si hay un archivo o imagen binaria en el portapapeles (captura de pantalla, copiar imagen)
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              const res = event.target?.result as string;
              if (res) {
                resolve({ type: 'image', value: res });
              } else {
                resolve(null);
              }
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
            return;
          }
        }
      }
    }

    // 2. Extraer texto plano (URL o path)
    const text = e.clipboardData?.getData('text') || '';
    const cleaned = cleanImageSource(text);
    if (cleaned) {
      resolve({ type: 'url', value: cleaned });
    } else {
      resolve(null);
    }
  });
}

/**
 * Lee directamente desde la API del Portapapeles (navigator.clipboard)
 * soportando tanto imágenes binarias como texto/URL.
 */
export async function pasteImageOrUrlFromClipboard(): Promise<{
  type: 'image' | 'url';
  value: string;
} | null> {
  // 1. Intentar leer items binarios del portapapeles
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.read) {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
              const res = e.target?.result as string;
              if (res) resolve({ type: 'image', value: res });
              else resolve(null);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        }
      }
    } catch {
      // Puede requerir permisos o no estar soportado; continuar con readText
    }
  }

  // 2. Fallback a texto (URL o path)
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = cleanImageSource(text);
      if (cleaned) {
        return { type: 'url', value: cleaned };
      }
    } catch {
      return null;
    }
  }

  return null;
}
