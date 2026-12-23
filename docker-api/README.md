# Docker read-only API

Servicio local mínimo para que Uptime consulte los contenedores del host sin exponer el socket Docker al navegador.

## Arranque

En el CHUWI HeroBox, con Node.js instalado:

```sh
DOCKER_API_TOKEN='genera-un-token-largo' node docker-api/server.mjs
```

Variables opcionales:

- `DOCKER_API_HOST` (por defecto `127.0.0.1`)
- `DOCKER_API_PORT` (por defecto `8787`)
- `DOCKER_SOCKET` (por defecto `/var/run/docker.sock`)

La API solo acepta rutas de lectura Docker (`GET /api/docker/containers`) y Proxmox (`GET /api/proxmox/inventory`) con `Authorization: Bearer <token>`. El inventario/estado Proxmox requiere `PVE_API_URL` y `PVE_API_TOKEN` (token de solo lectura). No reenvía rutas arbitrarias de Docker ni Proxmox.

El proxy Caddy mantiene los tokens en el servidor y exige autenticación HTTP antes de acceder a Docker, Proxmox o Homelab. No se deben colocar secretos en variables `VITE_*` ni en el bundle.

La configuración Homelab se guarda en `/data/homelab.json` mediante `GET/PUT /api/homelab/config`; el volumen persistente se monta desde `./data` en el stack.

El proxy añadido a Vite es para desarrollo/preview local. No se debe publicar el puerto 8787 ni enrutar esta API mediante el Funnel público. Para acceso remoto, el dashboard y esta ruta deben estar detrás de un canal privado autenticado.
