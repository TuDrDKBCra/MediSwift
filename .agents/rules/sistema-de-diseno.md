# Sistema de Diseño y UI Estricto

Esta regla aplica a cualquier modificación o creación de componentes visuales, ventanas, modales o secciones de interfaz en MediSwift.

- **Uso estricto de Clases Semánticas:** Está PROHIBIDO usar colores arbitrarios (ej. `bg-[#f4f4f4]`, `text-blue-500` si no es parte de la paleta oficial) o tamaños estáticos inventados (`w-[250px]`, `text-[13px]`). 
- **Tema del Hospital:** Para cualquier interfaz general, debes apoyarte estrictamente en las variables del tema de la aplicación (ej. `bg-theme-panel`, `text-theme-text`, `text-theme-muted`, `border-theme-border`).
- **Tipografía y Espaciados:** Usa las jerarquías de Tailwind por defecto (`text-xs`, `text-sm`, `text-base`, `text-lg`). Nunca alteres la fuente (`font-family`) nativa ni utilices pesos de fuente exagerados donde no aplique.
- **Consistencia de Layout:** Para organizar elementos, usa el sistema de grid/flex y los márgenes estándar de Tailwind (`p-4`, `gap-2`, `flex-col`, `items-center`). Evita hacer cálculos matemáticos manuales en el CSS si Tailwind ya lo resuelve.
- **Excepción (Hojas Clínicas):** Recuerda que los documentos médicos que imitan una hoja impresa tienen su propio flujo (usando las clases `as-` de AcheSwift dictadas en `GEMINI.md`). Esta regla aplica al "marco" de la aplicación, modales, barras laterales y pantallas de flujo.
