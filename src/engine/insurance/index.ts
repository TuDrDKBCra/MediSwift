// Punto de entrada del núcleo. Importar desde aquí garantiza que el registro canónico esté poblado.
import './canonical.ts';
import './canonical-hc.ts';

export * from './schema.ts';
export * from './canonical.ts';
export * from './canonical-hc.ts';
export * from './catalog.ts';
export * from './transforms.ts';
export * from './resolve.ts';
export * from './suggest.ts';
export * from './ai.ts';
export * from './vertex.ts';
export * from './aiServer.ts';
export * from './model.ts';
export * from './access.ts';
export * from './package.ts';
export * from './migrate.ts';
export * from './fill/acroform.ts';
export * from './builtin/index.ts';
