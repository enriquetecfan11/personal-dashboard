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

La API solo acepta `GET /api/docker/containers` con `Authorization: Bearer <token>`. No implementa endpoints de escritura ni reenvía rutas arbitrarias del Docker Engine.

El frontend solicita el token en la sección Docker y lo conserva únicamente en `sessionStorage`. No se debe colocar `DOCKER_API_TOKEN` en variables `VITE_*` ni en el bundle.

El proxy añadido a Vite es para desarrollo/preview local. No se debe publicar el puerto 8787 ni enrutar esta API mediante el Funnel público. Para acceso remoto, el dashboard y esta ruta deben estar detrás de un canal privado autenticado.
