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

Sin claves configuradas el dashboard sigue funcionando: los widgets muestran
estados vacíos hasta configurar la integración (y las APIs sin clave, como
CoinPaprika, van siempre en real). El proyecto no incluye datos mock.

## Integraciones (fase 1: Home)

| Fuente | Servicio | Endpoint directo | Cadencia | Variables |
|---|---|---|---|---|
| 7 Magníficas | `services/finnhub.ts` | Finnhub API (CORS OK) | 60 min | `VITE_FINNHUB_API_KEY` |
| Cripto (BTC, ETH, SOL) | `services/coinpaprika.ts` | CoinPaprika API, sin clave (3 llamadas/ciclo) | 60 min | — (no requiere) |
| Meteo Madrid | `services/openweather.ts` | OpenWeather API (CORS OK) | 60 min | `VITE_OPENWEATHER_API_KEY`, `VITE_WEATHER_CITY` (ID o nombre) |
| Agenda y Calendario | `services/events.ts` → `services/googleCalendar.ts` + `services/mcpClient.ts` | Mixto: **Maestro** por MCP de n8n (SSE, calendario privado) · **F1/MotoGP** por Google Calendar API v3 (CORS OK, solo calendarios públicos) | 5 min | `VITE_N8N_MCP_URL`, `VITE_N8N_MCP_TOKEN`, `VITE_N8N_CALENDAR_TOOL`, `VITE_N8N_CALENDAR_LIMIT` · `VITE_GOOGLE_CALENDAR_API_KEY` · calendarios en `src/config/calendars.ts` |
| Tareas «Tareas personales» | `services/tasks.ts` | AgentDesk MCP (HTTP) | 10 min | `VITE_AGENTDESK_MCP_URL`, `VITE_AGENTDESK_MCP_TOKEN`, `VITE_AGENTDESK_MCP_TOOL`, `VITE_TASKS_PROJECT_ID` (filtro real), `VITE_TASKS_PROJECT` (fallback) |

Comportamiento común (`hooks/useRemoteData.ts`): caché local en `localStorage`
con TTL (stale-while-revalidate: la caché se pinta al instante y se revalida
detrás), refresco automático por cadencia, refresco manual (icono ⟳ en cada
widget) y estados diferenciados de carga, error y datos no disponibles.

### Limitaciones (documentadas a propósito)

- **MCP por stdio (tareas):** un servidor MCP que corre como proceso local (el
  caso típico de AgentDesk) **no es alcanzable desde el navegador** sin un
  intermediario, y el proyecto prohíbe añadir proxies/servidores. Por eso las
  tareas solo se conectan si el MCP expone **endpoint HTTP**
  (`services/mcpClient.ts` implementa el transporte JSON-RPC/HTTP mínimo con
  handshake `initialize`). Mientras no se configure, el widget queda vacío.
- **Maestro solo es accesible con sesión de Google:** es un calendario privado,
  así que ni el embed ni la Calendar API con key pueden leerlo. Por eso se
  consulta con el **MCP de n8n** (`services/mcpClient.ts`,
  `transport: 'sse'`), que trabaja con la sesión del workflow. Si la URL del
  MCP no está configurada, Maestro simplemente no aparece y F1/MotoGP siguen
  pintando.
- **Google Calendar solo permite calendarios públicos:** F1 y MotoGP se leen
  con la Calendar API y una API key, que únicamente da acceso a calendarios
  publicados («Hacer disponible públicamente» + «Ver todos los detalles»). Si
  alguno no lo está, la API responde `401/403`, ese calendario se omite y los
  demás siguen pintando. Comprobación rápida:
  `.../ical/<id>/public/basic.ics` debe devolver `200`.
- **El MCP `Get_all_Events` solo devuelve eventos futuros:** el workflow no
  acepta `TimeMin`/`TimeMax`, así que las semanas pasadas de Maestro aparecen
  vacías. F1/MotoGP sí consultan el rango visible. Cuando el workflow exponga
  un tool por rango, basta con pasar los argumentos en
  `services/events.ts`.
- **La pantalla Calendario sí depende de Internet:** las dos fuentes son
  remotas. No hay caché offline de la semana; si una fuente falla se conservan
  los últimos datos y se muestra un aviso, sin tumbar la otra.
- **CORS de AgentDesk:** el servidor MCP de AgentDesk no emite cabeceras
  `Access-Control-Allow-Origin` (el preflight OPTIONS responde 204 sin CORS),
  por lo que el navegador bloquea las peticiones. La extensión Moesif del
  navegador solo lo parchea en local (y puede enmascarar estados), no sirve
  para el kiosco en producción: hay que añadir las cabeceras en el route
  `/api/mcp` de AgentDesk (echo del origen + `Authorization`/`Mcp-Session-Id`
  en allow-headers también en cada POST). Ver `docs/agentdesk-cors.md`.
- **Claves en el bundle:** Vite incrusta `VITE_*` en el build del cliente. Es
  asumible en un dashboard personal en red local (Raspberry Pi/kiosco); no
  publicar el build en Internet con claves de pago.
- **Sparklines de acciones:** en el plan gratuito de Finnhub el endpoint de
  velas (`/stock/candle`) puede no estar disponible; en ese caso la sparkline
  se degrada a `[cierre anterior, precio actual]` sin romper la UI.
- **Sparkline de cripto:** el plan gratuito de CoinPaprika no incluye datos
  históricos (`/tickers/{id}/historical` devuelve 402); BTC/ETH/SOL se
  muestran sin mini-gráfica (decisión del proyecto: no se simula).
- **El check de tareas** de la Home es local (oculta la tarea en la sesión);
  la escritura real en AgentDesk llegará con la fase de la pantalla Tareas.

## Kiosco en Raspberry Pi (apunte rápido)

```bash
# autologin + chromium en modo kiosco contra el dashboard servido localmente
chromium-browser --noerrdialogs --disable-infobars \
  --kiosk "http://localhost:4173/?page=home"
```

Sugerencias: servir `dist/` con `npx vite preview --host`, o instalar el dashboard como
servicio systemd (`pm2` también vale) y oscurecer el salvapantallas / desactivar el sleep HDMI:

```bash
# /etc/wayfire.ini o equivalente: dpms off, screensaver off
xset s off -dpms  # en X11
```

## Arquitectura

```
src/
├── pages/            Home · Calendar · Tasks · Uptime
├── layouts/          DashboardLayout (sidebar + contenido)
├── config/           env.ts (variables) · calendars.ts (ids, nombres y colores)
├── services/         fetchers reales: finnhub · coinpaprika · openweather ·
│                     googleCalendar + calendarNormalize · tasks (AgentDesk MCP) · mcpClient
├── components/
│   ├── sidebar/      Sidebar con toggle de tema
│   ├── ui/           Card · Badge · Button · Sparkline · EmptyState · PageHeader · DataMeta
│   ├── widgets/      BigClock · NextMeeting · DayAgenda · WeatherCard · TasksPending · StockTicker
│   ├── calendar/     TimeGrid · AllDayRow · TimeGutter · EventBlock
│   │                 · CalendarPanel · EventDetailsModal (solapamientos en lib/events.ts)
│   ├── tasks/        TaskCard + columnas Kanban
│   └── uptime/       ServiceCard · LatencyBars · StatusDot
├── hooks/            useClock · useInterval · useRemoteData (caché+TTL+refresco)
│                     useMarkets · useWeather · useEvents · useTasks
├── lib/              cn · format · events · cache (localStorage)
├── contexts/         ThemeContext (dark por defecto, persistido)
└── types/            modelos TS compartidos
```

**Servicios desacoplados de la UI:** los widgets no importan datos de ningún
tipo; consumen hooks (`useMarkets`, `useWeather`, `useEvents`, `useTasks`) que
hablan con `services/`. Sin integración configurada los servicios devuelven
datos vacíos y la UI muestra estados vacíos. Las fases siguientes (Calendario,
Tareas, Uptime) solo tienen que reutilizar o extender esos servicios.

## Estado

✅ Estructura, 4 pantallas, tema doble, drag & drop en Kanban, agenda en vivo.
✅ Fase 1 — Home con datos reales: Finnhub, CoinPaprika, OpenWeather (fetch
   directo, caché local, refresco 60 min/manual) + AgentDesk (tareas).
✅ Datos mock eliminados: sin integración configurada todo queda en estado
   vacío, listo para enchufar las fuentes reales.
✅ Fase 2 — Calendario semanal nativo con los tres calendarios superpuestos
   (Maestro por MCP de n8n; F1/MotoGP por Google Calendar API), toggles
   persistentes y navegación por semanas.
✅ Fase 3 — Agenda de Home con las mismas dos fuentes (multicalendario, sin
   backend propio).
⏳ Pendiente: endpoint HTTP de AgentDesk (tareas) y pantallas Tareas/Uptime con
   datos reales.
