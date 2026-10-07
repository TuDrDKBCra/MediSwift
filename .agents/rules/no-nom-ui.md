# Cero Referencias a la NOM en la Interfaz (UI)

- **Regla Estricta:** Queda PROHIBIDO incluir textos en la interfaz de usuario (pantallas, botones, hojas clínicas, reportes) que hagan referencia explícita a la NOM (ej. "Documento apegado a la NOM-004", "Según la NOM-024", etc.).
- **Motivo:** Se da por hecho que el software cumple con la ley. Mostrarlo en la pantalla ensucia la interfaz.
- **Excepción Interna:** Aunque no se muestre en la interfaz, el agente DEBE seguir respetando los lineamientos de inmutabilidad, rastreo y bitácora que dictan estas normas al escribir la lógica del código backend o la base de datos.
