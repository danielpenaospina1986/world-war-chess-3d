# World War Chess 3D — Reglamento (versión 1)

Basado en el documento de diseño de Simón. Donde su documento dejaba algo abierto, se tomó una decisión para poder jugar ya; están marcadas con **(decisión v1)** para revisarlas con él.

## Objetivo
Destruir al **Comandante** enemigo. No existe el "jaque" ni el "jaque mate": el juego avisa cuando tu Comandante está en peligro, pero si lo dejas expuesto te lo pueden destruir. **(decisión v1)**

## Tablero y posición inicial
Tablero de 8×8. Cada ejército tiene 16 unidades, ubicadas como en el ajedrez:

| Fila de atrás (A → H) | Tanque · Reconocimiento · Artillería · Tanque Élite · Comandante · Artillería · Reconocimiento · Tanque |
|---|---|
| Fila de adelante | 8 Infantería |

Equipos: **Verde** (empieza) y **Arena**.

## Turnos y combate
- En cada turno un jugador hace **una acción** con una unidad: moverse o atacar.
- **Cada ataque quita 1 punto de vida.**
- Si la unidad atacada queda en 0, se destruye y el atacante (cuerpo a cuerpo) **ocupa su casilla**, como en el ajedrez.
- Si la unidad atacada sobrevive, **el atacante se queda donde estaba**. **(decisión v1)**
- Si un jugador no tiene ninguna acción posible, es empate.

## Vida de cada unidad (sistema "resistencia distinta")
| Unidad | Reemplaza a | Golpes que aguanta |
|---|---|---|
| Tanque Pesado | Torre | 2 |
| Tanque Élite | Reina | 2 |
| Artillería | Alfil | 1 |
| Reconocimiento | Caballo | 1 |
| Infantería | Peón | 1 |
| Comandante | Rey | 1 |

**(decisión v1: los números)**

## Unidades
- **Tanque Pesado:** hasta 3 casillas en línea recta (adelante, atrás, lados). No salta. Ataca a la primera unidad enemiga en su camino.
- **Artillería:** se mueve en diagonal hasta 3 casillas, sin atravesar unidades. **No ataca cuerpo a cuerpo.** Dispara a una unidad enemiga que esté a **2 o 3 casillas** en cualquiera de las 8 direcciones, **por encima** de otras unidades (tiro en arco), y no se mueve al disparar. No puede atacar a quien está pegado a ella ("vulnerable de cerca"). **(decisión v1)**
- **Vehículo de Reconocimiento:** se mueve en "L" como el caballo, en cualquier dirección, y salta por encima de otras unidades. **(decisión v1: L completa, no solo hacia adelante)**
- **Infantería:** avanza 1 casilla hacia adelante; ataca en diagonal hacia adelante. Al llegar al otro lado del tablero **asciende a Tanque Élite**. **(decisión v1)**
- **Comandante:** 1 casilla en cualquier dirección. Si lo destruyen, se pierde.
- **Tanque Élite:** hasta 4 casillas en cualquier dirección (recto o diagonal). No salta.

## Pendiente para próximas versiones
Ideas del documento de Simón que todavía no están en el juego:
- Habilidad del **Comandante**: orden que da defensa extra a los aliados cercanos.
- **Infantería defensora**: proteger a las unidades amigas de al lado.
- **Terreno** que afecta el movimiento: bosques, colinas, ríos, edificios.
- **Combustible** para los vehículos.
- **Bonificaciones de equipo** entre unidades amigas.
- Elegir en qué se convierte la Infantería al ascender.
