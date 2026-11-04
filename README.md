# Personal Dashboard

Dashboard personal para una pantalla panorámica **16:9 (1920×1080)** conectada a una **Raspberry Pi**, pensado para estar siempre encendido.

![Stack](https://img.shields.io/badge/React%2018-Vite%206-TypeScript-blue) ![Tailwind](https://img.shields.io/badge/Tailwind%20v4--069) ![Lucide](https://img.shields.io/badge/Lucide%20Icons-✓-orange)

## Pantallas

| Pantalla | Contenido | Deep-link |
|---|---|---|
| **Home** | Reloj grande, próxima reunión, agenda del día, meteorología, tareas pendientes, 7 Magníficas y criptos — sin scroll a 1920×1080 | `/?page=home` |
| **Calendario** | Semana nativa (lunes a domingo) con **tres calendarios superpuestos**: Maestro (MCP de n8n) y F1/MotoGP (Google Calendar API), con sus colores, eventos por duración, solapamientos, todo el día, línea de «ahora», checkboxes persistidos para activarlos/desactivarlos, navegación por semanas + «Hoy» y modal de detalle | `/?page=calendar` |
| **Tareas** | Kanban con drag & drop, prioridades, fechas, etiqueta AgentDesk | `/?page=tasks` |
| **Uptime** | Tarjetas de monitorización: estado, latencia, historial y última comprobación | `/?page=uptime` |

Extras de URL (útil para kiosco en la Pi): `?theme=light|dark` fuerza el tema.

## Puesta en marcha

```bash
npm install
cp .env.example .env   # configura al menos Finnhub y OpenWeather
npm run dev        # desarrollo ( puerto 5173 )
npm run build      # build de producción → dist/
npm run preview    # sirve dist/ ( puerto 4173 )
```