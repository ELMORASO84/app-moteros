# Mi moto al día

App para motociclistas en Colombia. Se instala en el celular desde Chrome y funciona sin internet.

**Abrir la app:** https://elmoraso84.github.io/app-moteros/

## Qué hace

- Mantenimientos por kilómetros y por tiempo: aceite, pastillas, cadena, llantas y más.
- Vencimientos de SOAT, tecnomecánica, licencia e impuesto, con avisos.
- Números de licencia, SOAT y tecnomecánica a la mano en un retén.
- Revisión de papeles, moto y casco antes de un viaje.
- Ruta entre municipios: kilómetros, tiempo, mapa, pueblos, descansos y gasolina. Los datos (`rutas.json`) y el cálculo vienen de SAMPAO Movilidad.
- Revisión de la etiqueta del casco y acceso al registro de la SIC.
- Accesos a SIMIT y RUNT.
- Gasolina, gastos y copia de seguridad.

Los datos se guardan solo en el celular. No hay servidor ni cuentas.

## Publicar una versión nueva

1. Haz los cambios.
2. Sube el número en `version.json`, `app.js` y `sw.js`, y escribe los cambios en `version.json`.
3. Ejecuta `npm test`. Revisa los cálculos y que los tres números coincidan.
4. Sube los cambios a `main`. A quienes tengan la app les sale el botón **Actualizar**.

## Reglas que usa

| Tema | Regla |
| --- | --- |
| Tecnomecánica | Primera a los 2 años de la matrícula (Código Nacional de Tránsito, art. 52), luego cada año |
| Impuesto vehicular | Solo motos de más de 125 c.c., 1,5 % del avalúo (Ley 488 de 1998) |
| Avalúo | `avaluos-2026.json`, de la [Tabla 5 del Ministerio de Transporte](https://mintransporte.gov.co/info/mintransporte/media/anexos/FtoWNVAV.pdf) para 2026. Hay que cambiarla cuando se consiga la de 2027 |
| Peajes | Las motos no pagan en los nacionales (Ley 787 de 2002) |
| Festivos | Incluye el de la Virgen de Chiquinquirá, creado en 2026 |
| Pico y placa de motos | `PICO_MOTOS` en `rutas.js`: solo dice en qué ciudades puede haber, no los días |
| Casco | Resolución 1080 de 2019, modificada por la 20233040005155 de 2023 |

Revisadas en diciembre de 2026. Los intervalos de mantenimiento son una guía: manda el manual de cada moto.
