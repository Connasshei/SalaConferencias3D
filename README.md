# Consultora Impulsa — Oficina Virtual Gamificada

Demo 3D estilo Roblox para entrenar trabajo en equipo, comunicación y liderazgo bajo presión en una consultora simulada. Los participantes entran a una oficina low-poly, eligen personaje, se comunican por voz y por chat, y el facilitador conduce escenarios, conflictos, tareas y métricas de cierre.

## Stack

- React 19 + Vite + TypeScript
- Three.js (escena 3D, avatares, animación)
- Express + `ws` (API y sincronización en tiempo real)
- WebRTC con signaling propio sobre WebSocket (voz espacial por proximidad)

## Requisitos

- Node.js 20+
- Navegador moderno con soporte WebRTC

## Desarrollo

```bash
npm install --legacy-peer-deps
npm run dev
```

El servidor Express sirve la app con middleware de Vite en `http://localhost:3000`.

## Producción

```bash
npm run build
# Windows (PowerShell)
$env:NODE_ENV="production"; npx tsx server.ts
# Linux/macOS
NODE_ENV=production npx tsx server.ts
```

La app queda disponible en `http://localhost:3000` (puerto configurable con `PORT`).

## Cómo se juega

1. Un integrante crea la sala como **Administrador** y comparte el código.
2. El resto entra con el código, elige un participante libre y activa el micrófono.
3. El administrador inicia la partida; en la oficina el audio es **por proximidad**.
4. El facilitador lanza escenarios, conflictos y tareas, y revisa las métricas al cierre.

Controles en la oficina: `WASD` para moverse, `Espacio` para saltar y los controles de cámara en pantalla para rotar y hacer zoom.

## Verificación

```bash
npm run lint    # tsc --noEmit
npm run build
```

## Créditos

ENRIQUE CUELLAR — Desarrollo (Three.js)
