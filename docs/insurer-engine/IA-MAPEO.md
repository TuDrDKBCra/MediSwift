# IA de sugerencia de mapeo — Gemini en Vertex AI (Cloud Function)

**Decisión (Fabián, 2 oct 2026):** proveedor = **Gemini en Vertex AI**, ejecutado en el **servidor** (Cloud Function), sin claves en el
cliente, enviando **solo la estructura del formato** (sin PII). La usan la **administradora** y la **coordinadora de seguros**.
Se puede subir una plantilla con datos reales: los valores **nunca** viajan a la IA (y, por defecto, se vacían antes de guardarla).

## Estado
| Pieza | Archivo | Estado |
|---|---|---|
| Interfaz, filtro de PII, reglas locales primero, aplicar solo con confirmación | `src/engine/insurance/ai.ts` | hecho + probado |
| Petición/respuesta de Vertex (puro, sin red), validación estructura-pura en servidor | `src/engine/insurance/vertex.ts` | hecho + probado |
| Lógica del servidor (auth, rol, interruptor, tope mensual, auditoría) con dependencias inyectadas | `src/engine/insurance/aiServer.ts` | hecho + probado con simulacros |
| Cloud Function `suggestMappingAI` (conecta Firestore + Vertex reales) | `functions/src/index.ts` | **escrita, SIN DESPLEGAR, nunca ejecutada contra servicios reales** (empaqueta con esbuild) |
| Adaptador del cliente (callable, carga perezosa de `firebase/functions`) | `src/insurance/aiAdapter.ts` | hecho; **apagado** (`AI_MAPPING_ENABLED=false`) |
| Diálogo «¿IA o manual?» (+ aviso/vaciado de valores de la plantilla) | `UploadTemplateDialog.tsx` | hecho |

En este hito **no se desplegó nada ni se llamó a ningún servicio** (las pruebas usan simulacros; `functions/` no se instaló ni se desplegó).

## Flujo
1. El usuario sube una plantilla → diálogo «¿IA o manual?». Si la plantilla trae valores, se avisa y (por defecto) se vacían antes de guardar.
2. Las **reglas locales corren siempre primero** (etiquetas, sinónimos, difuso; umbral 0.85).
3. Modo IA: el cliente construye `AiMappingRequest` (solo casillas **dudosas**: nombre, etiqueta, tipo, longitud + catálogo de claves genéricas) y llama a la callable `suggestMappingAI`.
4. La función: autentica → rol `administradora|coordinadora_seguros` → `settings/insurance_ai.enabled` → tope mensual → **re-valida que sea estructura pura** (`sanitizeStructureOnly`: propiedades permitidas, límites de tamaño, patrones de PII: CURP, RFC, correo, teléfono, fechas) → Vertex → valida contra el catálogo (ids propios, claves activas) → registra `ai_mapping_runs` **sin contenido** (uid, fecha, aseguradora, nº de casillas, modelo, ok).
5. El cliente recibe sugerencias `pending/preselected`; **nada se aplica sin confirmación**. Si la IA falla, se siguen usando las reglas locales.

## Configuración (sin claves)
- **Autenticación a Vertex:** cuenta de servicio de la función (ADC) con rol `roles/aiplatform.user`. No hay API keys en el repo ni en el cliente.
- **Firestore `settings/insurance_ai`** (escribe solo la coordinadora): `{ enabled: false, monthlyLimit: 200, model: "gemini-2.5-flash", location: "us-central1" }`.
- **Variables:** `INSURER_AI_REGION` (función), `VITE_INSURER_AI_ENABLED=true` y `VITE_INSURER_AI_REGION` (cliente) — apagado por defecto.
- **Modelo/región:** el valor por defecto `gemini-2.5-flash` en `us-central1` sigue la documentación de Vertex consultada hoy; la documentación ya menciona modelos más nuevos (p. ej. `gemini-3.5-flash`). **Confirmar disponibilidad del modelo, región y términos de datos (no retención/no entrenamiento, residencia) en la consola del proyecto antes de activar.**
- Salida con `responseMimeType: application/json` + `responseSchema` (arreglo `{fieldId, key, confidence, reason}`), `temperature: 0`.

## Cómo probar (sin red)
`npx tsx scripts/test-insurer-engine.mjs` — secciones «IA: Gemini en Vertex AI» y «Plantilla subida CON datos reales».

## Para activar más adelante (requiere aprobación)
1. `cd functions && npm i && npm run build` y revisar `lib/index.js`.
2. Habilitar la API de Vertex AI en el proyecto; dar `roles/aiplatform.user` a la cuenta de la función.
3. Desplegar **solo** `functions:suggestMappingAI` y las reglas de `ai_mapping_runs`/`settings/insurance_ai` (`firestore.rules.draft`).
4. Crear `settings/insurance_ai` con `enabled:true` (coordinadora) y definir `VITE_INSURER_AI_ENABLED=true`.
5. Primera prueba con un formato real vacío en el emulador de Functions + Vertex de un proyecto de pruebas.

## Pendiente de decisión
Tope mensual de llamadas (propuesta: 200), presupuesto/facturación de Vertex, modelo definitivo y región, y revisión legal de la política de datos del proveedor.
