---
name: deploy-seguro
description: >
  Publica MediSwift y AcheSwift en Firebase Hosting. Úsala cuando José diga publica,
  sube, deploy o "ya quedó" referido a dejar la app en línea.
---

# Deploy seguro (MediSwift y AcheSwift Independiente)

Trabaja en `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.

1. Si el cambio toca la interfaz, sube el nombre de caché en `public/sw.js` (`mediswift-shell-vNN`, un número más que el actual) y en los sw.js de AcheSwift si aplica (`ache-swift-v...`).
2. Si el cambio toca AcheSwift, asegúrate de haber ejecutado `node scripts/build-ache-mirror.mjs`.
3. Ejecuta `npx tsc -b`. Si falla, corrige y repite. No sigas con errores.
4. Ejecuta `npm run build`. Si Vite falla, corrige y repite.
5. Revisa `git status`. Incluye en el commit solo los archivos de este cambio. No incluyas `.env`, `.env.local` ni `tools/dicom-bridge/service-account.json`.
6. Commit con un mensaje descriptivo y sube al remoto (`git push` a `origin`, tanto en MediSwift como en `c:\Users\Jose\OneDrive\Desktop\ache-swift` si tuvo cambios). Si Git en Windows reporta `SEC_E_UNTRUSTED_ROOT` con Schannel, usa `git -c http.sslBackend=openssl push`.
7. Publica hosting en MediSwift:

```powershell
npx firebase deploy --only hosting --project mediswift-hospital --non-interactive
```

8. **Deploy Dual de AcheSwift Independiente (`ache-swift.web.app`)**:
Si el cambio tocó AcheSwift (hojas clínicas, plantillas, core clínico, configuración de AcheSwift, scripts o assets compartidos), publica obligatoriamente en el proyecto independiente de Firebase:

```powershell
cd "c:\Users\Jose\OneDrive\Desktop\ache-swift"
npx firebase deploy --only hosting --project ache-swift --non-interactive
```

9. Di que está en línea solo si ambos comandos terminaron bien y mostraron sus respectivas URLs (https://mediswift-hospital.web.app y https://ache-swift.web.app).
10. Resume en español qué se publicó. No afirmes una revisión visual que no hayas hecho en este turno.
