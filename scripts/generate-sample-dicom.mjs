import fs from 'fs';
import path from 'path';

// Generador de archivo DICOM de prueba (Part 10 compliant)
function createSampleDicomBuffer() {
  const width = 512;
  const height = 512;
  const numPixels = width * height;
  const pixelBytes = new Uint16Array(numPixels);

  // Generar imagen simulada de radiografía de tórax (512x512, 16-bit)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const dx = (x - width / 2) / (width / 2);
      const dy = (y - height / 2) / (height / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Fondo oscuro
      let val = 120 + Math.random() * 20;

      // Caja torácica ovalada
      if (dist < 0.92) {
        val = 650 + Math.sin(y * 0.15) * 80; // Costillas
        // Campos pulmonares (más radiolúcidos / oscuros)
        const leftLung = Math.pow((dx + 0.35) / 0.32, 2) + Math.pow((dy - 0.05) / 0.65, 2);
        const rightLung = Math.pow((dx - 0.35) / 0.32, 2) + Math.pow((dy - 0.05) / 0.65, 2);
        if (leftLung < 1.0) {
          val = 220 + leftLung * 180 + (Math.sin(y * 0.18) * 60);
        }
        if (rightLung < 1.0) {
          val = 220 + rightLung * 180 + (Math.sin(y * 0.18) * 60);
        }
        // Silueta cardíaca / mediastino (radiopaco / claro)
        const heart = Math.pow((dx + 0.08) / 0.22, 2) + Math.pow((dy - 0.18) / 0.32, 2);
        if (heart < 1.0) {
          val = 880 + (1.0 - heart) * 350;
        }
        // Columna vertebral central
        if (Math.abs(dx) < 0.06) {
          val = 780 + Math.sin(y * 0.25) * 120;
        }
      }

      pixelBytes[idx] = Math.min(4095, Math.max(0, Math.round(val)));
    }
  }

  // Empaquetador de elementos DICOM Explicit VR Little Endian
  const chunks = [];

  // 128 bytes preamble + 4 bytes "DICM"
  const preamble = Buffer.alloc(132);
  preamble.write('DICM', 128, 4, 'ascii');
  chunks.push(preamble);

  function writeString(group, element, vr, str) {
    const s = str.length % 2 !== 0 ? str + ' ' : str; // Padding par
    const h = Buffer.alloc(8);
    h.writeUInt16LE(group, 0);
    h.writeUInt16LE(element, 2);
    h.write(vr, 4, 2, 'ascii');
    h.writeUInt16LE(s.length, 6);
    chunks.push(h);
    chunks.push(Buffer.from(s, 'ascii'));
  }

  function writeUint16(group, element, vr, val) {
    const h = Buffer.alloc(8);
    h.writeUInt16LE(group, 0);
    h.writeUInt16LE(element, 2);
    h.write(vr, 4, 2, 'ascii');
    h.writeUInt16LE(2, 6);
    chunks.push(h);
    const b = Buffer.alloc(2);
    b.writeUInt16LE(val, 0);
    chunks.push(b);
  }

  // Meta Information Group (0002)
  writeString(0x0002, 0x0010, 'UI', '1.2.840.10008.1.2.1'); // Transfer Syntax: Explicit VR Little Endian
  writeString(0x0002, 0x0002, 'UI', '1.2.840.10008.5.1.4.1.1.1'); // Media Storage SOP Class: Computed Radiography Image Storage
  writeString(0x0002, 0x0003, 'UI', '1.2.826.0.1.3680043.2.1125.1.' + Date.now());

  // Patient Info (0010)
  writeString(0x0010, 0x0010, 'PN', 'PACIENTE^EJEMPLO');
  writeString(0x0010, 0x0020, 'LO', 'MDC-DEMO-001');
  writeString(0x0010, 0x0030, 'DA', '19850101');
  writeString(0x0010, 0x0040, 'CS', 'M');

  // Study Info (0008)
  writeString(0x0008, 0x0020, 'DA', '20261007');
  writeString(0x0008, 0x0060, 'CS', 'CR'); // Modalidad
  writeString(0x0008, 0x0070, 'LO', 'FUJIFILM Corp.');
  writeString(0x0008, 0x0080, 'LO', 'MEDICA DE LA CIUDAD');
  writeString(0x0008, 0x1030, 'LO', 'TELE DE TORAX PA');

  // Image Attributes (0028)
  writeUint16(0x0028, 0x0002, 'US', 1); // Samples Per Pixel
  writeString(0x0028, 0x0004, 'CS', 'MONOCHROME2'); // Photometric Interpretation
  writeUint16(0x0028, 0x0010, 'US', height); // Rows
  writeUint16(0x0028, 0x0011, 'US', width); // Columns
  writeUint16(0x0028, 0x0100, 'US', 16); // Bits Allocated
  writeUint16(0x0028, 0x0101, 'US', 12); // Bits Stored
  writeUint16(0x0028, 0x0102, 'US', 11); // High Bit
  writeUint16(0x0028, 0x0103, 'US', 0); // Pixel Representation (Unsigned)

  // Window Center / Width
  writeString(0x0028, 0x1050, 'DS', '550');
  writeString(0x0028, 0x1051, 'DS', '1000');
  writeString(0x0028, 0x1052, 'DS', '0'); // Rescale Intercept
  writeString(0x0028, 0x1053, 'DS', '1'); // Rescale Slope

  // Pixel Data (7FE0, 0010)
  const pxHeader = Buffer.alloc(12);
  pxHeader.writeUInt16LE(0x7fe0, 0);
  pxHeader.writeUInt16LE(0x0010, 2);
  pxHeader.write('OW', 4, 2, 'ascii');
  pxHeader.writeUInt16LE(0, 6); // Reserved
  pxHeader.writeUInt32LE(numPixels * 2, 8); // Longitud
  chunks.push(pxHeader);
  chunks.push(Buffer.from(pixelBytes.buffer));

  return Buffer.concat(chunks);
}

const dir = path.join(process.cwd(), 'public', 'samples');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const filePath = path.join(dir, 'radiografia_ejemplo.dcm');
fs.writeFileSync(filePath, createSampleDicomBuffer());
console.log('Archivo DICOM de ejemplo generado con éxito en:', filePath);
