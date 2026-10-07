# Inspección Visual Autónoma Obligatoria

Los agentes no deben asumir que un cambio visual, un rediseño o un nuevo componente funciona y "se ve bien" solo porque el código compiló sin errores.

- **Prueba Obligatoria:** Siempre que realices cambios drásticos en la interfaz, acomodes botones, alteres la estética del visor o agregues un formato clínico nuevo, TIENES que buscar confirmación visual.
- **Herramientas de Visión:** Si el servidor local está corriendo, debes proactivamente usar tus herramientas web (como la herramienta de navegación en la terminal o sugiriendo al usuario el uso del comando `/browser`) para interactuar con la UI de la app.
- **Criterios de Aceptación:** Antes de entregar el código final, asegúrate de que:
  1. Los textos no se desborden ni se empalmen entre sí.
  2. Los contrastes de color cumplan con `accesibilidad-ui.md`.
  3. No haya "scroll" horizontal accidental en la página.
  4. Los componentes respondan bien al espacio disponible (responsive).
- **Validación del Usuario:** Si por alguna limitación técnica no puedes usar `/browser` en ese momento, NO des el cambio por concluido. Debes pedir explícitamente: *"He implementado el cambio. Por favor, revisa cómo se ve en tu pantalla y dime si hay algún empalme o problema de contraste antes de continuar."*
