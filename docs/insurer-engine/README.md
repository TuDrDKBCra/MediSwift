# Motor de aseguradoras — Hito A (MediSwift / AcheSwift)

Núcleo agnóstico compartido: `src/engine/insurance/` (sin React ni Firebase). Adaptadores por producto:
MediSwift → `src/insurance/mediswiftContext.ts`; AcheSwift → ver `ADAPTADOR-ACHESWIFT.md` (pendiente).
**Plantillas compartidas** entre MediSwift y AcheSwift (base compartida `insurers/**`, o paquete exportable).
Seguimiento detallado: `/workspace/grok-handoff/AVANCE-HITO-A.md`.

## Probar (sin tocar producción)
```bash
npx tsx scripts/test-insurer-engine.mjs      # 74 pruebas: núcleo, catálogo, llenado, sugerencias, IA (simulada), roles, migración, paquetes
npx tsc -b && npm run build                  # luego: git checkout public/data/cie10-catalog.json si cambió
```
UI: Administración → Aseguradoras → «Motor de mapeo (Quálitas y Chubb)». Cada casilla tiene un interruptor **Activa**
(desmarcar = cancelar ese mapeo; se puede reactivar). Sin las colecciones `insurers/**` el panel funciona en modo **fábrica (solo lectura)**.

## Migración `settings/aseguradoras` → colecciones
```bash
# 1) Simulación (no escribe nada). Exporta antes el documento a un JSON.
npx tsx scripts/migrate-insurers.mjs --input /ruta/aseguradoras-export.json
# 2) Aplicar SOLO en el emulador de Firestore (requiere Java para el emulador)
firebase emulators:start --only firestore,storage          # en otra terminal
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx scripts/migrate-insurers.mjs --apply --input /ruta/aseguradoras-export.json
# 3) Simular el corte: el documento legado queda 90 días SOLO LECTURA
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx scripts/migrate-insurers.mjs --apply --cutover
```
El script rechaza `--apply` sin `FIRESTORE_EMULATOR_HOST`. Es idempotente, guarda respaldo (`settings_backup/…` + `scripts/out/`) y marca
`settings/insurers_migration`. Estados: `legacy → migrating → dual_read → cutover → done`.
**Retención del legado (decisión 2 oct 2026): 90 días de solo lectura tras el corte** (`legacyReadOnlyUntil`); retirarlo después exige autorización.

## Reglas (borradores, NO desplegados)
`firestore.rules.draft` y `storage.rules.draft`. Pendiente: probarlas en el emulador (`@firebase/rules-unit-testing`; en el box no hay Java).
No se editaron `firestore.rules` ni `storage.rules`. Si AcheSwift comparte la base, su propio `firestore.rules` necesita el mismo bloque.

## IA
Gemini en Vertex AI vía Cloud Function — ver `IA-MAPEO.md`. Escrita, sin desplegar, apagada.

## Convivencia con el motor ya existente en `main`
`main` ya trae `insurance_templates` (hoja hospitalaria + `hcFieldCatalog`, subtab «dynamic»). No se tocó su lógica;
solo su lista de aseguradoras ahora sale del catálogo único.
