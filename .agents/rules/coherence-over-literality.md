# Criterio Arquitectónico y Coherencia sobre Literalidad Rígida

Esta regla rige el razonamiento y la toma de decisiones técnicas y de diseño en MediSwift.

1. **Intención de Producto sobre Literalidad**:
   - José expresa instrucciones en lenguaje informal. Los agentes deben razonar con sentido de negocio, criterio clínico y estándares enterprise de diseño.
   - Si una orden interpretada de forma 100% literal resulta en una discrepancia visual (ej. botones duplicados, textos que se rompen, parches de diseño incoherentes o pérdida de contraste), el agente debe adaptar la solución con sentido común respetando la intención de fondo.

2. **Un Solo Control por Acción**:
   - Nunca crear dos botones adyacentes que realicen acciones divergentes con idéntico aspecto, ni duplicar selectores innecesarios.

3. **Arquitectura Armónica**:
   - Cada nueva característica debe integrarse de forma natural en el ecosistema MediSwift, manteniendo coherencia entre pantallas, modales, consolas y dispositivos (desktop, tablets y móviles).
