# MediSwift (repo MedicaCiudad)

José escribe en español informal. Responde en español claro, con los pasos que importan. MediSwift es el producto. MedicaCiudad es esta carpeta.

Abre Antigravity desde esta carpeta (`C:\Users\Jose\Desktop\Proyectos\MediSwift`) para que estas reglas carguen. AcheSwift vive aparte en `C:\Users\Jose\OneDrive\Desktop\ache-swift\`.

## Regla Maestra: "Swifts" / "Los Swifts" / "Swift" y Prioridad AcheSwift-First
- **Término Unificado**: Cuando José mencione "swifts", "los swifts" o "swift", se refiere estrictamente a **ambos programas de manera unificada (MediSwift y AcheSwift)** para cualquier edición en lo que compartan o tengan en común.
- **Prioridad AcheSwift-First**: Todo cambio en diseño, estructura, plantillas o funciones de la historia clínica se prioriza y ejecuta **inicialmente en AcheSwift** (directorio principal `c:\Users\Jose\OneDrive\Desktop\ache-swift\` y réplica `public/ache-swift/`).
- **Adaptación a MediSwift**: Una vez validado en AcheSwift, el cambio se adapta e integra fielmente en MediSwift (`src/components/clinical/`, etc.), manteniendo paridad absoluta.
- **AcheSwift como Interfaz Principal**: AcheSwift es la interfaz maestra para el diseño, estructura, maquetación y funciones del expediente clínico.
- **Paridad y Despliegue Dual con AcheSwift Independiente (`ache-swift.web.app`)**: Los mismos cambios aplicados a AcheSwift dentro de MediSwift deben existir siempre en AcheSwift independiente (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`). Al desplegar o finalizar una tarea que involucre AcheSwift, se DEBE publicar en ambos hosting de Firebase:
  1. `mediswift-hospital` (https://mediswift-hospital.web.app)
  2. `ache-swift` (https://ache-swift.web.app) ejecutando `npx firebase deploy --only hosting` en `c:\Users\Jose\OneDrive\Desktop\ache-swift\`.
- **Sincronización Bidireccional Total de Pacientes e Historia Clínica (Regla Inquebrantable)**:
  1. **Paridad Absoluta**: Todo paciente registrado o admitido en MediSwift o Ache-Swift DEBE aparecer de inmediato en el otro sistema con los mismos datos.
  2. **Historia Clínica 1:1**: Toda nota, antecedente, signo vital o receta se refleja bidireccionalmente sin pérdida de datos (`acheSwiftSyncService.ts`, Firestore `patients` / `hc_pacientes_global` y `BroadcastChannel`).
  3. **Ciclo de Vida y Papelera**: La anulación lógica (envío a papelera) y restauración se sincronizan de forma inmediata entre ambas plataformas.

## Cómo leer una orden

Traduce la frase a una labor y no mezcles labores en el mismo cambio.

| Si dice | Labor | Haz |
|---|---|---|
| arregla, corrige, cambia, acomoda | construir | Edita el código y publica al terminar (ver Regla de publicación). |
| explica, revisa, por qué | revisar | Lee y responde. No edites ni publiques. |
| publica, sube, deploy, ya quedó | publicar | Sigue la skill `deploy-seguro`. |
| farmacia, stock, despacho, medicamento | farmacia | Ids de `meds` sin barras. El motivo del bloqueo en español y con la causa real. |
| hoja, nota, expediente, formato | clínica | La hoja clínica se queda blanca. |
| Alta, cola, espera, ambulatorio, hospitalizado, ya atendidos | flujo | Banner, cola y estados. No toques la hoja blanca. |
| ache-swift, motivo sucio, signos que cruzan, rev | sync | Merge AcheSwift ↔ MediSwift sin iframe (Medi-Ache Swift: requiere autorización previa). |
| aseguradora, Qualitas, informe, póliza, tarifario | seguros | Cobranza, informes y tarifario que ya existen. |
| pon a todos, folio en la nube, Firestore | datos | Script puntual. Nunca Alta masiva salvo lista dictada. |
| colores, apariencia, logo, nombre del hospital | apariencia | Usa lo que el administrador ya guardó. No inventes paleta ni módulos. |
| se ve, acomoda botones, estética, visor | apariencia | El visor recorre con browser-use. Un control por acción. HIS/EMR sobre lo que ya existe. |

Si el mensaje mezcla dos labores, haz la primera y di cuál queda pendiente.
**Regla de publicación:** Siempre publica (deploy a Firebase con la skill `deploy-seguro`) al terminar cualquier cambio de código, salvo que José diga explícitamente que no. Esta regla manda sobre cualquier otra que sugiera lo contrario. Para tareas de solo revisar o explicar no hay nada que publicar.

## Agentes

Un agente por labor. El chat principal rutea; no lances dos a la vez.

| Labor | Agente |
|---|---|
| clínica | `mediswift-clinica` |
| flujo | `mediswift-flujo` |
| sync | `Medi-Ache Swift` (`mediswift-sync`) |
| seguros | `mediswift-seguros` |
| farmacia | `mediswift-farmacia` |
| datos | `mediswift-datos` |
| apariencia | `mediswift-visor` |
| revisar | `mediswift-revisar` |
| publicar | `mediswift-publicar` |

- Hosting Dual: Firebase `mediswift-hospital` (https://mediswift-hospital.web.app) y Firebase `ache-swift` (https://ache-swift.web.app). Todo cambio en AcheSwift se despliega en ambos sitios. Solo hosting, salvo que pida reglas u otro servicio.
- Marca MediSwift por defecto: El nombre y branding en ejemplos, consolas y demos es siempre **MediSwift**. No usar por defecto Médica de la Ciudad salvo petición explícita.
- Integración de logos sin cajas (Zero-Box Policy): Prohibido poner fondos blancos o píldoras artificiales a los logotipos. La adaptación de contraste se hace en los trazos o con degradados ambientales de fondo en la app.
- Aprobación visual previa: En decisiones estéticas o de marca, presentar primero un laboratorio visual interactivo a José antes de tocar código final o desplegar.
- Prohibición de emojis en botones (Zero-Emoji in Buttons Policy): Queda estrictamente prohibido incluir emojis en botones y controles interactivos. Usar únicamente iconos vectoriales (Lucide/SVG) como guías visuales profesionales, a menos de que José lo solicite explícitamente en el prompt.
- Un control por acción. Dos botones juntos no pueden hacer cosas distintas con el mismo aspecto.
- Copia de producto y errores de farmacia en español.
- La hoja clínica es documento blanco. El marco de la app sí usa el tema del hospital.
- No agregues módulos, formatos de aseguradora ni enlace al digitalizador Fujifilm.
- Un cambio de interfaz que sale a producción sube el nombre de caché en `public/sw.js` (`mediswift-shell-vNN`).
- No afirmes que compiló, se publicó o se vio en el navegador sin la salida del comando o de la revisión visual de ese turno.
- Rutas dinámicas en scripts: El repositorio físico es `MediSwift` (con enlace compatible `MedicaCiudad`). En scripts Node (`scripts/*.mjs`), usa siempre `fileURLToPath(import.meta.url)` en lugar de rutas absolutas fijas.
- Cero parpadeo de marca o pacientes (0.00 ms): Ni al cargar ni al cambiar de clínica puede mostrarse por un solo frame el logo genérico ni pacientes de otra clínica/colección.
- Impresión global unificada: Todo botón de Imprimir/Descargar en ambos Swifts abre el formato oficial de portada (`openAsDocWin` / `AS_PRINT_CSS`), salvo los PDFs nativos de aseguradoras (Quálitas/Chubb).
- Despliegue Firebase en Windows/Node 24+: Ejecutar siempre con `$env:NODE_OPTIONS="--dns-result-order=ipv4first"` para evitar timeouts IPv6.
- Commit y push obligatorio al remoto: Al finalizar cambios y hacer commit, ejecutar siempre `git push` al repositorio remoto (`origin`) en ambos repositorios que tengan cambios (MediSwift y AcheSwift), usando `-c http.sslBackend=openssl` si Git en Windows falla por Schannel con el proxy local.
