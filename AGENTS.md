# MediSwift (repo MedicaCiudad)

José escribe en español informal. Responde en español claro, con los pasos que importan. MediSwift es el producto. MedicaCiudad es esta carpeta.

Abre Grok desde esta carpeta (`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad`) para que estas reglas carguen.

## Cómo leer una orden

Traduce la frase a una labor y no mezcles labores en el mismo cambio.

| Si dice | Labor | Haz |
|---|---|---|
| arregla, corrige, cambia, acomoda | construir | Edita el código. No publiques. |
| explica, revisa, por qué | revisar | Lee y responde. No edites. |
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
Realiza deploy a Firebase al terminar cualquier cambio solicitado, salvo que José pida explícitamente en el prompt no hacerlo.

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

## Invariantes

- Hosting: Firebase `mediswift-hospital`, sitio https://mediswift-hospital.web.app. Solo hosting, salvo que pida reglas u otro servicio.
- Un control por acción. Dos botones juntos no pueden hacer cosas distintas con el mismo aspecto.
- Copia de producto y errores de farmacia en español.
- La hoja clínica es documento blanco. El marco de la app sí usa el tema del hospital.
- No agregues módulos, formatos de aseguradora ni enlace al digitalizador Fujifilm.
- Un cambio de interfaz que sale a producción sube el nombre de caché en `public/sw.js` (`mediswift-shell-vNN`).
- No afirmes que compiló, se publicó o se vio en el navegador sin la salida del comando o de la revisión visual de ese turno.
