---
description: Integridad de nombres e historias clínicas de pacientes (nunca mezclar, voltear ni duplicar)
trigger: always
---

# Integridad de pacientes (regla crítica)

José lo ha pedido muchas veces. Un error aquí es grave porque son datos médicos.

1. **No mezclar pacientes.** Nunca rellenes campos vacíos con datos de otro paciente.
2. **No voltear nombres.** No cambies el orden de nombre, apellido paterno y apellido materno.
3. **No duplicar historias clínicas.** Si dos registros son de la misma persona, conserva uno solo.
4. **Apellidos faltantes.** Un paciente sin apellido materno, o con un solo apellido, es válido. No inventes ni muevas apellidos.
5. **Antes de tocar nombres o fusionar registros,** muestra a José ejemplos reales de antes y después y espera su visto bueno.
6. **Borrar o restaurar un paciente** debe verse igual en MediSwift y AcheSwift, también después de recargar (Ctrl+F5).
