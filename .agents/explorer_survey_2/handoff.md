# Reporte de Auditoría y Paridad de Nombres y Apellidos de Pacientes (Explorer 2)

## 1. Observation

### 1.1 Esquemas y Contratos de Datos Identificados

#### A. MediSwift (`Patient` en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\types.ts` líneas 30–96)
```ts
export interface Patient {
  id: string;
  nombre: string; // Único campo plano para nombres y apellidos
  fechaIngreso: string;
  horaRecepcion?: string;
  prioridad: 'Rojo' | 'Amarillo' | 'Verde';
  estado: PatientEstado;
  aseguradora: string;
  edad: number;
  fechaNacimiento?: string;
  sexo?: 'M' | 'F' | '';
  // NO existen campos explícitos en el modelo base para:
  // primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno
  acheSwift?: {
    data: Record<string, unknown>; // Almacena AcheSwiftFormData
    rev: number;
    savedAt: string;
    source: 'ache-swift' | 'medi-swift' | 'import';
  };
  [key: string]: unknown;
}
```

#### B. AcheSwift (`AcheSwiftFormData` y Formularios HTML en `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` líneas 5133–5181)
```html
<div class="field">
  <label>Apellido paterno</label>
  <input name="apellido_paterno" type="text" placeholder="Apellido paterno" autocomplete="family-name">
</div>
<div class="field">
  <label>Apellido materno</label>
  <input name="apellido_materno" type="text" placeholder="Apellido materno">
</div>
<div class="field">
  <label>Nombre(s)</label>
  <input name="nombres" type="text" placeholder="Nombre(s)" autocomplete="given-name">
</div>
<!-- Campo oculto/combinado para compatibilidad con historial y PDF HC -->
<input type="hidden" name="nombre" id="nombre_completo" value="">
```

En los submódulos de AcheSwift (`hc-ped-rn.js` líneas 33–54 y `expediente-hub.js` líneas 483–487):
- Ambos utilizan idénticos inputs: `name="apellido_paterno"`, `name="apellido_materno"`, `name="nombres"`, y campo oculto `name="nombre"`.

---

### 1.2 Problemas Críticos de Desglose, Concatenación e Inversión Observados

#### Observación 1: Inversión en `splitPatientName` (`src/utils/pdfFormHelpers.ts` líneas 8–32)
```ts
export function splitPatientName(fullName: string): {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
} {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 4) {
    return {
      apellidoPaterno: parts[0],
      apellidoMaterno: parts[1],
      nombres: parts.slice(2).join(' '),
    };
  }
  if (parts.length === 3) {
    return {
      apellidoPaterno: parts[0],
      apellidoMaterno: parts[1],
      nombres: parts[2],
    };
  }
  if (parts.length === 2) {
    return { apellidoPaterno: parts[0], apellidoMaterno: '', nombres: parts[1] };
  }
  return { apellidoPaterno: '', apellidoMaterno: '', nombres: parts[0] ?? '' };
}
```
**Impacto observado**: Si se introduce el nombre estándar `"Juan Carlos Pérez López"`:
- `parts[0]` = `"Juan"` es asignado a `apellidoPaterno`.
- `parts[1]` = `"Carlos"` es asignado a `apellidoMaterno`.
- `parts.slice(2)` = `"Pérez López"` es asignado a `nombres`.

#### Observación 2: Inversión al llenar formatos PDF oficiales de Aseguradoras (`src/utils/chubbFill.ts` líneas 24–39)
```ts
const { nombres, apellidoPaterno, apellidoMaterno } = splitPatientName(patient.nombre);
const apellidos = [apellidoPaterno, apellidoMaterno].filter(Boolean).join(' ');
// ...
setPdfTextField(form, 'Apellidos del Paciente', apellidos);
setPdfTextField(form, 'Nombre del Paciente', nombres);
```
**Impacto observado**: Para `"Juan Pérez López"`, en el PDF oficial de Chubb el campo **"Apellidos del Paciente"** se llena con `"Juan Pérez"` y **"Nombre del Paciente"** con `"López"`.

#### Observación 3: Conflicto y Oscilación en `splitFullName` vs `assembleFullName` (`src/utils/acheSwiftAdapter.ts` líneas 303–327)
```ts
export function splitFullName(full: string): { nombres: string; paterno: string; materno: string } {
  const clean = (full || '').trim();
  if (!clean) return { nombres: '', paterno: '', materno: '' };

  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { nombres: parts[0], paterno: '', materno: '' };
  if (parts.length === 2) return { nombres: parts[0], paterno: parts[1], materno: '' };
  if (parts.length === 3) return { nombres: parts[0], paterno: parts[1], materno: parts[2] };

  // 4+ palabras: ej. Juan Carlos Pérez Gómez -> nombres: Juan Carlos, paterno: Pérez, materno: Gómez
  const materno = parts.pop() || '';
  const paterno = parts.pop() || '';
  const nombres = parts.join(' ');
  return { nombres, paterno, materno };
}

export function assembleFullName(data: AcheSwiftFormData): string {
  if (data.nombre && data.nombre.trim().length > 0) return data.nombre.trim();
  const parts = [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean);
  if (parts.length > 0) return parts.join(' ').trim();
  return 'Paciente sin nombre';
}
```
**Impacto observado**:
1. `assembleFullName` genera una cadena con orden **Apellidos Primero**: `"Pérez Gómez Juan Carlos"`.
2. Al sincronizar y pasar esa cadena a `splitFullName("Pérez Gómez Juan Carlos")`:
   - `materno = parts.pop()` -> `"Carlos"`
   - `paterno = parts.pop()` -> `"Juan"`
   - `nombres = parts.join(' ')` -> `"Pérez Gómez"`
3. En cada ciclo de sincronización bidireccional entre AcheSwift y MediSwift, los nombres se rotan y corrompen irreversiblemente.

#### Observación 4: Discrepancia en OCR de Credenciales INE (`src/utils/ineOcrParser.ts` líneas 99–140)
- En el frente de la credencial (líneas 101–118), el OCR extrae líneas consecutivas: `APELLIDO PATERNO`, `APELLIDO MATERNO`, `NOMBRE` y las une con `candidates.join(" ")` resultando en formato `"PATERNO MATERNO NOMBRES"` (ej. `"GARCIA LOPEZ JUAN"`).
- En el reverso MRZ (líneas 126–135), parsea los tokens y los une como `${nombres} ${apPaterno} ${apMaterno}` resultando en formato `"NOMBRES PATERNO MATERNO"` (ej. `"JUAN GARCIA LOPEZ"`).
- La interfaz `ExtractedIdData` (líneas 6–16) solo expone `nombre?: string`, descartando los campos estructurados detectados durante el escaneo.

#### Observación 5: Falta de Campos Estructurados en Admisión y Edición de Pacientes
- `src/components/ReceptionModal.tsx` (líneas 60 y 330–350): Solo tiene un `<input id="nombre" placeholder="Apellidos y nombre — se buscan expedientes existentes" />`.
- `src/components/PatientEditModal.tsx` (línea 134): Solo tiene un `<Input label="Nombre completo" name="nombre" ... />`.
- No existen inputs dedicados para Primer Nombre, Segundo Nombre, Apellido Paterno y Apellido Materno en los formularios principales de MediSwift.

---

## 2. Logic Chain

1. **Premisa**: El sistema clínico mexicano (NOM-004-SSA3-2012 y formatos aseguradoras como Quálitas, Chubb, Mapfre) y el registro civil distinguen estrictamente entre *Nombre(s) de Pila*, *Primer Apellido (Paterno)* y *Segundo Apellido (Materno)*.
2. **Causa Raíz en MediSwift**: MediSwift almacenaba inicialmente al paciente con un único campo plano `nombre: string`, obligando a usar funciones de partición heurística basadas en espacios (`split(/\s+/)`).
3. **Falla Heurística Inevitable**:
   - Las funciones heurísticas no pueden diferenciar nombres compuestos ("María del Carmen", "Juan Carlos") ni apellidos compuestos ("De la Torre", "Montes de Oca", "San Martín") de nombres simples.
   - Existen dos funciones contradictorias en el mismo repositorio: `splitPatientName` asume `[Paterno, Materno, Nombres]` mientras que `splitFullName` asume `[Nombres, Paterno, Materno]`.
4. **Falla de Sincronización con AcheSwift**: AcheSwift en su interfaz captura 3 campos separados (`apellido_paterno`, `apellido_materno`, `nombres`), pero al generar `nombre` oculto concatena `[ap, am, nom].join(' ')`. Al recibirlo MediSwift e intentar descomponerlo asumiendo `[nom, ap, am]`, los apellidos se convierten en nombres y los nombres en apellidos.
5. **Consecuencia en Documentos Oficiales**: Los informes médicos de aseguradoras (Chubb, Quálitas) y las recetas/hojas de egreso se imprimen con los campos volteados, poniendo el nombre de pila en el espacio de apellidos.
6. **Solución Arquitectónica Necesaria**:
   - Ampliar la interfaz `Patient` en MediSwift con campos discretos: `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno` y `nombre` (canónico derivado).
   - Actualizar los formularios de Admisión (`ReceptionModal`), Edición (`PatientEditModal`) y Registro para capturar los campos estructurados.
   - Implementar un analizador determinista de nombres en español (`parseMexicanFullName`) que respete partículas nobiliarias / preposiciones ("de", "del", "de la", "san", etc.) y permita reconciliar cadenas existentes sin pérdida.
   - Sincronizar campo a campo directamente con AcheSwift sin recurrir a concatenación y posterior re-partición.

---

## 3. Caveats

- **Datos Históricos en Base de Datos**: Los registros existentes en Firestore (`/patients` y `/hc_pacientes_global`) contienen registros capturados con una sola cadena `nombre`. La migración requerirá un script de relleno (*backfill*) determinista que ejecute el nuevo analizador respetando partículas comunes en México.
- **Nombres Extranjeros o con un solo Apellido**: Existen pacientes de origen extranjero (ej. EE. UU. / Canadá sin apellido materno) o pacientes registrados solo con apellido materno/paterno. Los esquemas y validaciones deben permitir que `segundoNombre` y `apellidoMaterno` sean opcionales.
- **No afectación a claves de búsqueda**: `patientDuplicateMatch.ts` y `patientSearch.ts` utilizan normalización de tokens (`nameTokens`, `normalizePersonName`), por lo que seguirán funcionando perfectamente si se preserva el campo `nombre` compuesto canónico.

---

## 4. Conclusion & Precise Mapping Rules

### 4.1 Definición de Modelo de Datos Recomendado

```ts
// En src/types.ts
export interface Patient {
  id: string;
  // Campos discretos de identidad
  primerNombre?: string;
  segundoNombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  // Nombre completo canónico (derivado para compatibilidad visual y legacy)
  nombre: string;
  // ... resto de campos clínicos
}
```

### 4.2 Reglas de Mapeo Bidireccional MediSwift ↔ AcheSwift

| Campo MediSwift (`Patient`) | Campo AcheSwift (`AcheSwiftFormData`) | Regla de Conversión MediSwift → AcheSwift | Regla de Conversión AcheSwift → MediSwift |
| :--- | :--- | :--- | :--- |
| `apellidoPaterno` | `apellido_paterno` | `patient.apellidoPaterno \|\| parseName(patient.nombre).paterno` | `asData.apellido_paterno?.trim() \|\| ''` |
| `apellidoMaterno` | `apellido_materno` | `patient.apellidoMaterno \|\| parseName(patient.nombre).materno` | `asData.apellido_materno?.trim() \|\| ''` |
| `primerNombre` + `segundoNombre` | `nombres` | `[patient.primerNombre, patient.segundoNombre].filter(Boolean).join(' ') \|\| parseName(patient.nombre).nombres` | `splitNombres(asData.nombres)` (separa primer y segundo nombre) |
| `nombre` | `nombre` | `formatFullName(patient, 'natural')` | `formatFullName({ ...asData }, 'natural')` |

### 4.3 Algoritmo Determinista Propuesto: `parseMexicanFullName`

```ts
/**
 * Partículas de apellidos y nombres compuestos comunes en español / México
 */
const SURNAME_PARTICLES = new Set([
  'de', 'del', 'de la', 'de las', 'de los', 'san', 'santa', 'santo', 'la', 'las', 'los', 'van', 'von', 'da', 'di'
]);

export interface StructuredName {
  primerNombre: string;
  segundoNombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombres: string;
  nombreCompleto: string;
}

export function parseMexicanFullName(input: string): StructuredName {
  const clean = (input || '').trim().replace(/\s+/g, ' ');
  if (!clean) {
    return { primerNombre: '', segundoNombre: '', apellidoPaterno: '', apellidoMaterno: '', nombres: '', nombreCompleto: '' };
  }

  // 1. Detección de formato con coma: "Apellidos, Nombres" (ej. "Pérez Gómez, Juan Carlos")
  if (clean.includes(',')) {
    const [apellidosPart, nombresPart] = clean.split(',').map((s) => s.trim());
    const apTokens = tokenizeCompound(apellidosPart);
    const nomTokens = tokenizeCompound(nombresPart);
    const apellidoPaterno = apTokens[0] || '';
    const apellidoMaterno = apTokens.slice(1).join(' ') || '';
    const primerNombre = nomTokens[0] || '';
    const segundoNombre = nomTokens.slice(1).join(' ') || '';
    const nombres = [primerNombre, segundoNombre].filter(Boolean).join(' ');
    const nombreCompleto = [primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno].filter(Boolean).join(' ');
    return { primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno, nombres, nombreCompleto };
  }

  // 2. Tokenización agrupando partículas compuestas ("De la Rosa", "San Martín")
  const tokens = tokenizeCompound(clean);

  if (tokens.length === 1) {
    return { primerNombre: tokens[0], segundoNombre: '', apellidoPaterno: '', apellidoMaterno: '', nombres: tokens[0], nombreCompleto: tokens[0] };
  }

  if (tokens.length === 2) {
    // [Nombre, ApellidoPaterno]
    return { primerNombre: tokens[0], segundoNombre: '', apellidoPaterno: tokens[1], apellidoMaterno: '', nombres: tokens[0], nombreCompleto: `${tokens[0]} ${tokens[1]}` };
  }

  if (tokens.length === 3) {
    // [Nombre, ApellidoPaterno, ApellidoMaterno]
    return { primerNombre: tokens[0], segundoNombre: '', apellidoPaterno: tokens[1], apellidoMaterno: tokens[2], nombres: tokens[0], nombreCompleto: `${tokens[0]} ${tokens[1]} ${tokens[2]}` };
  }

  // 4+ tokens: Los 2 últimos son los apellidos Paterno y Materno, los anteriores son Nombres
  const apellidoMaterno = tokens.pop() || '';
  const apellidoPaterno = tokens.pop() || '';
  const primerNombre = tokens[0] || '';
  const segundoNombre = tokens.slice(1).join(' ') || '';
  const nombres = tokens.join(' ');
  const nombreCompleto = `${nombres} ${apellidoPaterno} ${apellidoMaterno}`;

  return { primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno, nombres, nombreCompleto };
}

function tokenizeCompound(str: string): string[] {
  const words = str.split(/\s+/).filter(Boolean);
  const result: string[] = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    const wLower = w.toLowerCase();
    if (SURNAME_PARTICLES.has(wLower) && i + 1 < words.length) {
      // Agrupar "de la" o "de los"
      if ((wLower === 'de' || wLower === 'a') && (words[i + 1].toLowerCase() === 'la' || words[i + 1].toLowerCase() === 'los' || words[i + 1].toLowerCase() === 'las') && i + 2 < words.length) {
        result.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
        i += 3;
      } else {
        result.push(`${words[i]} ${words[i + 1]}`);
        i += 2;
      }
    } else {
      result.push(w);
      i++;
    }
  }
  return result;
}
```

### 4.4 Corrección Inmediata para Rellenado de PDFs de Aseguradoras (`chubbFill.ts`, `qualitasFill.ts`, `informeHcMap.ts`)
- Reemplazar `splitPatientName` con el nuevo `parseMexicanFullName`.
- Enviar a Chubb:
  - `Apellidos del Paciente`: `[parsed.apellidoPaterno, parsed.apellidoMaterno].filter(Boolean).join(' ')`
  - `Nombre del Paciente`: `parsed.nombres`
- Enviar a Quálitas:
  - `Text117` (Nombre del paciente): `parsed.nombreCompleto` (Formato natural: Nombres + Apellidos).

---

## 5. Verification Method

Para verificar independientemente estos hallazgos y validar la implementación de paridad:

1. **Inspección de Archivos Clave**:
   - `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\pdfFormHelpers.ts` (líneas 8–32)
   - `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\acheSwiftAdapter.ts` (líneas 303–327 y 739–742)
   - `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\chubbFill.ts` (líneas 24–39)
   - `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` (líneas 5133–5181 y 9250–9260)

2. **Comando de Verificación de Tipos y Pruebas**:
   ```pwsh
   cd c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
   node scripts/test-ache-swift-sync.mjs
   npx tsc --noEmit
   ```

3. **Casos de Prueba Específicos para el Verificador**:
   - Caso A: `"Juan Carlos Pérez Gómez"` → Nombres: `"Juan Carlos"`, Paterno: `"Pérez"`, Materno: `"Gómez"`.
   - Caso B: `"María del Carmen De la Rosa Montes"` → Nombres: `"María del Carmen"`, Paterno: `"De la Rosa"`, Materno: `"Montes"`.
   - Caso C: `"Pérez Gómez, Juan Carlos"` → Nombres: `"Juan Carlos"`, Paterno: `"Pérez"`, Materno: `"Gómez"`.
   - Caso D: Ciclo bidireccional MediSwift ↔ AcheSwift no altera el orden ni invierte apellidos tras múltiples guardados consecutivos.
