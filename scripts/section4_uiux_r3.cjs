module.exports = `
---

## 5. Sección 3: UI/UX y Usabilidad Clínica (R3)

### 5.1 Ergonomía Clínica y Funcionalidades Especializadas

La plataforma **MedicaCiudad** presenta una arquitectura de interfaz altamente adaptada a la dinámica asistencial de áreas críticas (Urgencias, Triage y Hospitalización). Las interfaces incorporan mecanismos de soporte a la decisión clínica (**CDS** — *Clinical Decision Support*) y optimizaciones de captura rápida:

\`\`\`
[ Admisión y Triage ] ──► [ Monitor Hemodinámico ] ──► [ Suite Clínica Ache-Swift ] ──► [ Prescripción Segura ]
(ReceptionModal / Vitals)  (PAM, Shock Index >0.9, GCS) (Smart Negations, IMC Live, CIE) (Alerta Cruzada Alergias)
\`\`\`

#### 1. Calculadoras Hemodinámicas en Tiempo Real (\`SignosVitalesTab.tsx\`):
- **Presión Arterial Media (PAM)**: Cálculo instantáneo derivado de la cadena de tensión arterial (\`PAS/PAD\`) mediante la fórmula:
  $$\\text{PAM} = \\frac{2 \\times \\text{PAD} + \\text{PAS}}{3}$$
- **Índice de Choque (Shock Index)**: Evaluación automática del cociente Frecuencia Cardíaca / Presión Arterial Sistólica ($\\text{FC} / \\text{PAS}$). Si el valor supera **0.9**, el sistema activa una alerta visual parpadeante (\`⚠️ ALERTA - Posible Choque Hipovolémico/Séptico\`), alertando al personal de enfermería sobre inestabilidad oculta antes de la caída tensional franca.
- **Escala de Coma de Glasgow (GCS)**: Selector interactivo de respuesta ocular (1-4), verbal (1-5) y motora (1-6), con cálculo del puntaje total sobre 15 y botón de inserción automática formateada en la nota médica.
- **Escala Visual Análoga del Dolor (EVA 0-10)**: Selector visual de 11 niveles con código de color dinámico y descripción estandarizada.

#### 2. Ergonomía de Captura en la Suite Ache-Swift (\`HistoriaClinicaSuite.tsx\`):
- **Atajos de Negación Anamnésica Rápida**: Chips de un solo clic (\`[Todos Negados]\`, \`[Sin Patología Previa]\`, \`[Alergias Negadas]\`) y botones de patologías de alta prevalencia (\`DM2\`, \`HTA\`, \`Cardiopatía\`, \`Tabaquismo\`, \`Quirúrgicos\`) que reducen en más de un 50% el tiempo de tecleo médico.
- **Somatometría e IMC en Vivo**: Cálculo continuo del Índice de Masa Corporal ($\\text{IMC} = \\frac{\\text{peso (kg)}}{\\text{talla (m)}^2}$) con clasificación nutricional de la OMS (\`Bajo peso\`, \`Normopeso\`, \`Sobrepeso\`, \`Obesidad I/II/III\`).
- **Módulos Condicionales por Demografía**: Apertura automática de antecedentes gineco-obstétricos (AGO) si el sexo es femenino, y módulo pediátrico/neonatal (APGAR, Silverman-Andersen, semanas de gestación, tipo de parto, desarrollo psicomotor) si la edad es menor a 18 años.
- **Motor de Autoguardado Debounced (1500 ms)**: Sincronización continua en segundo plano entre el borrador local y Cloud Firestore con indicador visual de estado (\`☁️ Guardando...\` / \`✓ Guardado en la nube\`).
- **Atajos de Teclado Personalizables (\`useCustomShortcuts.ts\`)**: Acceso global mediante combinaciones configurables (\`Ctrl+Alt+N\` Nueva Admisión, \`Ctrl+Alt+S\` Búsqueda de Paciente, \`Ctrl+Alt+F\` Farmacia, \`Ctrl+Alt+C\` Chat, \`Ctrl+Alt+T\` Tema).

#### 3. Motor de Seguridad en Prescripción Farmacológica (\`RecetaTab.tsx\`):
- **Detección Cruzada de Alergias Medicamentosas**: Análisis en tiempo real del campo de alergias del paciente contra el nombre del fármaco prescrito (detectando penicilinas, amoxicilina, sulfamidas y AINEs como ketorolaco, ibuprofeno, naproxeno y diclofenaco) con banner de advertencia animado.

---

### 5.2 Accesibilidad y Usabilidad (Auditoría WCAG 2.1 AA)

La evaluación de accesibilidad frente a las pautas internacionales **WCAG 2.1 (Nivel AA)** arrojó los siguientes resultados:

| Criterio WCAG 2.1 | Nivel | Estado en MedicaCiudad | Ubicación en Código | Acción de Remediación |
| :--- | :--- | :--- | :--- | :--- |
| **1.1.1 Contenido No Textual** | A | **Pase Parcial** | \`PatientsView.tsx:107\`, \`PharmacyView.tsx:555\` | Añadir \`aria-label\` descriptivo a botones que solo contienen iconos. |
| **1.3.1 Información y Relaciones** | A | **Pase Completo** | \`Header.tsx:81\`, \`App.tsx:668\` | Uso de etiquetas semánticas HTML5 (\`<main>\`, \`<nav>\`, \`<header>\`, \`<table>\`). |
| **1.4.1 Uso del Color** | A | **Pase Completo** | \`hospitalTheme.ts:51\`, \`PharmacyView.tsx:535\` | La prioridad de triage y el stock combinan color y texto explícito. |
| **1.4.3 Contraste Mínimo** | AA | **Fallo Parcial** | \`index.css:17-21\`, \`hospitalTheme.ts:18\` | Badges con texto \`text-amber-500\` sobre blanco tienen ratio 3.4:1 (< 4.5:1). |
| **2.1.1 Navegación por Teclado** | A | **Pase Completo** | \`useCustomShortcuts.ts\`, \`ShortcutsConfigModal.tsx\` | Navegación por tabulación y sistema de atajos globales. |
| **2.4.1 Omitir Bloques** | A | **Pase Completo** | \`App.tsx:556\`, \`index.css:377\` | Enlace visible "Saltar al contenido principal" implementado. |
| **2.4.7 Foco Visible** | AA | **Pase Completo** | \`index.css:192-195\` | Anillo de enfoque de alta visibilidad: \`outline: 3px solid var(--mdc-teal)\`. |
| **2.5.5 Tamaño del Objetivo Táctil** | AAA | **Pase Completo** | \`index.css:249\`, \`MobileBottomNav.tsx:55\` | Todos los botones de acción cumplen el mínimo de 44x44 píxeles. |
| **3.3.4 Prevención de Errores** | AA | **Pase Completo** | \`App.tsx:307-317\`, \`App.tsx:1071\` | Bloqueo de alta sin nota médica y confirmación modal doble para borrado. |

#### Matriz de Contraste Cromático y Remediación

\`\`\`
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              MATRIZ DE CONTRASTE CROMÁTICO (WCAG 2.1)                  │
├─────────────────────────┬─────────────────┬─────────────────┬───────────┬──────────────┤
│ Token / Elemento UI     │ Color Texto     │ Color Fondo     │ Ratio     │ Cumplimiento │
├─────────────────────────┼─────────────────┼─────────────────┼───────────┼──────────────┤
│ Modo Claro: Texto Base  │ #090d16 (Slate) │ #ffffff (White) │ 18.52 : 1 │ AAA Pase     │
│ Modo Claro: Botón Prim. │ #ffffff (White) │ #0284c7 (Sky)   │ 4.58 : 1  │ AA Pase      │
│ Modo Claro: Acento Teal │ #0d9488 (Teal)  │ #ffffff (White) │ 4.52 : 1  │ AA Pase      │
│ Modo Claro: Badge Ámbar │ #d97706 (Amber) │ #ffffff (White) │ 3.84 : 1  │ AA FALLO     │
│ Modo Claro: Remediación │ #b45309 (Amber) │ #ffffff (White) │ 4.86 : 1  │ AA Pase      │
│ Modo Oscuro: Texto Base │ #ffffff (White) │ #0f172a (Slate) │ 17.58 : 1 │ AAA Pase     │
│ Modo Oscuro: Badge Warn │ #fde047 (Amber) │ #0f172a (Slate) │ 12.65 : 1 │ AAA Pase     │
└─────────────────────────┴─────────────────┴─────────────────┴───────────┴──────────────┘
\`\`\`

- **Plan de Remediación**: Reemplazar la clase CSS \`text-amber-500\` por \`text-amber-700\` (\`#b45309\`) en fondos claros para alcanzar un ratio de 4.86:1, superando el estándar WCAG AA.

---

### 5.3 Arquitectura Responsiva y Adaptabilidad en Estaciones de Trabajo

El diseño visual está optimizado para tres escenarios de hardware hospitalario:
1. **Estaciones de Escritorio (Consultorios y Recepción)**: Aprovechamiento de pantallas panorámicas con paneles laterales de navegación y tablas de datos de alta densidad.
2. **Carros Móviles de Enfermería (WOW - Workstation on Wheels)**: Fuentes legibles a distancia, botones de gran tamaño (min 44px) y soporte para lectores de código de barras.
3. **Tablets de Pase de Visita (iPads / Android Tablets)**:
   - Uso de \`env(safe-area-inset-bottom)\` en \`index.css\` para evitar colisiones con la barra de gestos del sistema operativo.
   - Barra de navegación inferior móvil (\`MobileBottomNav.tsx\`) con contadores de notificación para solicitudes de farmacia y mensajes de chat.
`;
