# Checklist de regresión — Ache-Swift (Oferta E)

Usar **después de cada deploy** o cambio grande en el consultorio.  
Objetivo: no romper el flujo real de atención.

URL producción: https://ache-swift.web.app

---

## 0. Automático en el navegador (recomendado primero)

1. Abrir la app (hard refresh si hace falta: `Ctrl+Shift+R`).
2. **Configuración → Calidad (Oferta E) → Ejecutar todo**.
3. Anotar: `pass / warn / fail`.
4. **Criterio de salida:** `fail = 0`. Los `warn` se revisan; no bloquean si son de red/PC lenta.

Alternativa: paleta **Ctrl+K** → “Suite de calidad”.

---

## 1. Navegación y shell (2 min)

| # | Paso | OK |
|---|------|----|
| 1.1 | Pestaña **Pacientes**: se ve el listado / historial | ☐ |
| 1.2 | **Historia clínica**: área de documento | ☐ |
| 1.3 | **Recepción**: panel de cola/recepción | ☐ |
| 1.4 | **Configuración**: tarjetas (incl. Calidad) | ☐ |
| 1.5 | **Ctrl+K**: paleta abre, Esc cierra | ☐ |
| 1.6 | Atajos Alt+1–4 (o los asignados) cambian vista | ☐ |

---

## 2. Flujo de consulta (núcleo P0/P1)

| # | Paso | OK |
|---|------|----|
| 2.1 | **Nueva HC** / documento nuevo se abre sin error | ☐ |
| 2.2 | Rellenar nombre + un campo clínico y **Guardar** (feedback visible) | ☐ |
| 2.3 | En listado: paciente aparece / se actualiza | ☐ |
| 2.4 | Abrir expediente previo: datos se cargan | ☐ |
| 2.5 | Si hay previa: se ve indicador / texto de **previa atención** | ☐ |
| 2.6 | **Nueva atención mismo paciente**: ficha conservada, doc nuevo | ☐ |
| 2.7 | **Mejorar redacción** (discreto): preview → Aceptar / Descartar | ☐ |
| 2.8 | **Informe** (toolbar): modal de vista previa (no pestaña suelta) | ☐ |
| 2.9 | Qualitas/PDF: si aplica, permanece rellenable (no flatten) | ☐ |
| 2.10 | **Resumen dual** (si se usa): panel abre/cierra sin romper HC | ☐ |

---

## 3. Papelera y filtros

| # | Paso | OK |
|---|------|----|
| 3.1 | Enviar un expediente a **papelera** | ☐ |
| 3.2 | Abrir **Papelera**: ítem visible, contador badge | ☐ |
| 3.3 | **Restaurar** → vuelve al historial | ☐ |
| 3.4 | Filtros del historial: limpiar no deja estado raro al recargar | ☐ |

---

## 4. Prefill / médico / recepción

| # | Paso | OK |
|---|------|----|
| 4.1 | Prefill: guardar defaults de médico y reutilizar en doc nuevo | ☐ |
| 4.2 | Publicar a recepción (si aplica en su flujo) | ☐ |
| 4.3 | PIN / gate hospitalario (si está activo): no se salta solo | ☐ |

---

## 5. Accesibilidad rápida (teclado)

| # | Paso | OK |
|---|------|----|
| 5.1 | Skip links visibles al Tab inicial | ☐ |
| 5.2 | Suite de calidad: Tab cicla dentro del modal; Esc cierra | ☐ |
| 5.3 | Paleta: foco en input al abrir | ☐ |
| 5.4 | Outline de foco visible en botones del toolbar | ☐ |

---

## 6. Rendimiento / PWA

| # | Paso | OK |
|---|------|----|
| 6.1 | Primera carga “aceptable” en Wi‑Fi hospitalaria | ☐ |
| 6.2 | Tras deploy: tras hard refresh se ve la suite vE.2+ | ☐ |
| 6.3 | Offline breve: shell o assets desde SW (sin pantalla en blanco total) | ☐ |

---

## 7. Post-deploy técnico

```bash
# En la carpeta del proyecto
npm run smoke:checklist   # imprime este archivo
npm run smoke             # Playwright (si instalado)
# o en el navegador: Config → Calidad → Ejecutar todo
```

Deploy:

```bash
npx firebase-tools deploy --only hosting
```

---

## Registro rápido

| Fecha | Build / cache SW | Pass | Warn | Fail | Notas | Quién |
|-------|------------------|------|------|------|-------|-------|
| | | | | | | |

---

*Oferta E — “Calidad y no romper el consultorio”.*
