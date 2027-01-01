# Orbit 2027

[Abrir la cuenta atrás en GitHub Pages](https://luchosdevf.github.io/orbit-2027/)

Abre `index.html` en un navegador moderno. Para publicar la web estática, copia `index.html`, `style.css`, `orbit.js` y `assets/` al mismo directorio. No necesita servidor de aplicación ni conexiones a terceros.

La cuenta termina el 1 de enero de 2027 a las 00:00 según el reloj del dispositivo y la zona horaria seleccionada. El selector inferior permite seguir otra ciudad o volver a la hora local. El sonido se activa con el altavoz. Cuando el navegador impide la pantalla completa, el segundo botón oculta los controles secundarios.

Después de medianoche se puede repetir la cuenta de los diez últimos segundos. Esta repetición es local, está identificada en pantalla y se puede cancelar. La opción del sistema para reducir el movimiento desactiva las transiciones de las cifras, la entrada y los fuegos artificiales.

## Archivos y pruebas

Desde este directorio, `python tools/standalone.py` genera `Orbit-2027.html` con todos los recursos integrados. El HTML independiente se puede copiar a un teléfono o abrir sin conexión.

Las imágenes ya están incluidas. Para regenerarlas, `tools/crystal.py`, `tools/formation.py` y `tools/horizon.py` necesitan Python, NumPy, SciPy y Pillow. La fuente es un subconjunto de Inter variable de Orbit, con su licencia en `assets/Inter-OFL.txt`.

La entrada adapta la amortiguación, la deformación por velocidad y la onda de `OrbitEntrance.kt` a una caída vertical. Las gotas se dibujan al instante. La web precarga `preview.webp` e incorpora los 48 fotogramas por cifra de `formation.webp` cuando están disponibles, sin reiniciar la animación.

`python tools/test_web.py` comprueba el cambio de año, la repetición, los husos horarios y el ajuste en varias pantallas. Requiere Playwright para Python y su navegador Chromium.
