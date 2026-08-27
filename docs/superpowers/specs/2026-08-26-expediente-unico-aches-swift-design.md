# Expediente único MediSwift ↔ AcheSwift

Fecha: 2026-08-26  
Proyecto: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad`  
Sitio: https://mediswift-hospital.web.app

## Objetivo

MediSwift es el único lugar de trabajo del hospital. La historia clínica de AcheSwift no es otra app ni un clon hecho a mano: es el **mismo formato**, abierto **dentro del expediente** del paciente, con **un solo documento en la nube** y **todas las historias ya capturadas** (~100) importadas sin pérdida.

## Decisiones cerradas

- Entrada diaria: solo MediSwift. No se usa `ache-swift.web.app` en el flujo normal.
- Editor: formato AcheSwift embebido en el expediente (no ventana emergente).
- Apariencia: hoja blanca tipo impresión, editable, sin saturación de botones.
- Tipos de nota, médico e imprimir visibles; el resto de herramientas en menú «Más».
- Disposición cómoda en horizontal y vertical.
- Al abrir la historia clínica, la página se **reacomoda**: no se compacta ni se satura. El editor ocupa el espacio de trabajo; los demás módulos (urgencias, signos, receta, etc.) conservan el aire y las herramientas que sí necesitan.
- Guardado: MediSwift (autoguardado). Publicar a otra nube / PIN / directorio de AcheSwift no van en el editor.
- Identidad al importar: mismo `id`/`folio`, o mismo nombre + fecha de nacimiento → un solo paciente.
- Fuente de verdad: Firestore `patients/{id}`.

## Arquitectura

```
MediSwift (HIS)
  Inicio · Urgencias · Pacientes · Farmacia · Seguros
       │
       └── Expediente del paciente
             ├── Ficha, cola, cama, solicitudes, receta, seguros
             └── Historia clínica  →  editor AcheSwift embebido
                                         (hoja #print-area)
                    │
                    ▼
         Firestore patients/{id}
           HIS fields + acheSwift.data (formulario completo)
```

Los archivos de AcheSwift siguen en `public/ache-swift/` **solo como el motor del editor**. El iframe se carga con `?embed=1&folio={id}`.

No se reescribe el formulario en React. `HistoriaClinicaSuite` deja de ser un segundo formulario clínico; queda como marco del expediente (barra, tipos de nota, imprimir) y el iframe de la hoja.

## Modelo de datos

Documento canónico: `patients/{id}`.

Campos HIS actuales se conservan (`nombre`, `fechaIngreso`, `signosVitales`, `aseguradora`, `receta`, `finanzas`, `cama`, `solicitudes`, `eventosClinicos`, `historiaClinicaNom004`, etc.).

Se añade un bloque que **no pierde campos** del formato original:

```ts
acheSwift: {
  data: AcheSwiftFormData; // payload completo del formulario
  rev: number;
  savedAt: string;         // ISO
  source: 'ache-swift' | 'medi-swift' | 'import';
}
```

Reglas de fusión (en ambos sentidos):

1. Un campo vacío **nunca** pisa un campo con dato.
2. `acheSwift.data` se guarda entero en cada guardado de la hoja.
3. Desde ese payload se proyectan a HIS: ficha, CURP, alergias, signos, somatometría, diagnóstico, CIE-10, receta, póliza/siniestro, pediátrico/RN, médico/cédula.
4. Desde HIS hacia la hoja se proyectan: nombre, edad, sexo, fecha de nacimiento, aseguradora, póliza, siniestro, signos, receta, cama/área, médico de sesión.
5. Notas de evolución e interconsulta no sustituyen la HC inicial: se agregan a `eventosClinicos`.
6. Finanzas, camas y solicitudes de MediSwift no se borran al recibir un guardado de AcheSwift.

`hc_pacientes_global` deja de ser fuente de verdad. Tras la importación inicial se puede seguir escribiendo como espejo opcional para no romper el motor embebido; la lectura operativa es solo `patients`.

## Importación de las ~100 historias

Una sola pasada, automática al abrir **Pacientes** (y el botón «Traer historias de AcheSwift» queda como reintento manual).

Origen, en este orden:

1. Firestore `hc_pacientes_global` (todas las historias de la nube).
2. `localStorage` `hc_historial` / `hc_historial_v1` (si hay algo local, se suma; no se usa como fuente principal).

Emparejamiento:

- Mismo `id` o `folio` → actualizar ese paciente.
- Si no hay id coincidente: mismo nombre (trim, minúsculas) **y** misma fecha de nacimiento (YYYY-MM-DD) → fusionar.
- Si el nombre coincide pero no hay fecha de nacimiento, o las fechas no coinciden → **nuevo** expediente (no mezclar personas).
- Papelera de AcheSwift (`papelera: true`) no se importa.

Cada importado:

- Conserva `acheSwift.data` completo.
- Rellena HIS con el adaptador existente (`acheSwiftToMediSwiftPatient`), sin vaciar finanzas/cama/solicitudes si el paciente ya existía en MediSwift.
- No borra ningún documento de `hc_pacientes_global` en esta oleada.

Informe al usuario: `N importados, M actualizados, K omitidos (papelera o sin id)`. Cero historias válidas no es un error silencioso: se muestra el recuento.

## Editor embebido (hoja blanca)

### Marco en MediSwift

En el expediente, la pestaña **Historia clínica** muestra:

1. **Barra fina** (no duplica el menú del hospital):
   - Tipo de nota (HC, pediátrica, RN, evolución, interconsulta). Crear **solo tras confirmar**.
   - Médico firmante (lista de configuración; por defecto el de sesión).
   - Imprimir / vista previa PDF (flujo ya existente de previsualizar en pestaña).
   - Menú **Más**: rellenar NEG, deshacer/rehacer, CIE-10 si no cabe en la hoja. Nada más a primera vista.
2. **Hoja**: iframe a `/ache-swift/index.html?embed=1&folio={id}` sobre fondo gris clínico. La hoja es blanca, centrada, con sombra de documento.

### Modo `embed=1` en AcheSwift

Ocultar: directorio de pacientes, recepción, configuración, PIN, papelera, FAB, pestañas propias, «publicar», barras laterales y chrome de app.

Mostrar: `#print-area` (el formato) a ancho de hoja.

El guardado nativo de AcheSwift (`guardarYSincronizarNube`) en embed:

- Sigue recolectando el formulario (misma disposición de campos).
- Notifica al padre (`postMessage` / `BroadcastChannel` ya existentes) con el payload completo.
- MediSwift persiste en `patients/{id}`.
- No se exige un segundo botón «Publicar».

Autoguardado: al salir de un campo o cada ~8 s si hay cambios. Indicador discreto «Guardado» en la barra fina.

### Horizontal y vertical

- **Horizontal:** barra en una sola fila arriba; hoja centrada (ancho máximo ~210 mm, tipo oficio/carta); márgenes laterales.
- **Vertical:** barra compacta (iconos + «Más»); hoja al 100% del ancho útil, con scroll vertical de la hoja, no de toda la app si se puede evitar.
- El iframe y la hoja deben ser usables con teclado en tablet (ya hay PWA).

### Espacio de trabajo al abrir HC (no compactar el resto de la app)

Cuando `activeTab === 'nota'`:

- Se oculta el hub de visita (listas de acciones duplicadas) y la cola lateral de urgencias cede el ancho a la hoja.
- El menú de módulos del expediente pasa a una **tira horizontal compacta** (no el rail de 14 rem).
- El banner del paciente se reduce a nombre, folio, estado y alergias.
- El panel principal queda sin padding extra: la hoja blanca es el contenido.
- En **signos, solicitudes, receta, cobranza e informe** se mantiene el layout actual (hub, padding, rail): cada módulo usa el espacio que sus herramientas necesitan.

No se reduce el header del hospital ni el menú de 5 módulos; solo se aligera el *expediente* mientras se escribe la HC.

## Qué se queda y qué se quita del editor

**Se queda**

- Todos los campos y el orden de AcheSwift (HC, pediátrica, RN, evolución, interconsulta).
- Edición en la hoja, saltos de renglón, listas (aseguradoras, CIE-10, médico).
- Confirmación antes de crear un tipo de nota.
- Imprimir y vista previa PDF desde MediSwift.
- Autoguardado al expediente único.

**Se quita de la vista embebida**

- Directorio / historial de AcheSwift (eso es el módulo Pacientes).
- Recepción y cola de impresión de AcheSwift.
- Configuración, PIN, publicar a nube propia.
- Botonera densa, FABs y paneles laterales duplicados.

**AcheSwift standalone** no se promociona. Los archivos permanecen para el iframe.

## Flujo de sincronización en el día a día

1. Recepción registra al paciente en Urgencias → `patients/{id}`.
2. Al abrir Historia clínica, el iframe carga ese folio; la hoja nace con ficha, signos y aseguradora ya capturados.
3. El médico escribe en la hoja → autoguardado → `acheSwift.data` + proyección HIS.
4. Farmacia ve la receta; Seguros ve póliza/siniestro/diagnóstico; la cola ve alergias y estado.
5. Si enfermería actualiza signos en MediSwift con la hoja abierta, se envía `MEDISWIFT_PATIENT_UPDATED` al iframe y se rellenan solo campos vacíos o los de signos/ficha acordados (signos sí se actualizan; texto clínico largo de la hoja no se pisa).

Conflictos: gana el `rev` más nuevo; si empate, gana el que tenga más campos clínicos no vacíos. Nunca se borra un bloque de texto clínico por un guardado HIS de ficha.

## Errores y límites

- Importación: un documento fallido no detiene el lote; se cuenta en omitidos y se registra en consola.
- Iframe bloqueado o 404: mensaje en el expediente «No se pudo cargar la historia clínica» + reintentar. No se abre ventana emergente como plan B (decisión: solo MediSwift).
- Sin red: banner actual de MediSwift; el autoguardado muestra error, no finge éxito.
- Historias sin nombre ni id: omitidas (no inventar pacientes).
- Tamaño: el payload de AcheSwift cabe en un documento Firestore (<1 MB). Si un caso trae adjuntos grandes, los scans siguen en Storage (`identificacionScan` / `paseMedicoScan`); no se meten binarios en `acheSwift.data`.

## Verificación

1. Importar: el recuento de `hc_pacientes_global` coincide con pacientes MediSwift creados o fusionados; abrir 5 historias al azar y ver el mismo texto que en AcheSwift (motivo, padecimiento, plan).
2. Paciente nuevo en Urgencias → abrir HC → ficha ya llena.
3. Editar padecimiento en la hoja → recargar MediSwift → el texto sigue; diagnóstico visible en Pacientes.
4. Cambiar TA en signos de MediSwift → la hoja muestra la nueva TA.
5. Crear nota de evolución (confirmar) → HC inicial intacta + evento en la lista del expediente.
6. Horizontal y vertical: barra usable, hoja no tapa el menú de 5 módulos, se puede escribir.
7. Imprimir abre vista previa en pestaña, no descarga forzada.
8. Typecheck (`tsc`) y carga de `/ache-swift/index.html?embed=1` sin chrome de AcheSwift.

## Fuera de alcance (esta oleada)

- Bitácora completa NOM-024 (quién vio/editó cada campo) — oleada siguiente.
- Firma electrónica avanzada.
- Reescritura del formulario en React.
- Borrar `hc_pacientes_global`.
- Proto-GINVE / inventario como parte de este cambio.

## Archivos principales

| Área | Archivo |
|------|---------|
| Persistencia y lote | `src/services/acheSwiftSyncService.ts` |
| Mapeo de campos | `src/utils/acheSwiftAdapter.ts` |
| Tipo Patient | `src/types.ts` |
| Marco del expediente | `src/components/clinical/HistoriaClinicaSuite.tsx` |
| Dejar de abrir pop-out | `src/components/clinical/AcheSwiftLauncher.tsx` |
| Lista Pacientes / import | `src/views/PatientsView.tsx`, `src/App.tsx` |
| Modo hoja embebida | `public/ache-swift/index.html` y scripts (`consulta-flow.js`, `his-system.js`) |
| Canal ya existente | `ACHE_SWIFT_CHANNEL_NAME` / `postMessage` |

## Criterio de hecho

Un médico entra solo a MediSwift, abre un paciente (incluido uno de los ~100 antiguos), ve y edita la historia en una hoja blanca con el formato de AcheSwift, y lo que escribe es el mismo expediente que usa el resto del hospital.
