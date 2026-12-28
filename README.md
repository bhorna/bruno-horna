# Bruno Horna · Club

[Abrir la web de prueba](https://bhorna.github.io/bruno-horna/) · [Ver el sitio sin los ejemplos](https://bhorna.github.io/bruno-horna/?demo=0)

GitHub Pages publica la carpeta `docs/` de la rama `main`. Los eventos, las fotos y los links de la muestra son ilustrativos. Algunos botones abren sitios de venta reales. El canal todavía necesita tu enlace de invitación.

Abrí **docs/index.html** con doble clic para explorar la web y **editar.html** para cambiar el contenido. Ambas páginas funcionan sin instalar herramientas. Los controles de la cabecera abren el buscador, tus perfiles, el contacto y la apariencia. El círculo medio negro permite elegir el tema del sistema, claro u oscuro.

El diseño inicial es **Club**. La interfaz se adapta al modo claro u oscuro y las imágenes conservan sus colores. Las fotos con texto llevan un degradado para que se lea bien. Tocá un evento para ver el flyer entero.

**Eventos recomendados** avanza una tarjeta cada cinco segundos cuando la fila está visible. Al llegar a un extremo cambia de dirección. Podés deslizar a mano o usar el control de pausa y reproducción junto a **Ver todos**. Si el dispositivo tiene activada la opción de reducir movimiento, la fila empieza en pausa.

## Cambiar el contenido

En **Canal → Editar canal** pegá el enlace de invitación HTTPS y elegí tu foto. La cápsula aparece primero, debajo de la cabecera. En la vista previa podés verla desde el inicio y en la web pública se activa al guardar el enlace en el archivo del sitio. Si dejás la foto vacía se usa la imagen de la pista. Para ocultar la cápsula, borrá el enlace.

1. En **Perfil** podés cambiar el correo, las cuentas de redes y el diseño predeterminado. Club destaca las fotos de portada, Cartelera muestra los flyers y Panorama usa tarjetas grandes. Cada visitante puede elegir su propia vista.
2. En **Eventos** elegí **Agregar evento** o tocá una fecha para editarla. Completá nombre, fecha de inicio, fecha de fin si corresponde, venue, ciudad, provincia y el enlace HTTPS de la ticketera. El botón Comprar abre ese enlace en otra pestaña.
3. Cargá un flyer cuadrado y, si querés, una segunda foto apaisada para la portada. Elegí si el evento aparece en Recomendados, en Próximos o en las dos filas. Las flechas del editor ordenan los destacados. Próximos se ordena por fecha. Si activás Ocultar eventos pasados, se usa la fecha de Buenos Aires y se conserva el evento hasta terminar su último día.
4. En **Links** agregá foto, título y dirección HTTPS o el destino interno, por ejemplo `#proximos` o `#contacto`. En **Instagram** y **TikTok** cargá la foto y el enlace de cada publicación. La referencia interna es opcional y solo se ve en el editor. Para automatizar la sincronización seguí la [guía de redes](tools/REDES.md).
5. Aplicá los cambios y revisá la vista previa. **Descargar datos.js** genera un archivo con las imágenes incorporadas y los textos. Reemplazá **docs/contenido/datos.js** por ese archivo y recargá el sitio. En la Mac, si la descarga se llama `datos (1).js`, renombrala a `datos.js`.

El borrador del editor y los eventos favoritos de cada visitante se guardan en su propio navegador. Usá **Importar** para recuperar otra copia de datos.js. Conservá un respaldo antes de borrar datos del navegador. Si vas a cargar muchos flyers, las URLs HTTPS de imágenes optimizadas mantienen el archivo más liviano.

## Material inicial

El editor empieza con las listas de eventos, links y publicaciones vacías. El sitio carga `docs/contenido/muestra.js` mientras esté activa la opción `mostrarMuestra` de `docs/contenido/datos.js`. El primer archivo exportado desde el editor reemplaza la muestra. Los cambios que hagas en el editor se aplican a **docs/index.html** al reemplazar `docs/contenido/datos.js`. La tipografía Inter Tight y los íconos Lucide incluyen sus licencias en `docs/assets/`.

El sobre abre la aplicación de correo configurada en el dispositivo con **contact@brunohorna.com** como destinatario. Hasta que cargues publicaciones o actives la sincronización, Redes muestra los accesos a [@brunohorna](https://www.instagram.com/brunohorna/) y [@bruhorna](https://www.tiktok.com/@bruhorna).

**Últimos posts** muestra una sola fila de fotos sin títulos. Empieza en Instagram cuando hay publicaciones de esa red. Tocá TikTok para ver sus videos. En cada red aparecen primero las publicaciones manuales en el orden del editor y después las sincronizadas de más reciente a más antigua. Si hay más tarjetas de las que entran en pantalla, la fila avanza desde la derecha cada cuatro segundos mientras está visible y se detiene al llegar al final. Podés pausarla, volver al inicio y deslizarla con el dedo. El avance automático empieza desactivado si el dispositivo tiene activada la opción de reducir movimiento.

## Publicar cambios

Descargá el repositorio, descomprimilo y abrí **editar.html** en tu computadora. Guardá el archivo que exporta el editor en **docs/contenido/datos.js** y subí el cambio a `main`. Para la prueba se indica a los buscadores que no indexen la página. Cuando quieras aparecer en los resultados de búsqueda, quitá la etiqueta de robots de `docs/index.html`.

El editor y las herramientas están fuera de la carpeta pública de Pages. El repositorio es público. Guardá las credenciales por separado.

Para probar el proyecto en local, corré `python3 -m http.server 8000 --bind 127.0.0.1` en la raíz y abrí [la web](http://127.0.0.1:8000/docs/) o [el editor](http://127.0.0.1:8000/editar.html). Para ejecutar las pruebas, usá `node --test tools/*.test.mjs` con Node 22 o superior.
