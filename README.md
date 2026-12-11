# Carta digital de Parla

Sitio estático en HTML, CSS y JavaScript, pensado para publicarse directamente en Vercel o Netlify. No requiere instalación, compilación ni librerías de JavaScript. La carta se carga desde Google Sheets y usa `data/menu.csv` cuando la URL todavía no está configurada o la hoja no responde.

## Probar en la computadora

Abrí una terminal en la carpeta del sitio y ejecutá:

```powershell
python -m http.server 8000
```

Visitá `http://localhost:8000`. Hace falta servir la carpeta por HTTP porque el navegador no permite leer el CSV con `fetch` desde `file://`.

## Actualizar productos y precios desde Google Sheets

1. Importá `data/menu.csv` en una hoja nueva de Google Sheets. Conservá el orden de las columnas y una sola hoja con los encabezados en la primera fila.
2. En Google Sheets, elegí **Archivo → Compartir → Publicar en la web**.
3. Seleccioná la hoja con los productos y el formato **Valores separados por comas (.csv)**; publicala y copiá la URL generada.
4. En `app.js`, pegá esa URL en la constante `SHEET_CSV_URL`, al comienzo del archivo:

   ```js
   const SHEET_CSV_URL = "URL_CSV_PUBLICADA";
   ```

5. Guardá y volvé a publicar el sitio. Si la URL está vacía o la descarga falla, se mostrará la copia local `data/menu.csv`.

La hoja publicada es pública: no pongas allí contraseñas, datos privados ni la clave del WiFi.

### Columnas del CSV

| Columna | Uso |
| --- | --- |
| `grupo` | Pestaña principal: Desayunos y meriendas, Para comer, Platos y pastas, Pizzas, Postres, Bebidas o Cocteles clásicos. |
| `categoria` | Sección dentro del grupo. |
| `subcategoria` | Subtítulo opcional dentro de una sección, por ejemplo “Salsas especiales”. |
| `nombre` | Nombre del producto. Si queda vacío y hay descripción, se muestra como aviso informativo. |
| `descripcion` | Ingredientes, aclaraciones o texto del aviso. |
| `precio` | Importe numérico sin `$` ni separador de miles, por ejemplo `4600`. |
| `nota_precio` | Texto opcional junto al importe: `c/d`, `unidad`, `copa` o `adicional`. |
| `etiquetas` | Etiquetas explícitas separadas por punto y coma: `keto`, `vegano`, `harinas-alternativas`. |
| `mas_pedido` | `SI` para mostrar la insignia “Más pedido”; `NO` en caso contrario. |
| `disponible` | `NO` oculta el producto; otros valores lo mantienen visible. |
| `orden` | Número usado para ordenar los renglones de la categoría; a menor número, aparece primero. |

Para modificar un aviso, encontrá la fila donde `nombre` está vacío y editá su `descripcion`. Para agregar un aviso, añadí una fila con el grupo y categoría correspondientes, `nombre` y `precio` vacíos, y el texto en `descripcion`. Así se editan, por ejemplo, los horarios de cafetería, las demoras y las notas de platos y pizzas desde la hoja, sin tocar JavaScript. No borres la fila de encabezados.

Los suplementos se distinguen visualmente por su `nota_precio` con valor `adicional`, su nombre (por ejemplo “Agregado…” o “Dip”) o su subcategoría “Adicionales”.

## Reservas, teléfonos y redes

Al principio de `app.js` se pueden editar:

- `WHATSAPP_NUMBERS`: números con código de país, solo dígitos y sin `+`. Los valores incluidos corresponden a `5493585727282` (Oeste) y `5493585480005` (Mugnaini).
- `PHONE_NUMBERS`: teléfonos para los enlaces `tel:`, actualmente `3585727282` y `3585480005`.

Las direcciones, enlaces de Instagram y tarjetas están en `index.html`. La clave del WiFi no se incluye en el menú.

## Publicar

### Vercel

1. Importá el repositorio o subí la carpeta del proyecto.
2. Elegí **Other** como framework.
3. Dejá vacío el comando de build y usá la carpeta raíz como directorio de salida.
4. Publicá el sitio. No requiere variables de entorno ni configuración de compilación.

### Netlify

1. Importá el repositorio o arrastrá la carpeta del sitio al área de deploy manual.
2. Si pide configuración, dejá vacío el comando de build y definí `.` como directorio de publicación.
3. Publicá y verificá la carta y los enlaces en la URL asignada.

Al cambiar la carta, publicá la nueva versión de la hoja de cálculo y luego actualizá el CSV local si querés mantener el respaldo al día.

## Generar el QR

Publicá primero el sitio y copiá la URL estable de producción (no una URL de vista previa). Pegala en un generador de códigos QR de confianza, exportá el código en SVG o PNG de buena resolución y probalo con más de un teléfono antes de imprimirlo. Si cambia el dominio, habrá que generar un QR nuevo.

## Revisión de la transcripción

Los siguientes datos señalados en el pedido se cotejaron con las imágenes del PDF: Dip/agregado de palta ($3.000), Cesare pollo ($18.000), Cesare langostinos ($23.000), infantil mini gnocchi/mini tagliatelle ($11.000), mini ravioles ($13.000) y adicionales de pizzetas ($2.500, $4.500 y $3.500 c/d).

La transcripción contiene 208 renglones con nombre, sin contar avisos informativos. Las opciones de salsas y adicionales que aparecen agrupadas en una misma línea del PDF se separaron en filas individuales, conservando los precios impresos. Los dips que aparecen bajo “Whisky y licores” se dejaron en esa categoría, siguiendo la ubicación de la página del PDF; confirmar con el dueño si corresponde moverlos o si hay cambios posteriores a la impresión.
