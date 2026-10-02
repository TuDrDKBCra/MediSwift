---
name: visor-his
description: >
  Inspección visual de MediSwift como HIS/EMR. Recorre pantallas con
  browser-use, detecta botones duplicados y acomoda el marco para que
  coincida con la estructura clínica que ya existe.
---

# Visor HIS de MediSwift

Labor: **apariencia**. Inspecciona en el navegador. Edita el marco.
No publiques. No cambies la hoja clínica a color.

## Cómo inspeccionar

1. Usa `/browser-use` (`browser_exec` + `browser_screenshot`).
2. Reusa la pestaña de `https://mediswift-hospital.web.app` si ya está abierta.
3. Captura, lee, recorre como usuario (clic, no solo foto).
4. Revisa escritorio (~1280+) y teléfono (~390).
5. Anota duplicados, contraste, jerarquía y desorden antes de editar.

## Referencia visual: PHEDS y ECE (IMSS)

MediSwift se vende a hospitales mexicanos. El marco se lee como la
Plataforma de Hospitalización (PHEDS) y el Expediente Clínico Electrónico
(ECE) del IMSS, sobre los módulos que ya existen:

- Menú izquierdo con nombre de módulo (Triage, Urgencias, Hospital, Reportes).
- Identificación primero: nombre, folio, edad, sexo, alergias.
- Lista de espera con tiempos de atención y un Atender.
- Un Grabar / Guardar. Formularios sin botones sobre la hoja.
- Alergia en rojo solo si es alergia real. “Negadas” no es alerta.
- El menú de módulo abre la lista de ese módulo, no deja el expediente abierto.
- Sin paleta IMSS (verde institucional). El color es el que guardó el hospital.

## Mapa HIS/EMR → MediSwift (no agregar módulos)

| Modelo universal | En MediSwift |
|---|---|
| Worklist / census | Inicio (itinerario + agenda del día) |
| ADT (admisión, alta, traslado) | Admisión / Triage + estado en PatientBanner |
| MPI (padron de pacientes) | Pacientes |
| Chart / EMR | Expediente: banner + pestañas HIS + hoja blanca |
| CPOE / órdenes | Receta, laboratorio e imagenología del expediente |
| Pharmacy / MAR | Farmacia |
| Materials / purchasing | Compras y Proveedores |
| LIS | Laboratorio |
| RIS / PACS | Imagenología |
| OR schedule | Agenda Quirúrgica |
| Revenue / insurance | Seguros: Cobranza, Informes, Tarifario |
| Comms | Comunicación (menú de cuenta) |
| Analytics | Reportes (menú de cuenta) |
| Admin / identity | Usuarios, Apariencia, Configuración |

## Reglas de acomodo

- Un control por acción en la misma zona. Si dos botones hacen lo mismo, queda uno.
- Si dos botones se ven iguales y hacen cosas distintas, cambia aspecto o texto.
- Acciones primarias (Guardar, Atender, Despachar) se distinguen de las secundarias.
- El marco usa el tema del hospital. La hoja (`.as-*`, `LetterSheetCanvas`) queda blanca.
- No inventes paleta, módulos, formatos de aseguradora ni enlace Fujifilm.
- Copia en español, tono de hospital, no de app de consumo.
