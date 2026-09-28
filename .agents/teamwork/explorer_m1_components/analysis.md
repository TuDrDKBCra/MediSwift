# Arquitectura de Componentes: Reconstrucción Nativa de Historia Clínica (AcheSwift)

> **Documento de Diseño Arquitectónico**  
> **Autor**: M1 Component Architect Explorer (`explorer_m1_components`)  
> **Fecha**: 2026-09-28  
> **Cumplimiento Normativo**: GEMINI.md, NOM-004, NOM-024, Interfaz AcheSwift LetterSheet  

---

## 1. Resumen Ejecutivo y Decisiones Clave

El objetivo primordial del hito M1 es erradicar el iframe legado (`AcheSwiftIframe.tsx`) que aloja la historia clínica externa de AcheSwift y reemplazarlo por un componente 100% nativo de React dentro del ecosistema de MediSwift: `AcheSwiftHistoriaClinicaSheet.tsx`.

Para alcanzar este objetivo con absoluta fidelidad visual, ergonomía y solidez técnica:
1. **Contenedor Oficial**: El documento se renderiza encapsulado directamente dentro de `<LetterSheetCanvas id="print-area">`, emulando milimétricamente una hoja membretada carta física (816px de ancho estándar a 96 DPI, fondo blanco `#ffffff`, sombra sutil, detección de cuartillas y márgenes configurables).
2. **Sistema de Clases CSS Canónico (`.as-*`)**: Cumpliendo estrictamente el mandamiento 1 de `GEMINI.md`, el documento utiliza exclusivamente el vocabulario visual de AcheSwift: `.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-g2`, `.as-g3`, `.as-g4`, `.as-field`, `.as-val`, `.as-block-label`, `.as-block-body`, `.as-sv`, `.as-row-sys`, `.as-prognostico-box` y `.as-firma-box`.
3. **Componente de Entrada de Texto Auto-Expandible (`AutoExpandTextarea.tsx`)**: Se ubicará en `src/components/common/AutoExpandTextarea.tsx`. Elimina por completo las dobles barras de desplazamiento internas recalculando dinámicamente su altura con base en `scrollHeight`, combinando soporte nativo para `field-sizing: content` en navegadores modernos y fallback reactivo mediante `useLayoutEffect`.
4. **Arquitectura Modular de Subcomponentes**: En lugar de un archivo monolítico inmanejable de más de 2,500 líneas, la Historia Clínica se organiza modularmente bajo `src/components/clinical/historia-clinica/`, con un orquestador central (`AcheSwiftHistoriaClinicaSheet.tsx`), un hook de estado clínico reactivo (`useHistoriaClinicaState.ts`), un componente atómico para campos (`AcheField.tsx`) y 14 subcomponentes aislados (uno por cada sección clínica oficial).
5. **Autollenado Negativo No Destructivo y Reglas Dinámicas de Género**: El hook `useHistoriaClinicaState.ts` gestiona la sincronización bidireccional con `NotaMedicaNom004` y `Patient`, calcula automáticamente la edad y el IMC, formatea la presión arterial, bloquea los campos gineco-obstétricos con `"No aplica"` en pacientes masculinos y ejecuta el autollenado negativo normalizado respetando cualquier dato previo escrito por el médico.

---

## 2. Diagnóstico del Estado Actual del Código (Gap Analysis)

### 2.1 `HistoriaClinicaAcheSwift.tsx` y `HistoriaClinicaAcheSwift.css`
- **Estado**: Archivo monolítico de 563 líneas que portó parcialmente el JSX de AcheSwift (`ache_form_jsx.tsx`).
- **Deficiencias**:
  - Clases CSS sin prefijo unificado (`.sec`, `.grid`, `.field`, `.row-sys`) dentro de un wrapper `.ache-swift-theme`, violando la regla de `GEMINI.md` que exige clases nativas `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`.
  - Contiene una imagen del logotipo codificada en Base64 en línea (más de 30 KB de texto crudo) en lugar de utilizar `logoMedicaCiudadUrl` de `src/assets/brand.ts`.
  - Utiliza elementos `<textarea rows={1}>` nativos sin auto-expansión dinámica, produciendo desbordamientos y barras de desplazamiento internas cuando el texto es largo.
  - La sincronización con el estado global de MediSwift es un `Record<string, string>` desestructurado sin tipos TypeScript para los 184 campos, desconectado de `NotaMedicaNom004` y `Patient`.

### 2.2 `AcheSwiftHistoriaClinicaSheet.tsx` (Versión Previa)
- **Estado**: Archivo de 199 líneas con un esquema rudimentario.
- **Deficiencias**:
  - Solamente cuenta con bloques de texto genéricos (ej. `<Block label="Enfermedades crónicas, cáncer..." />`) en lugar de los 184 campos discretos reales (ej. no desglosa `ahf_dm`, `ahf_hta`, `ahf_cardio`, `apnp_*`, `app_*`, los 9 sistemas con sus 54 casillas y detalles, ni la exploración segmentaria).
  - No implementa la matriz de síntomas por sistemas (`.row-sys`), ni el selector de pronóstico, ni la caja de firmas reglamentaria.

### 2.3 `LetterSheetCanvas.tsx`
- **Estado**: Excelente implementación ya existente en `src/components/clinical/LetterSheetCanvas.tsx`.
- **Fortalezas**:
  - Maneja `id={id}` (por defecto `'print-area'`).
  - Ancho máximo estándar de 816px (`max-w-[816px]`), padding dinámico según margen (compacto, normal, amplio), visualización de límites de cuartilla (soft page breaks) con `ResizeObserver` y soporte completo `@media print`.
  - Es el contenedor perfecto para envolver a `AcheSwiftHistoriaClinicaSheet`.

### 2.4 `SmartTextarea.tsx`
- **Estado**: Ubicado en `src/components/clinical/SmartTextarea.tsx`.
- **Deficiencias**:
  - Solo implementa autocompletado médico de términos coloquiales (ej. `"dolor de cabeza"` → `"cefalea"` con tecla Tab).
  - Carece por completo de la lógica de auto-expansión vertical (`scrollHeight`, `minRows`, `maxRows`, `overflow-y: hidden`).

### 2.5 `src/index.css`
- **Estado**: Contiene la definición base de `.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-g2`, `.as-g3`, `.as-g4`, `.as-field`, `.as-full`, `.as-block-label`, `.as-block-body`, `.as-footer`, `.as-sv`.
- **Elementos Faltantes a Incorporar**:
  - `.as-val`: Clase para el elemento de valor o entrada dentro de `.as-field`.
  - `.as-row-sys`, `.as-sys-lab`, `.as-sys-cont`, `.as-sys-checks`: Reglas completas para la sección 8 (Aparatos y Sistemas).
  - `.as-sv-wrap`, `.as-sv-suffix`: Envoltorio de signos vitales con sufijo de unidad integrado.
  - `.as-prognostico-box`, `.as-prognostico-opts`: Reglas para la sección 12.
  - `.as-firma-box`, `.as-firma-col`: Cuadrícula de 2 columnas para la firma y el establecimiento.
  - `.as-go-na-badge`: Insignia de advertencia para bloqueo gineco-obstétrico masculino.

---

## 3. Arquitectura Detallada de `AutoExpandTextarea.tsx`

### 3.1 Ubicación y Contrato de Tipos
**Ruta**: `src/components/common/AutoExpandTextarea.tsx`

```typescript
import React from 'react';

export interface AutoExpandTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
  maxRows?: number;
  enableMedicalSuggestions?: boolean;
}
```

### 3.2 Principio de Funcionamiento y Algoritmo de Redimensionamiento
Para garantizar que **nunca aparezca una barra de desplazamiento vertical interna** y que la hoja crezca fluidamente hacia abajo:
1. **Estilo CSS base**:
   - `resize: none;`
   - `field-sizing: content;` (Propiedad estándar de CSS Level 4 que permite auto-ajuste nativo en Chromium sin recalcular layouts por JS).
   - `overflow-y: hidden;` cuando la altura es menor o igual a `maxRows` (o sin límite).
2. **Ajuste Reactivo mediante `useLayoutEffect`**:
   Cada vez que cambia `value` o se modifica el tamaño de la ventana (evento `resize`):
   ```typescript
   useLayoutEffect(() => {
     const textarea = textareaRef.current;
     if (!textarea) return;

     // 1. Reiniciar altura temporalmente para medir el scrollHeight real
     textarea.style.height = 'auto';

     // 2. Extraer métricas de caja (lineHeight, padding, bordes)
     const style = window.getComputedStyle(textarea);
     const lineHeight = parseFloat(style.lineHeight) || 18;
     const paddingTop = parseFloat(style.paddingTop) || 0;
     const paddingBottom = parseFloat(style.paddingBottom) || 0;
     const borderTop = parseFloat(style.borderTopWidth) || 0;
     const borderBottom = parseFloat(style.borderBottomWidth) || 0;
     const boxVertical = paddingTop + paddingBottom + borderTop + borderBottom;

     // 3. Determinar altura mínima
     const effectiveMinRows = minRows ?? 1;
     const minHeight = effectiveMinRows * lineHeight + boxVertical;

     // 4. Calcular altura objetivo
     let targetHeight = Math.max(textarea.scrollHeight, minHeight);

     // 5. Aplicar límite maxRows si fue especificado
     if (maxRows && maxRows > 0) {
       const maxHeight = maxRows * lineHeight + boxVertical;
       if (targetHeight > maxHeight) {
         targetHeight = maxHeight;
         textarea.style.overflowY = 'auto';
       } else {
         textarea.style.overflowY = 'hidden';
       }
     } else {
       textarea.style.overflowY = 'hidden';
     }

     textarea.style.height = `${targetHeight}px`;
   }, [value, minRows, maxRows]);
   ```
3. **Soporte de Impresión (`beforeprint`)**:
   Antes de imprimir, el componente asegura que `targetHeight = textarea.scrollHeight`, eliminando cualquier límite de altura para que en papel carta el texto nunca se corte.
4. **Sugerencias Médicas Opcionales**:
   Incorpora el diccionario de `SmartTextarea` (`MEDICAL_TERMS`: cefalea, disnea, náuseas, vómito, etc.) activable mediante `enableMedicalSuggestions={true}` (por defecto habilitado para secciones de texto libre como `padecimiento`, `habitus`, `motivo`, `plan`).

---

## 4. Arquitectura Modular para `AcheSwiftHistoriaClinicaSheet.tsx`

### 4.1 Justificación: ¿Monolito vs. Componentes Modulares?
- **Decisión**: **Arquitectura Modular por Secciones**.
- **Fundamento**:
  - Manejar 184 campos, 9 sistemas con 54 checkboxes, cálculos de somatometría y bloqueo de género en un único archivo crearía una deuda técnica de ~2,200 líneas difícil de auditar y refactorizar.
  - La modularización permite que cada subcomponente se enfoque en la semántica de su sección clínica, facilitando la adición de tests unitarios y optimizando el renderizado reactivo con `React.memo`.

### 4.2 Estructura de Directorios Propuesta
```
src/components/
├── common/
│   └── AutoExpandTextarea.tsx             <-- Componente transversal de auto-expansión
└── clinical/
    ├── LetterSheetCanvas.tsx              <-- Lienzo de hoja carta física (existente)
    ├── AcheSwiftHistoriaClinicaSheet.tsx  <-- Orquestador principal de la Historia Clínica
    └── historia-clinica/                  <-- Paquete modular de Historia Clínica
        ├── index.ts                       <-- Barrel export
        ├── types.ts                       <-- Interfaces exhaustivas de los 184 campos y props
        ├── useHistoriaClinicaState.ts     <-- Hook de gestión de estado, cálculos y autollenado
        ├── AcheField.tsx                  <-- Renderizador de campos (.as-field, .as-val, label)
        ├── Section01Identificacion.tsx    <-- Sec 1: Demografía, aseguradoras condicionales
        ├── Section02Motivo.tsx            <-- Sec 2: Motivo de consulta
        ├── Section03Padecimiento.tsx      <-- Sec 3: Padecimiento actual
        ├── Section04Heredofamiliares.tsx  <-- Sec 4: Antecedentes Heredofamiliares (AHF)
        ├── Section05NoPatologicos.tsx     <-- Sec 5: Antecedentes Personales No Patológicos (APNP)
        ├── Section06Patologicos.tsx       <-- Sec 6: Antecedentes Personales Patológicos (APP)
        ├── Section07GinecoObstetricos.tsx <-- Sec 7: Antecedentes Gineco-Obstétricos + Bloqueo Masculino
        ├── Section08AparatosSistemas.tsx  <-- Sec 8: 9 Sistemas con checkboxes y detalles
        ├── Section09ExploracionFisica.tsx <-- Sec 9: Somatometría (auto IMC/PA) y Exploración Regional
        ├── Section10Estudios.tsx          <-- Sec 10: Estudios de laboratorio y gabinete
        ├── Section11Diagnosticos.tsx      <-- Sec 11: Buscador CIE-10/11, tags y diagnóstico
        ├── Section12Pronostico.tsx        <-- Sec 12: Opciones de pronóstico y fundamento
        ├── Section13Plan.tsx              <-- Sec 13: Plan terapéutico y manejo
        └── Section14Firma.tsx             <-- Sec 14: Médico firmante y establecimiento
```

### 4.3 Interfaces y Contratos de Componentes

#### Contrato Principal (`AcheSwiftHistoriaClinicaSheetProps`)
```typescript
import type { Patient } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';
import type { UserProfile } from '../../types/auth';

export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  onChangeNota: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  onSavePatient?: (partial: Partial<Patient>) => void;
  profile?: UserProfile | null;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
}
```

#### Contrato Compartido de Secciones Clínicas (`SectionProps`)
```typescript
import type { AcheSwiftHistoriaClinicaData } from './types';

export interface BaseSectionProps {
  data: AcheSwiftHistoriaClinicaData;
  onChangeField: (key: keyof AcheSwiftHistoriaClinicaData, value: any) => void;
  readOnly?: boolean;
}
```

#### Componente Atómico `AcheField`
```typescript
export interface AcheFieldProps {
  label: string;
  name?: string;
  value: string | number | undefined;
  onChange?: (val: string) => void;
  type?: 'text' | 'date' | 'tel' | 'email' | 'select' | 'textarea' | 'datetime-local';
  options?: Array<{ label: string; value: string }>;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  full?: boolean;
  suffix?: string;
  suffixUnit?: string;
  title?: string;
  autoComplete?: string;
  style?: React.CSSProperties;
  className?: string;
}
```

---

## 5. Especificación Detallada de las 14 Secciones y Clases CSS Oficiales

Todas las secciones se renderizan dentro del lienzo `LetterSheetCanvas`:
```tsx
<LetterSheetCanvas id="print-area">
  <div className="as-doc hc-sheet w-full">
    {/* Cabecera membretada oficial */}
    <div className="as-header">
      <img src={logoMedicaCiudadUrl} alt={HOSPITAL_NAME} />
      <h2>HISTORIA CLÍNICA</h2>
      <p>{HOSPITAL_NAME} — {HOSPITAL_TAGLINE.split('—')[0].trim()}</p>
    </div>
    {/* Secciones 1 a 14 */}
  </div>
</LetterSheetCanvas>
```

A continuación se detalla cada sección, sus clases CSS exactas, campos y reglas de visualización:

---

### Sección 1: FICHA DE IDENTIFICACIÓN
- **Encabezado**: `<div className="as-sec" id="sec-1">1. FICHA DE IDENTIFICACIÓN</div>`
- **Rejilla 1**: `<div className="as-grid as-g3">`
  1. `apellido_paterno`: `<div className="as-field"><label>Apellido paterno</label><input className="as-val" type="text" ... /></div>`
  2. `apellido_materno`: `<div className="as-field"><label>Apellido materno</label><input className="as-val" type="text" ... /></div>`
  3. `nombres`: `<div className="as-field"><label>Nombre(s)</label><input className="as-val" type="text" ... /></div>`
  4. `expediente`: `<div className="as-field"><label>Expediente / Aseguradora</label><select className="as-val" ...>...</select></div>`
  5. `fecha_hc`: `<div className="as-field"><label>Fecha HC</label><input className="as-val" type="date" ... /></div>`
  6. `fnac`: `<div className="as-field"><label>Fecha nacimiento</label><input className="as-val" type="date" ... /></div>`
  7. `edad`: `<div className="as-field"><label>Edad</label><input className="as-val" type="text" placeholder="Auto si hay F. nac. · o escriba aquí" ... /></div>`
  8. `curp`: `<div className="as-field"><label>CURP / ID paciente</label><input className="as-val" type="text" style={{ textTransform: 'uppercase' }} ... /></div>`
  9. `alergias_lista`: `<div className="as-field"><label>Alergias (lista)</label><input className="as-val" type="text" placeholder="Ej. Penicilina; AINES" ... /></div>`
- **Bloque Condicional de Aseguradoras** (`#aseg_extra`):
  *Visible cuando `expediente !== 'consulta_privada'` y `expediente !== 'particular'`*
  `<div className="as-grid as-g3" style={{ borderTop: 'none' }}>`
  10. `n_siniestro`: `<div className="as-field"><label>N° Siniestro</label><input className="as-val" ... /></div>`
  11. `n_poliza`: `<div className="as-field"><label>N° Póliza</label><input className="as-val" ... /></div>`
  12. `n_reporte`: `<div className="as-field"><label>N° Reporte</label><input className="as-val" ... /></div>`
  13. `n_inciso`: `<div className="as-field"><label>N° Inciso</label><input className="as-val" ... /></div>`
  14. `fecha_ocurrido`: `<div className="as-field"><label>Fecha ocurrido siniestro</label><input className="as-val" type="date" ... /></div>`
  *Sub-bloque Quálitas* (si `expediente === 'qualitas'`): `<div className="as-grid as-g2">` (`cinematica`, `plan_tipo`)
  *Sub-bloque CHUBB* (si `expediente === 'chubb'`): `<div className="as-grid as-g2">` (`tipo_padecimiento`, `referido`, `cie10`, `relacionado_otro`)
- **Rejilla Demográfica y de Contacto**: `<div className="as-grid as-g3">`
  15. `genero`: `<div className="as-field"><label>Género</label><select className="as-val" ... /></div>`
  16. `tel`: `<div className="as-field"><label>Teléfono</label><input className="as-val" type="tel" ... /></div>`
  17. `direccion`: `<div className="as-field" style={{ gridColumn: 'span 2' }}><label>Dirección</label><input className="as-val" ... /></div>`
  18. `correo`: `<div className="as-field"><label>Correo</label><input className="as-val" type="email" ... /></div>`
  19. `etnico`: `<div className="as-field"><label>Grupo étnico</label><input className="as-val" ... /></div>`
  20. `origen`: `<div className="as-field"><label>Lugar de origen</label><input className="as-val" ... /></div>`
  21. `ocupacion`: `<div className="as-field"><label>Ocupación</label><input className="as-val" ... /></div>`
  22. `ecivil`: `<div className="as-field"><label>Estado civil</label><input className="as-val" ... /></div>`
  23. `religion`: `<div className="as-field"><label>Religión</label><input className="as-val" ... /></div>`
  24. `escolaridad`: `<div className="as-field"><label>Escolaridad</label><input className="as-val" ... /></div>`
  25. `hemotipo`: `<div className="as-field"><label>Hemotipo</label><input className="as-val" ... /></div>`
  26. `fuente`: `<div className="as-field"><label>Fuente de información</label><input className="as-val" ... /></div>`
  27. `servicio`: `<div className="as-field"><label>Servicio / Cuarto</label><input className="as-val" ... /></div>`

---

### Sección 2: MOTIVO DE CONSULTA
- **Encabezado**: `<div className="as-sec" id="sec-2">2. MOTIVO DE CONSULTA</div>`
- **Contenedor**: `<div className="as-grid">`
- **Campo**:
  ```tsx
  <div className="as-field as-full">
    <label>Motivo principal</label>
    <AutoExpandTextarea
      className="as-val"
      name="motivo"
      value={data.motivo || ''}
      onChange={(e) => onChangeField('motivo', e.target.value)}
      minRows={1}
      readOnly={readOnly}
    />
  </div>
  ```

---

### Sección 3: PADECIMIENTO ACTUAL (Principio y Evolución)
- **Encabezado**: `<div className="as-sec" id="sec-3">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>`
- **Subtítulo**: `<div className="as-sub">Incluir: inicio, evolución cronológica, características, tratamientos previos (convencionales / alternativos / tradicionales)</div>`
- **Contenedor**: `<div className="as-grid">`
- **Campo**:
  ```tsx
  <div className="as-field as-full">
    <label>Descripción del padecimiento actual</label>
    <AutoExpandTextarea
      className="as-val"
      name="padecimiento"
      value={data.padecimiento || ''}
      onChange={(e) => onChangeField('padecimiento', e.target.value)}
      minRows={3}
      enableMedicalSuggestions
      readOnly={readOnly}
    />
  </div>
  ```

---

### Sección 4: ANTECEDENTES HEREDOFAMILIARES
- **Encabezado**: `<div className="as-sec" id="sec-4">4. ANTECEDENTES HEREDOFAMILIARES</div>`
- **Contenedor**: `<div className="as-grid as-g3">`
- **Campos**:
  1. `ahf_dm`: Diabetes mellitus (placeholder="NEG / Quién", default autofill: `"NEG"`)
  2. `ahf_hta`: Hipertensión arterial (default: `"NEG"`)
  3. `ahf_cardio`: Cardiopatías (default: `"NEG"`)
  4. `ahf_tiroides`: Tiroidopatías (default: `"NEG"`)
  5. `ahf_ca`: Cáncer (default: `"NEG"`)
  6. `ahf_nefro`: Nefropatías (default: `"NEG"`)
  7. `ahf_mental`: Enf. mentales / psiquiátricas (default: `"NEG"`)
  8. `ahf_tb`: Tuberculosis (default: `"NEG"`)
  9. `ahf_asma`: Asma / Alergias (default: `"NEG"`)
  10. `ahf_otros`: `<div className="as-field as-full"><label>Otros (especificar)</label><input className="as-val" ... /></div>` (default: `"NEG"`)

---

### Sección 5: ANTECEDENTES PERSONALES NO PATOLÓGICOS
- **Encabezado**: `<div className="as-sec" id="sec-5">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>`
- **Contenedor**: `<div className="as-grid as-g2">`
- **Campos**:
  1. `apnp_higiene`: Hábitos higiénicos (default: `"Adecuada"`)
  2. `apnp_alim`: Alimentación adecuada (default: `"Adecuada"`)
  3. `apnp_bano`: Baño diario (placeholder="Sí / No", default: `"Diario"`)
  4. `apnp_dientes`: Lavado dental diario (default: `"Adecuada"`)
  5. `apnp_ropa`: Cambio de ropa diario (default: `"Adecuada"`)
  6. `apnp_vivienda`: Vivienda (tipo / servicios) (default: `"Adecuada"`)
  7. `apnp_hab`: N° habitantes / hacinamiento (default: `"Buenos"`)
  8. `apnp_zona`: Zona (urbana / rural / marginada) (default: `"Urbana"`)
  9. `apnp_tabaco`: Tabaquismo (cig/día · años · ex) (default: `"Niega"`)
  10. `apnp_alcohol`: Alcoholismo (tipo · frec. · cant.) (default: `"Niega"`)
  11. `apnp_drogas`: Drogas / sustancias psicoactivas (default: `"Niega"`)
  12. `apnp_otros`: Otros hábitos / observaciones (default: `"NEG"`)

---

### Sección 6: ANTECEDENTES PERSONALES PATOLÓGICOS
- **Encabezado**: `<div className="as-sec" id="sec-6">6. ANTECEDENTES PERSONALES PATOLÓGICOS</div>`
- **Contenedor**: `<div className="as-grid as-g2">`
- **Campos**:
  1. `app_cirugias`: Cirugías previas (placeholder="NEGADAS / cuáles", default: `"Niega"`)
  2. `app_hosp`: Hospitalizaciones (default: `"Niega"`)
  3. `app_dm`: Diabetes mellitus (default: `"Niega"`)
  4. `app_hta`: Hipertensión arterial (default: `"Niega"`)
  5. `app_tiroides`: Tiroidopatías (default: `"Niega"`)
  6. `app_ca`: Cáncer (default: `"Niega"`)
  7. `app_alergias`: Alergias (meds / alimentos / otras) (default: `"Niega"`)
  8. `app_trauma`: Traumatismos / fracturas (default: `"Niega"`)
  9. `app_transf`: Transfusiones (default: `"Niega"`)
  10. `app_infec`: Enf. infectocontagiosas (default: `"Niega"`)
  11. `app_meds`: `<div className="as-field as-full"><label>Medicamentos actuales</label><input className="as-val" ... /></div>` (default: `"Niega"`)
  12. `app_otros`: `<div className="as-field as-full"><label>Otros (especificar)</label><input className="as-val" ... /></div>` (default: `"Niega"`)

---

### Sección 7: ANTECEDENTES GINECO-OBSTÉTRICOS
- **Encabezado**: 
  ```tsx
  <div className="as-sec" id="sec-7">
    7. ANTECEDENTES GINECO-OBSTÉTRICOS
    {isMale && (
      <span className="as-go-na-badge">No aplica · paciente masculino</span>
    )}
  </div>
  ```
- **Subtítulo**: `<div className="as-sub">Completar en pacientes femeninas o cuando sea clínicamente relevante</div>`
- **Contenedor**: `<div className="as-grid as-g4">`
- **Campos (17 campos)**:
  - Fila 1: `go_menarca`, `go_ciclos`, `go_fum`, `go_ivsa`
  - Fila 2: `go_g`, `go_p`, `go_c`, `go_a`
  - Fila 3: `go_ect`, `go_parejas`, `go_mac`, `go_meno`
  - Fila 4: `go_pap`, `go_pap_res`, `go_emb`, `go_fpp`
  - Fila 5: `go_otros` (`.as-field.as-full`)
- **Regla de Género Masculino**:
  Si `genero === 'Masculino'`: los 17 campos se muestran con valor `"No aplica"`, marcados como `readOnly`, con fondo atenuado (`bg-slate-50`) y la insignia de no aplicación visible.

---

### Sección 8: INTERROGATORIO POR APARATOS Y SISTEMAS
- **Encabezado**: `<div className="as-sec" id="sec-8">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>`
- **Subtítulo**: `<div className="as-sub">Marque lo positivo. Si todo negativo escriba NEGADO y detalle lo positivo.</div>`
- **Estructura de Filas**: 9 filas estructuradas con `.as-row-sys`:
  ```tsx
  <div className="as-row-sys">
    <div className="as-sys-lab">{NOMBRE_SISTEMA}</div>
    <div className="as-sys-cont">
      <div className="as-sys-checks">
        {/* Checkboxes de síntomas cardinales */}
        <label><input type="checkbox" checked={...} onChange={...} /> Síntoma</label>
      </div>
      <AutoExpandTextarea
        className="as-val as-sys-textarea"
        name={systemDetKey}
        placeholder="Detalle / NEGADO"
        value={data[systemDetKey] || ''}
        onChange={...}
        minRows={1}
        readOnly={readOnly}
      />
    </div>
  </div>
  ```
- **Detalle de los 9 Sistemas**:
  1. **DIGESTIVO**: `dig_dolor`, `dig_naus`, `dig_vom`, `dig_diar`, `dig_estr`, `dig_agr`, `dig_dist`, `dig_mel`, `dig_hem` | Detalle: `dig_det` (default: `"NEGADO"`)
  2. **RESPIRATORIO**: `resp_tos`, `resp_disn`, `resp_dolor`, `resp_exp`, `resp_hem`, `resp_sib` | Detalle: `resp_det` (default: `"NEGADO"`)
  3. **CARDIOVASCULAR**: `cv_palp`, `cv_dolor`, `cv_disn`, `cv_edema`, `cv_sinc`, `cv_clau` | Detalle: `cv_det` (default: `"NEGADO"`)
  4. **GENITOURINARIO**: `gu_disu`, `gu_pola`, `gu_hem`, `gu_sec`, `gu_inc`, `gu_lumb`, `gu_disp` | Detalle: `gu_det` (default: `"NEGADO"`)
  5. **SISTEMA NERVIOSO**: `sn_cef`, `sn_mar`, `sn_ver`, `sn_conv`, `sn_par`, `sn_deb`, `sn_vis` | Detalle: `sn_det` (default: `"NEGADO"`)
  6. **MÚSCULO-ESQUELÉTICO**: `me_mia`, `me_art`, `me_rig`, `me_lim`, `me_con`, `me_dol` | Detalle: `me_det` (default: `"NEGADO"`)
  7. **ENDÓCRINO / METAB.**: `en_poliu`, `en_polid`, `en_polif`, `en_peso`, `en_temp` | Detalle: `en_det` (default: `"NEGADO"`)
  8. **PIEL Y ANEXOS**: `piel_pru`, `piel_eru`, `piel_ulc`, `piel_col`, `piel_cab` | Detalle: `piel_det` (default: `"NEGADO"`)
  9. **HEMATOLÓGICO**: `hem_sang`, `hem_equ`, `hem_pet`, `hem_ade` | Detalle: `hem_det` (default: `"NEGADO"`)

---

### Sección 9: EXPLORACIÓN FÍSICA
- **Encabezado**: `<div className="as-sec" id="sec-9">9. EXPLORACIÓN FÍSICA</div>`
- **Subtítulo**: `<div className="as-sub">SIGNOS VITALES Y SOMATOMETRÍA</div>`
- **Rejilla de Signos Vitales y Somatometría**: `<div className="as-grid as-g4 as-sv">`
  Cada celda utiliza el envoltorio `.as-sv-wrap`:
  ```tsx
  <div className="as-field">
    <label>Peso (kg)</label>
    <div className="as-sv-wrap">
      <input className="as-val" type="text" inputMode="decimal" placeholder="70" ... />
      <span className="as-sv-suffix">kg</span>
    </div>
  </div>
  ```
  1. `peso` (`kg`): Al cambiar, dispara cálculo reactivo de IMC.
  2. `talla` (`cm`): Si el valor es `< 3`, se asume en metros y se multiplica automáticamente por 100 para estandarizar a centímetros.
  3. `imc` (`kg/m²`): **Solo lectura** (`readOnly`, `tabIndex={-1}`, fondo grisáceo `#eef2f7`), calculado como `peso / (tallaM²)`.
  4. `pa` (`mmHg`): Formatea automáticamente con barra (`12080` → `120/80`) e incluye semáforo de alerta.
  5. `fc` (`lpm`): Frecuencia cardíaca.
  6. `fr` (`rpm`): Frecuencia respiratoria.
  7. `temp` (`°C`): Temperatura corporal.
  8. `sato2` (`%`): Saturación de oxígeno.
- **Exploración Física Regional**: `<div className="as-grid">`
  Todas las regiones son `.as-field.as-full` con `AutoExpandTextarea` (`minRows={1}`):
  9. `habitus`: Habitus exterior (default autofill: `"Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno."`)
  10. `ef_piel`: Piel y anexos (default: `"Sin alteraciones"`)
  11. `ef_cabeza`: Cabeza y cuello (default: `"Sin alteraciones"`)
  12. `ef_torax`: Tórax / Pulmones (default: `"Sin alteraciones"`)
  13. `ef_cv`: Cardiovascular (default: `"Sin alteraciones"`)
  14. `ef_abd`: Abdomen (default: `"Sin alteraciones"`)
  15. `ef_gen`: Genitales (default: `"Sin alteraciones"`)
  16. `ef_ext`: Extremidades (default: `"Sin alteraciones"`)
  17. `ef_neuro`: Neurológico (default: `"Sin alteraciones"`)
  18. `ef_columna`: Columna / Músculo-esquelético (default: `"Sin alteraciones"`)

---

### Sección 10: RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS
- **Encabezado**: `<div className="as-sec" id="sec-10">10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</div>`
- **Subtítulo**: `<div className="as-sub">Incluir estudios previos y actuales (fechas y hallazgos relevantes)</div>`
- **Contenedor**: `<div className="as-grid">`
- **Campo**:
  ```tsx
  <div className="as-field as-full">
    <label>Estudios</label>
    <AutoExpandTextarea
      className="as-val"
      name="estudios"
      value={data.estudios || ''}
      onChange={(e) => onChangeField('estudios', e.target.value)}
      minRows={2}
      placeholder="Estudios de laboratorio, gabinete u otros hallazgos"
      readOnly={readOnly}
    />
  </div>
  ```
  *(Autollenado por defecto: `"Ninguno por el momento"` si está vacío)*.

---

### Sección 11: DIAGNÓSTICOS O PROBLEMAS CLÍNICOS
- **Encabezado**: `<div className="as-sec" id="sec-11">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>`
- **Contenedor**: `<div className="as-grid">`
- **Herramienta Interactiva CIE-10/11**:
  Ubicada dentro de un contenedor `.no-print-dx` (oculto en impresión física):
  - Buscador inteligente reactivo en español (`#cie_search`).
  - Pestañas CIE-10 y CIE-11.
  - Lista de selección con diagnósticos ponderados con `⭐` por uso frecuente.
  - Botón `"＋ Agregar seleccionado"` que añade el diagnóstico en tags interactivos y lo concatena en el campo `dx`.
- **Campo Clínico**:
  ```tsx
  <div className="as-field as-full">
    <label>Diagnóstico(s) seleccionados</label>
    <AutoExpandTextarea
      className="as-val"
      name="dx"
      id="dx_textarea"
      value={data.dx || ''}
      onChange={(e) => onChangeField('dx', e.target.value)}
      minRows={2}
      placeholder="Se llenan al agregar de la lista (también puedes escribir libremente)"
      readOnly={readOnly}
    />
  </div>
  ```

---

### Sección 12: PRONÓSTICO
- **Encabezado**: `<div className="as-sec" id="sec-12">12. PRONÓSTICO</div>`
- **Contenedor**: `<div className="as-prognostico-box">`
  ```tsx
  <div className="as-prognostico-box">
    <div className="as-prognostico-title">Pronóstico</div>
    <div className="as-prognostico-opts">
      {(['Bueno', 'Regular', 'Malo', 'Reservado', 'Grave', 'Otro'] as const).map((opt) => (
        <label key={opt}>
          <input
            type="radio"
            name="pronostico"
            value={opt}
            checked={data.pronostico === opt}
            onChange={() => onChangeField('pronostico', opt)}
            disabled={readOnly}
          />
          <span>{opt}</span>
        </label>
      ))}
    </div>
    <input
      type="text"
      className="as-val as-prognostico-fund"
      name="pronostico_fund"
      placeholder="Fundamento del pronóstico"
      value={data.pronostico_fund || ''}
      onChange={(e) => onChangeField('pronostico_fund', e.target.value)}
      readOnly={readOnly}
    />
  </div>
  ```
  *(Autollenado por defecto: `"Bueno"` y `"Según hallazgos clínicos actuales"`)*.

---

### Sección 13: PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA
- **Encabezado**: `<div className="as-sec" id="sec-13">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>`
- **Subtítulo**: `<div className="as-sub">Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control</div>`
- **Contenedor**: `<div className="as-grid">`
- **Campo**:
  ```tsx
  <div className="as-field as-full">
    <label>Plan de manejo</label>
    <AutoExpandTextarea
      className="as-val"
      name="plan"
      value={data.plan || ''}
      onChange={(e) => onChangeField('plan', e.target.value)}
      minRows={3}
      enableMedicalSuggestions
      readOnly={readOnly}
    />
  </div>
  ```
  *(Autollenado por defecto: `"Medidas generales, vigilancia y revaloración"`)*.

---

### Sección 14: MÉDICO TRATANTE Y ESTABLECIMIENTO
- **Encabezado**: `<div className="as-sec" id="sec-14">14. MÉDICO TRATANTE</div>`
- **Contenedor de Firma**: `<div className="as-firma-box">` (grid de 2 columnas con fondo `#EDF3F9`):
  - **Columna 1: DATOS DEL MÉDICO** (`.as-firma-col`):
    - Selector de médico firmante (`med_firmante_id`)
    - Nombre completo (`med_nombre`, por defecto del médico en sesión)
    - Cédula profesional (`med_cedula`)
    - Universidad de egreso (`med_universidad`, opcional)
    - Carácter (`med_caracter`, default: "Médico General")
    - Línea de firma (`med_firma`)
  - **Columna 2: DATOS DEL ESTABLECIMIENTO** (`.as-firma-col`):
    - Fecha y hora de elaboración (`med_fecha`, `datetime-local`)
    - Establecimiento / Consultorio (`med_estab`, default: "Hospital Médica de la Ciudad")
    - Domicilio del establecimiento (`med_dom`, default: "Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.")
    - Sello institucional (`med_sello`, default: "(espacio para sello)")
- **Pie de Página Oficial**:
  ```tsx
  <div className="as-footer">
    <div className="font-bold">Hospital Médica de la Ciudad</div>
    <div>Dirección: Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C. · Teléfono: 686 552 5220</div>
    <div className="text-[9px] text-slate-500 mt-1">Documento Médico Confidencial sujeto a NOM-004-SSA3-2012 y NOM-024-SSA3-2012</div>
  </div>
  ```

---

## 6. Especificación CSS Canónica para `src/index.css`

Para garantizar total conformidad con las reglas de `GEMINI.md` y unificar los estilos de AcheSwift en la aplicación, se definen las siguientes reglas en `src/index.css`:

```css
/* ==========================================================================
   ACHESWIFT HISTORIA CLÍNICA NATIVA — REGLAS CANÓNICAS (.as-*)
   ========================================================================== */

/* Valor / Input uniforme de campo AcheSwift */
.as-doc .as-field .as-val {
  border: none;
  background: #ffffff;
  padding: 4px 6px;
  font-size: 12.5px;
  font-family: inherit;
  width: 100%;
  outline: none;
  resize: none;
  color: #0f172a;
  line-height: 1.35;
  box-sizing: border-box;
}

.as-doc .as-field .as-val:focus {
  background: #e8f1fa;
}

/* Envoltorio de Signos Vitales y Somatometría con sufijo */
.as-doc .as-sv-wrap {
  display: flex;
  align-items: center;
  position: relative;
  width: 100%;
}

.as-doc .as-sv-wrap .as-val {
  padding-right: 36px;
}

.as-doc .as-sv-suffix {
  position: absolute;
  right: 6px;
  font-size: 10px;
  font-weight: 700;
  color: #64748b;
  pointer-events: none;
  text-transform: none;
}

/* Insignia de paciente masculino en Gineco-Obstetricia */
.as-doc .as-go-na-badge {
  display: inline-block;
  margin-left: 10px;
  padding: 2px 8px;
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fde68a;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  text-transform: none;
  vertical-align: middle;
}

/* Fila de Aparatos y Sistemas (.as-row-sys) */
.as-doc .as-row-sys {
  display: grid;
  grid-template-columns: 160px 1fr;
  border: 1px solid #1F4E79;
  border-top: none;
}

.as-doc .as-sys-lab {
  background: #D6E3F0;
  font-weight: 700;
  font-size: 10px;
  padding: 6px 8px;
  display: flex;
  align-items: center;
  border-right: 1px solid #bcd;
  color: #1a3a5c;
  text-transform: uppercase;
}

.as-doc .as-sys-cont {
  background: #F3F8FC;
  padding: 4px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.as-doc .as-sys-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  font-size: 11px;
  color: #334155;
  padding-bottom: 2px;
  border-bottom: 1px dashed #cbd5e1;
}

.as-doc .as-sys-checks label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.as-doc .as-sys-textarea {
  background: transparent !important;
  font-size: 12px;
  min-height: 22px;
  padding: 2px 0;
}

/* Cuadro de Pronóstico (.as-prognostico-box) */
.as-doc .as-prognostico-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 1px solid #1F4E79;
  border-top: none;
  padding: 8px 12px;
  background: #ffffff;
}

.as-doc .as-prognostico-title {
  font-weight: 700;
  color: #1a3a5c;
  font-size: 11px;
  text-transform: uppercase;
}

.as-doc .as-prognostico-opts {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  font-size: 12px;
}

.as-doc .as-prognostico-opts label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

/* Cuadro de Firma y Establecimiento (.as-firma-box) */
.as-doc .as-firma-box {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  border: 1px solid #1F4E79;
  border-top: none;
  padding: 12px;
  background: #EDF3F9;
}

.as-doc .as-firma-col h4 {
  color: #1F4E79;
  font-size: 11px;
  font-weight: 800;
  margin-bottom: 8px;
  border-bottom: 1.5px solid #cbd5e1;
  padding-bottom: 3px;
  text-transform: uppercase;
}

.as-doc .as-firma-col label {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  color: #334155;
  margin-top: 4px;
  margin-bottom: 2px;
  text-transform: uppercase;
}

.as-doc .as-firma-col input,
.as-doc .as-firma-col select {
  width: 100%;
  border: 1px solid #cbd5e1;
  padding: 4px 6px;
  font-size: 12px;
  border-radius: 4px;
  background: #ffffff;
  outline: none;
}

/* Adaptabilidad Responsiva para dispositivos móviles */
@media (max-width: 768px) {
  .as-doc .as-row-sys {
    grid-template-columns: 1fr;
  }
  .as-doc .as-sys-lab {
    border-right: none;
    border-bottom: 1px solid #bcd;
  }
  .as-doc .as-firma-box {
    grid-template-columns: 1fr;
  }
}

/* Reglas de Impresión Física (@media print) */
@media print {
  .no-print,
  .no-print-dx,
  .toolbar,
  button:not(.keep-print) {
    display: none !important;
  }

  .as-sec,
  .as-sub,
  .as-row-sys,
  .as-firma-box,
  .as-prognostico-box {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .as-doc textarea,
  #print-area textarea {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    white-space: pre-wrap !important;
    resize: none !important;
  }
}
```

---

## 7. Plan de Implementación para el Agente Implementador

1. **Paso 1: Crear `src/components/common/AutoExpandTextarea.tsx`**
   - Implementar el componente con `useLayoutEffect`, ajuste reactivo de `scrollHeight`, `minRows`, `maxRows` y soporte de sugerencias médicas opcionales.
2. **Paso 2: Crear el directorio `src/components/clinical/historia-clinica/`**
   - `types.ts`: Tipos completos de los 184 campos (`AcheSwiftHistoriaClinicaData`) y props.
   - `useHistoriaClinicaState.ts`: Lógica reactiva de autollenado negativo, cálculo de edad e IMC, formateador de PA y bloqueo de género.
   - `AcheField.tsx`: Renderizador común de campos `.as-field` con `.as-val`.
   - Secciones `Section01Identificacion.tsx` a `Section14Firma.tsx`.
   - `index.ts`: Barrel export limpio.
3. **Paso 3: Crear `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`**
   - Ensamblar las 14 secciones dentro de `<div className="as-doc hc-sheet w-full">`.
   - Conectar los eventos `onChangeNota` y `onSavePatient`.
4. **Paso 4: Actualizar `src/index.css`**
   - Añadir las clases canónicas especificadas en la sección 6.
5. **Paso 5: Integración en `HistoriaClinicaSuite.tsx`**
   - Sustituir `<AcheSwiftIframe>` por:
     ```tsx
     <LetterSheetCanvas id="print-area">
       <AcheSwiftHistoriaClinicaSheet
         patient={patient}
         nota={nota}
         onChangeNota={setNota}
         readOnly={fieldsLocked}
         onAutorellenarNeg={handleAutorellenarNegativo}
       />
     </LetterSheetCanvas>
     ```
6. **Paso 6: Verificación de Integridad de Compilación**
   - Ejecutar `npx tsc -b` para garantizar cero errores de TypeScript y verificar build con `npm run build`.
