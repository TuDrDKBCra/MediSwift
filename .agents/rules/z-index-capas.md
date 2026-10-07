# Control de Capas y Visibilidad (Z-Index)

- **Regla Estricta de Sobreposición:** Ningún elemento flotante (modales, popovers, tooltips, menús desplegables) debe quedar oculto detrás de otra capa principal ni debe traslaparse rompiendo la visibilidad.
- **Uso de Z-Index:** 
  - Usa los valores de `z-index` de Tailwind con coherencia (`z-10`, `z-40`, `z-50`).
  - Todos los modales deben tener un fondo oscuro translúcido (`bg-black/50`) y estar en la capa más alta (`z-50` o superior).
  - Asegúrate de que los contenedores principales no tengan `overflow-hidden` si contienen menús desplegables que necesitan "salir" del contenedor.
