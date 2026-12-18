/**
 * Script obsoleto retirado en Fase 3:
 * Escribía desde /hc_pacientes_global hacia /patients raíz.
 * Usa `scripts/migrate-legacy-collections.mjs` (Admin SDK con respaldo SHA-256, dry-run y verify).
 */
console.error(
  [
    'Script retirado: reconcile-all-patients.mjs escribía en la colección raíz obsoleta /patients.',
    'Usa el motor idempotente de Fase 3:',
    '  node scripts/migrate-legacy-collections.mjs --project=mediswift-hospital --mode=dry-run',
    '  node scripts/migrate-legacy-collections.mjs --project=mediswift-hospital --mode=verify',
  ].join('\n'),
);
process.exit(1);
