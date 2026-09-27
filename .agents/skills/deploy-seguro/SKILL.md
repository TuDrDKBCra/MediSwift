---
name: deploy-seguro
description: Proceso estricto de despliegue para MediSwift. Construye el código, previene errores, guarda en GitHub y sube a Firebase Hosting.
---

# Habilidad: Deploy Seguro (MediSwift)

Sigue estos pasos EXACTOS cada vez que el usuario te pida "haz deploy" o publicar la app:

1. **Validación de Tipos (TypeScript)**
   Ejecuta 	sc -b. Si arroja errores (ej. variables sin usar, problemas JSX), ARREGLA los errores editando los archivos problemáticos y vuelve a intentar. No puedes pasar al paso 2 si hay errores de TypeScript.

2. **Compilación (Build)**
   Ejecuta 
pm run build. Esto empaquetará el código. Si falla el build de Vite, corrige el problema.

3. **Control de Versiones (Git)**
   Ejecuta git status. Si hay cambios pendientes:
   - Haz git add .
   - Haz git commit -m "chore: actualizacion y preparacion para deploy" (usa un mensaje descriptivo si hubo una tarea principal).
   - Haz git push. (Si falla por conflictos, deten el proceso e informa al usuario).

4. **Despliegue a Firebase**
   Ejecuta irebase deploy --only hosting. Espera a que termine exitosamente y te devuelva la URL https://mediswift-hospital.web.app.

5. **Verificación Visual**
   Utiliza el sub-agente Browser Verifier (research agent) o la herramienta /browser si está disponible, pasándole la URL.
   Instruye al subagente: *"Visita https://mediswift-hospital.web.app, toma un screenshot y confirma que no haya pantallas blancas ni errores 500"*.

6. **Reporte Final**
   Informa al usuario que el sistema está en vivo y funcional, mencionando brevemente los commits subidos.
