# World War Chess 3D

Un juego de estrategia tipo ajedrez en 3D con unidades militares, ideado por **Simón**.

**Jugar:** https://danielpenaospina1986.github.io/world-war-chess-3d/

## Modos de juego
- **Crear partida en línea:** te da un código de sala. El otro jugador lo escribe en su aparato (o abre el link que le compartes) y juegan cada uno desde su celular, tablet o computador.
- **Unirme con código:** para entrar a la partida que creó el otro.
- **Dos jugadores en este aparato:** por turnos en el mismo dispositivo; la cámara gira hacia quien tiene el turno.

El reglamento completo está en [REGLAS.md](REGLAS.md). El documento de diseño original de Simón está en [docs/concepto-simon.md](docs/concepto-simon.md).

## Controles
- Toca una de tus unidades para ver sus jugadas: punto verde = moverse, anillo rojo = atacar, mira naranja = disparo de artillería.
- Arrastra para girar la cámara; pellizca o usa la rueda del mouse para acercar.
- Toca cualquier unidad (también las enemigas) para ver su ficha.

## Cómo está hecho
Página estática para GitHub Pages, sin paso de compilación:
- `index.html`, `style.css`
- `src/rules.js` — reglas (lógica pura, se puede probar con Node)
- `src/models.js` — modelos 3D hechos con figuras simples
- `src/main.js` — escena, animaciones, interfaz y flujo de partida
- `src/net.js` — juego en línea con conexión directa entre aparatos (PeerJS / WebRTC)
- `src/sound.js` — efectos de sonido sintetizados
- `vendor/` — Three.js 0.170, OrbitControls y PeerJS 1.5.4 (copiados para no depender de CDNs)

Para probar en local: `python3 -m http.server` y abrir `http://localhost:8000`. Para probar el modo en línea en un solo computador, abrir dos pestañas con `?red=local`.
