---
name: deploy-seguro
description: >
  Publica MediSwift en Firebase Hosting. Úsala cuando José diga publica,
  sube, deploy o "ya quedó" referido a dejar la app en línea.
---

# Deploy seguro (MediSwift)

Trabaja en `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.

1. Si el cambio toca la interfaz, sube el nombre de caché en `public/sw.js` (`mediswift-shell-vNN`, un número más que el actual).
2. Ejecuta `npx tsc -b`. Si falla, corrige y repite. No sigas con errores.
3. Ejecuta `npm run build`. Si Vite falla, corrige y repite.
4. Revisa `git status`. Incluye en el commit solo los archivos de este cambio. No incluyas `.env`, `.env.local` ni `tools/dicom-bridge/service-account.json`.
5. Commit con un mensaje que diga qué salió. Push a `main`. Si el push rechaza por historial remoto, detente y dilo.
6. Publica solo hosting:

```powershell
npx firebase deploy --only hosting --project mediswift-hospital --non-interactive
```

7. Di que está en línea solo si ese comando terminó bien y mostró https://mediswift-hospital.web.app. Si el build ya estaba hecho y falló la API de hosting, reintenta el deploy sin volver a construir.
8. Resume en español qué se publicó. No afirmes una revisión visual que no hayas hecho en este turno.
