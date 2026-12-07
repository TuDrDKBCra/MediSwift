# Accesibilidad, Legibilidad y Contraste

Al diseñar interfaces o escribir código CSS/Tailwind para componentes, el agente DEBE cumplir los siguientes estándares mínimos sin excepción:

- **Contraste de Texto:** Nunca utilices colores de texto demasiado claros sobre fondos blancos o grises. El texto secundario o "muted" debe ser como mínimo `text-gray-500` (o su variable de tema equivalente) para asegurar que la información clínica se pueda leer fácilmente bajo cualquier condición de iluminación.
- **Modo Claro y Oscuro:** Todo cambio de color se revisa en ambos modos. Texto y fondo deben contrastar en los dos. Nunca entregues un cambio de color sin haber visto cómo queda en claro y en oscuro.
- **Tamaños Legibles:** En interfaces clínicas o herramientas de captura de datos médicos, la información y los campos nunca deben ser menores a `text-sm`. 
- **Zonas Táctiles Seguras (Touch Targets):** Cualquier botón, input, checkbox o elemento clickeable debe tener un tamaño mínimo de `h-10` o un padding interno suficiente (mínimo `p-2` o `p-3`) para ser presionado sin errores en pantallas táctiles (tablets o móviles).
- **Feedback Visual (Interacciones):** Absolutamente todos los controles accionables deben indicar su estado al usuario:
  1. **Hover:** Efecto sutil al pasar el mouse (ej. `hover:bg-theme-muted/50`).
  2. **Focus:** Visible para navegación por teclado (ej. `focus-visible:ring-2 focus-visible:outline-none`).
  3. **Disabled:** Si un botón no se puede presionar, debe verse visiblemente inactivo (ej. `disabled:opacity-50 disabled:cursor-not-allowed`).
