# Integración de Logotipos y Branding Sin Cajas ni Píldoras (Zero-Box Policy)

Esta regla es estricta e inquebrantable para el tratamiento de logotipos, isotipos y wordmarks en MediSwift.

1. **Prohibición de Cajas y Píldoras Artificiales**:
   - Está terminantemente PROHIBIDO "solucionar" el contraste envolviendo logotipos en fondos blancos forzados, tarjetas, recuadros o píldoras (`contrastPill`, `bg-white/95`, `rounded-lg shadow-xs`).
   - Los logotipos deben integrarse con transparencia pura (alfa) directamente sobre la interfaz o cabecera de la aplicación.

2. **Adaptación Cromática en Trazos Vectoriales**:
   - Si un logotipo tiene letras oscuras y se coloca sobre un fondo oscuro (ej. header azul marino `#0B2F64`, `#0B1F3A` o modo noche `#081325`), la adaptación DEBE hacerse en los trazos o colores de las letras mismas (ej. cambiando el relleno del texto azul a blanco `#FFFFFF` o blanco glacial `#F0F9FF`), manteniendo intactos los colores clave de la marca (como el verde lima `#8AC30E`).
   - Se debe contar con la variante para fondo claro (`/mediswift-logo.png`) y la variante nativa para fondo oscuro (`/mediswift-logo-white.png`).

3. **Degradados Ambientales en la Interfaz (Ambient Glow)**:
   - En lugar de alterar el contenedor del logo, la cabecera de la aplicación puede proyectar un resplandor ambiental sutil de fondo (ej. `radial-gradient` o degradado suave de luz difusa) que aporte contraste y tridimensionalidad sin crear bordes rígidos.
