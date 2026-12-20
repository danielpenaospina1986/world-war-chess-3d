# Notas para Claude

Proyecto de Simón (hijo de Daniel). Juego de ajedrez militar 3D, publicado en GitHub Pages desde la rama `main` (raíz del repo). Todo en español en la interfaz.

- Sin build: módulos ES nativos, librerías en `vendor/`. No agregar dependencias de CDN.
- Las reglas viven solo en `src/rules.js`; `REGLAS.md` debe actualizarse cuando cambien. Las decisiones marcadas "(decisión v1)" están pendientes de revisar con Simón.
- Modo en línea: el anfitrión (Verde) es la autoridad. Los mensajes son `{t:'state'}`, `{t:'action', from, to, n}` (n = moveCount antes de la jugada), `{t:'sync-request'}`, `{t:'restart'}`. Si `n` no coincide, se pide sincronizar.
- Pruebas: `node` sobre `src/rules.js` para partidas aleatorias; Playwright con dos pestañas y `?red=local` para el modo en línea. `window.__game` expone el estado.
- No usar `alert/confirm/prompt`.
- Estética: low-poly, sin símbolos ni insignias de ejércitos reales.
