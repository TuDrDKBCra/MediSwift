export const ASEGURADORAS_CON_FORMATOS = [
  { id: 'qualitas', nombre: 'Quálitas', formatos: ['Informe médico', 'Solicitud autorización', 'Historial clínico'] },
  { id: 'qualitas-salud', nombre: 'Quálitas Salud', formatos: ['Informe de accidentes', 'Formato de alta'] },
  { id: 'chubb', nombre: 'CHUBB', formatos: ['Reporte de siniestro', 'Informe médico CHUBB'] },
  { id: 'aig', nombre: 'AIG', formatos: ['Claim form', 'Medical report'] },
  { id: 'mapfre', nombre: 'MAPFRE', formatos: ['Informe médico', 'Autorización'] },
  { id: 'gnp', nombre: 'GNP', formatos: ['Formato GNP urgencias'] },
  { id: 'axa', nombre: 'AXA', formatos: ['Informe AXA'] },
  { id: 'hdi', nombre: 'HDI', formatos: ['Reporte HDI'] },
] as const;

/** Ruta donde colocar plantillas oficiales: public/templates/aseguradoras/{id}/archivo.pdf|.docx */
export const TEMPLATES_FOLDER = 'templates/aseguradoras';