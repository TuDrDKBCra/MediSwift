# Mandamientos de MediSwift (Médica de la Ciudad)

Este archivo contiene las reglas globales e inquebrantables del proyecto MediSwift. Al trabajar en este repositorio, DEBES seguir estas reglas rigurosamente.


## 0. Término Unificado "Swifts" y Prioridad AcheSwift-First
- **Término "Swifts" / "Los Swifts" / "Swift"**: Hace referencia unificada a **ambos programas (MediSwift y AcheSwift)** para todas las ediciones sobre elementos, lógicas o componentes compartidos.
- **AcheSwift-First**: AcheSwift es la interfaz principal para el diseño, estructura y funciones de la historia clínica. Todo cambio se prioriza e implementa primero en AcheSwift y después se adapta a MediSwift.
- **Paridad Total con AcheSwift Independiente (`ache-swift.web.app`)**: Los cambios de AcheSwift dentro de MediSwift deben replicarse fielmente en AcheSwift independiente (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`) y desplegarse a `ache-swift.web.app`.
- **Sincronización Bidireccional Total (MediSwift ↔ AcheSwift)**: Todo paciente nuevo creado en MediSwift o Ache-Swift DEBE aparecer inmediatamente en la otra aplicación con exactamente los mismos datos en el mismo formato de historia clínica en el que se tenga en Ache-Swift, sincronizando cambios de datos en tiempo real tanto en formato como en el contenido de la propia historia clínica según al paciente que corresponda. La historia clínica y notas médicas deben estar 1:1 en ambas plataformas, sincronizando también anulación a papelera y restauración. No deben de estar mezcladas con otros pacientes ni rellenar campos vacíos con datos de otros pacientes.

## 1. Diseño de Interfaz (UI), Branding y AcheSwift
- **Marca Oficial por Defecto**: La marca y producto maestro es **MediSwift** / **MediSwift Clinical Platform**. Nunca usar por defecto el nombre "Hospital Médica de la Ciudad" en ejemplos, consolas o maquetas a menos que José lo pida explícitamente.
- **Integración de Logotipos (Zero-Box Policy)**: PROHIBIDO poner cajas, tarjetas o píldoras blancas artificiales a los logotipos. Deben ser 100% transparentes, adaptando el color de sus letras o mediante degradados sutiles en el fondo de la barra de la app (ambient glow).
- **Validación Visual Previa**: En decisiones estéticas o de marca, presentar primero un laboratorio interactivo antes de publicar cambios finales.
- **Documentos Médicos**: Todo componente que represente un documento oficial (Nota de evolución, Historia Clínica, Recetas) DEBE renderizarse simulando una hoja blanca de impresión. Usa SIEMPRE el contenedor LetterSheetCanvas y aplica fielmente las clases CSS nativas de AcheSwift: .as-doc, .as-header, .as-sec, .as-grid, .as-field, .as-val.
- **Prohibición de Emojis en Botones (Zero-Emoji Button Policy)**: PROHIBIDO poner emojis (Unicode) dentro de botones o controles de acción. Usar exclusivamente iconos vectoriales (Lucide React / SVG). Los emojis solo se permiten si José lo pide explícitamente.
- **Interfaz General**: Para menús, barras laterales, paneles administrativos y modales, utiliza Tailwind CSS apoyándote estrictamente en las variables del tema de la aplicación (ej. theme.panel, theme.text, theme.muted, theme.border). No uses las clases de AcheSwift fuera del área del expediente.

## 2. Flujo de Admisión y Hospitalización
- Por defecto, todos los pacientes y expedientes heredados son de tipo **Ambulatorio** (sAmbulatorio: true, stado: 'Ambulatorio') y se abrirá una ventana emergente nativa dentro de la misma app al momento de registrar a otro paciente con previa pregunta para asegurar si ya se fue o si deseo dejar al paciente anterior guardado si he comenzado con un registro de paciente diferente.
- La interfaz NUNCA debe preguntar si es ambulatorio, sino usar la opción inversa: **"Se quedará hospitalizado"**.

## 3. Normativa Legal (NOM-004 y NOM-024)
- **Rastreo y Huellas (Audit Trail)**: Todo cambio, edición o borrado de un documento clínico DEBE quedar registrado en la bitácora del paciente con el nombre del usuario y la fecha. 
- **Inmutabilidad Relativa**: Un documento clínico solo puede ser modificado (editado) en una ventana de gracia temporal (ej. 30 minutos). Fuera de ese tiempo, no se puede alterar su contenido para cumplir con las Normas Oficiales Mexicanas.
- **Borrado Lógico (Soft Delete)**: Los documentos médicos nunca se borran por completo de la base de datos (hard delete), sino que se marcan como inactivos, conservando quién y cuándo los eliminó.

## 4. Despliegues y Control de Versiones
- **Despliegue al finalizar**: Realizar deploy a Firebase Hosting al terminar cualquier cambio solicitado, salvo que José pida explícitamente en el prompt no hacerlo. Si el cambio incluye AcheSwift, desplegar tanto en mediswift-hospital (https://mediswift-hospital.web.app) como en ache-swift (AcheSwift independiente: https://ache-swift.web.app).
- Nunca despliegues cambios directamente sin verificar primero TypeScript (tsc -b), errores de linter y guardar en Git.
- **Push obligatorio al remoto**: Todo commit en MediSwift y AcheSwift DEBE subirse de inmediato al repositorio remoto (`git push` a `origin`), salvo que José indique lo contrario.
- Para realizar despliegues, usa la habilidad deploy-seguro.

## 5. Cero Parpadeo (Zero-Millisecond Flash) y Aislamiento Estricto por Clínica
- **Cero Flash de Marca (0.00 ms)**: Prohibido hardcodear `/mediswift-logo.png` o `/mediswift-logo-white.png` en `index.html` o pantallas de carga antes de resolver síncronamente el snapshot del hospital activo (`mediswift_boot_branding_v1` / `ache_swift_boot_branding_v1`). Si una clínica personalizada aún no confirma su logo, el contenedor permanece transparente (nunca muestra otra marca).
- **Cero Fuga de Pacientes en Carga o Cambio de Clínica (P0)**: Ningún hook de datos (`usePatients`, `useMedStock`, `usePharmacyRequests`, etc.) puede suscribirse ni retornar registros hasta que `useAuth` haya validado perfil + `tenantId` (`verifiedUser`) y el estado en memoria coincida síncronamente en el render (`scopedState.uid === user.uid && scopedState.tenantId === activeTenantId`).
- **Sesión Aislada por Pestaña/Estación**: La clínica activa por sesión se resuelve con prioridad `?tenant=|?clinic=` -> `sessionStorage` -> `localStorage` -> `'mediswift-flagship'`. Prohibido que `lastActiveId` o `activeId` remoto en Firestore cambie silenciosamente la clínica de una sesión ya abierta.
- **Formato Único Global de Impresión**: Todo botón de Imprimir / Descargar usa el estándar `openAsDocWin` / `AS_PRINT_CSS` (barra superior `#0f172a` con insignia `Documento Oficial` y hoja blanca Carta), respetando intactos los llenadores PDF oficiales de aseguradoras (Quálitas, Chubb) y sin cambiar arquitecturas de formato al tener el pop-up de impresión.
- **Diseño Vectorial Plano y Pureza de Copia**: Prohibido añadir sombras, degradados, texturas o efectos 3D no solicitados en logotipos/isotipos. Prohibido ESTRICTAMENTE incluir vocabulario interno del prompt o insignias normativas (`NOM-004`) no pedidas en la UI.
