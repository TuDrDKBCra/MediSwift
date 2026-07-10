export interface PharmacySeedItem {
  nombre: string;
  presentacion: string;
  stock: number;
  unidad: string;
  categoria: string;
}

/** Inventario base — sincronizable con colección Firebase `meds` */
export const PHARMACY_SEED: PharmacySeedItem[] = [
  { nombre: 'Paracetamol', presentacion: 'Tableta 500 mg', stock: 240, unidad: 'tabletas', categoria: 'Analgésico' },
  { nombre: 'Ibuprofeno', presentacion: 'Tableta 400 mg', stock: 180, unidad: 'tabletas', categoria: 'AINE' },
  { nombre: 'Ketorolaco', presentacion: 'Ampolleta 30 mg / 1 ml', stock: 45, unidad: 'ampolletas', categoria: 'Analgésico' },
  { nombre: 'Tramadol', presentacion: 'Ampolleta 50 mg / 1 ml', stock: 18, unidad: 'ampolletas', categoria: 'Analgésico opioide' },
  { nombre: 'Metoclopramida', presentacion: 'Ampolleta 10 mg / 2 ml', stock: 32, unidad: 'ampolletas', categoria: 'Antiemético' },
  { nombre: 'Omeprazol', presentacion: 'Cápsula 40 mg', stock: 95, unidad: 'cápsulas', categoria: 'Gastroprotector' },
  { nombre: 'Ranitidina', presentacion: 'Ampolleta 50 mg / 2 ml', stock: 8, unidad: 'ampolletas', categoria: 'Antiácido' },
  { nombre: 'Ceftriaxona', presentacion: 'Frasco ámpula 1 g IM/IV', stock: 22, unidad: 'frascos', categoria: 'Antibiótico' },
  { nombre: 'Metronidazol', presentacion: 'Ampolleta 500 mg / 100 ml', stock: 14, unidad: 'ampolletas', categoria: 'Antibiótico' },
  { nombre: 'Diazepam', presentacion: 'Ampolleta 10 mg / 2 ml', stock: 4, unidad: 'ampolletas', categoria: 'Sedante' },
  { nombre: 'Loratadina', presentacion: 'Tableta 10 mg', stock: 60, unidad: 'tabletas', categoria: 'Antihistamínico' },
  { nombre: 'Salbutamol', presentacion: 'Nebulización 5 mg / 2.5 ml', stock: 3, unidad: 'ampolletas', categoria: 'Broncodilatador' },
  { nombre: 'Hidrocortisona', presentacion: 'Ampolleta 100 mg', stock: 28, unidad: 'ampolletas', categoria: 'Corticoide' },
  { nombre: 'Epinefrina', presentacion: 'Ampolleta 1 mg / 1 ml', stock: 12, unidad: 'ampolletas', categoria: 'Emergencia' },
  { nombre: 'Atropina', presentacion: 'Ampolleta 0.5 mg / 1 ml', stock: 0, unidad: 'ampolletas', categoria: 'Emergencia' },
  { nombre: 'Ondansetrón', presentacion: 'Ampolleta 8 mg / 4 ml', stock: 36, unidad: 'ampolletas', categoria: 'Antiemético' },
  { nombre: 'Enoxaparina', presentacion: 'Jeringa prellenada 40 mg', stock: 15, unidad: 'jeringas', categoria: 'Anticoagulante' },
  { nombre: 'Solución Salina', presentacion: 'Bolsa 1000 ml 0.9%', stock: 75, unidad: 'bolsas', categoria: 'Solución' },
  { nombre: 'Dextrosa', presentacion: 'Bolsa 500 ml 5%', stock: 42, unidad: 'bolsas', categoria: 'Solución' },
  { nombre: 'Lidocaína', presentacion: 'Ampolleta 2% 20 ml', stock: 25, unidad: 'ampolletas', categoria: 'Anestésico local' },
];