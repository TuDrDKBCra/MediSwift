import type { ServicePrice } from '../types/settings';
import { ESTUDIOS_IMAGEN, ESTUDIOS_LAB } from './catalogs';

const slug = (nombre: string, categoria: string) =>
  `${categoria}-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;

export const DEFAULT_SERVICE_PRICES: ServicePrice[] = [
  { id: slug('Consulta de urgencias', 'consulta'), nombre: 'Consulta de urgencias', categoria: 'consulta', precio: 850, activo: true },
  { id: slug('Triage y valoración inicial', 'consulta'), nombre: 'Triage y valoración inicial', categoria: 'consulta', precio: 350, activo: true },
  { id: slug('Curación y material', 'procedimiento'), nombre: 'Curación y material', categoria: 'procedimiento', precio: 450, activo: true },
  { id: slug('Inmovilización / férula', 'procedimiento'), nombre: 'Inmovilización / férula', categoria: 'procedimiento', precio: 1200, activo: true },
  { id: slug('Sutura simple', 'procedimiento'), nombre: 'Sutura simple', categoria: 'procedimiento', precio: 1800, activo: true },
  { id: slug('Observación (por hora)', 'hospitalizacion'), nombre: 'Observación (por hora)', categoria: 'hospitalizacion', precio: 650, activo: true },
  ...ESTUDIOS_LAB.map((nombre) => ({
    id: slug(nombre, 'laboratorio'),
    nombre,
    categoria: 'laboratorio' as const,
    precio: 0,
    activo: true,
  })),
  ...ESTUDIOS_IMAGEN.map((nombre) => ({
    id: slug(nombre, 'imagen'),
    nombre,
    categoria: 'imagen' as const,
    precio: 0,
    activo: true,
  })),
];