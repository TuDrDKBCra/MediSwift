# Protocolo de Aprobación Visual Previa (Show Before Commit)

Esta regla aplica a cualquier cambio que altere la estética, marca, colores o identidad visual de MediSwift.

1. **Previsualización Previa Obligatoria**:
   - Antes de modificar código fuente en producción o realizar despliegues de cambios estéticos sensibles (logos, variantes tipográficas, paletas de color principales, rediseño de cabeceras o banners), el agente DEBE generar un artefacto visual interactivo (archivo HTML o maqueta comparativa lado a lado) para la inspección y aprobación de José.

2. **No Deploys Ciegos**:
   - Nunca afirmes que un cambio de diseño "se ve bien" ni lo publiques en producción sin que José haya visto las alternativas y dado su visto bueno sobre cuál prefiere.

3. **Herramientas de Comparación**:
   - Los artefactos de previsualización deben incluir pruebas con fondos reales (claro, oscuro, modo nocturno), medidores de contraste objetivo (WCAG 2.1 / APCA) y la simulación del tamaño real del componente en el sistema.
