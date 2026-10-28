# Ache-Swift · Historia Clínica (PWA)

Web app instalable de la **Historia Clínica Interactiva** para Hospital Médica de la Ciudad.

- **Producción:** https://ache-swift.web.app  
- **Código:** https://github.com/TuDrDKBCra/ache-swift

## Carpeta

`C:\Users\Jose\OneDrive\Desktop\ache-swift`

| Archivo | Uso |
|---------|-----|
| `index.html` | App completa (HC interactiva) |
| `consulta-flow.js` | Flujo consultorio (previa, nueva HC, redacción) |
| `quality-suite.js` | **Oferta E** — smoke E2E / a11y / perf in-app |
| `his-system.js` / `resumen-engine.js` | HIS + resumen dual |
| `manifest.webmanifest` | Metadatos PWA / instalación |
| `sw.js` | Service worker (offline básico) |
| `tests/SMOKE_CHECKLIST.md` | Checklist manual post-deploy |
| `tests/smoke.spec.js` | Smoke Playwright (opcional) |
| `icons/` | Favicon + íconos instalados |
| `cie10-catalog-es.json` | Catálogo CIE-10 en español |
| `firebase.json` | Hosting proyecto **ache-swift** |

## Calidad (Oferta E)

En la app: **Configuración → Calidad → Ejecutar todo** (o Ctrl+K → “Suite de calidad”).  
Criterio de salida: **fail = 0**.

```bash
cd C:\Users\Jose\OneDrive\Desktop\ache-swift
npm install
npm run smoke:install   # una vez
npm run smoke           # contra https://ache-swift.web.app
# ACHE_BASE_URL=http://localhost:5173 npm run smoke
npm run smoke:checklist # imprime el checklist manual
```

## Probar en local (instalable)

La instalación PWA requiere **HTTPS** o `localhost`:

```bash
cd C:\Users\Jose\OneDrive\Desktop\ache-swift
npx --yes serve -p 5173
```

Abre `http://localhost:5173` → Chrome/Edge → **Instalar aplicación** (o botón **Instalar app** si aparece).

## Publicar en Firebase (ache-swift)

```bash
cd C:\Users\Jose\OneDrive\Desktop\ache-swift
npx firebase-tools deploy --only hosting --project ache-swift
```

## Cambiar ícono

1. Abre `icons/options/galeria.html` en el navegador.
2. Elige letra A–H.
3. En PowerShell:

```powershell
cd C:\Users\Jose\OneDrive\Desktop\ache-swift
.\aplicar-icono.ps1 -Opcion H
```

4. Vuelve a desplegar o recarga con caché limpia.

## Ícono actual por defecto

**Opción H** — cruz blanca sobre teal (vector nítido en barra de tareas).
