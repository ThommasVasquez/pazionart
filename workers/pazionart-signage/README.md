# Pazionart Signage

Sistema propio de publicidad para los TVs del restaurante, corriendo en Cloudflare (Workers + D1 + R2).

- **Intranet** (sección **Pantallas TV** de pazionart.com/intranet): la forma normal de gestionarlo. Solo la ve y la puede usar **sergio@pazionart.com**; el worker valida la sesión contra `pazionart-accounts` y registra cada cambio en la Bitácora (categoría «Pantallas TV»).
- **Panel de respaldo** (`/admin`, con `ADMIN_TOKEN`): subir imágenes y videos, armar playlists con duración, horario y días, y asignar una playlist a cada TV. Muestra si cada pantalla está en línea.
- **Reproductor** (`/tv/<id>`): página a pantalla completa que reproduce la playlist en bucle con transición suave. Revisa cambios cada 60 s, guarda los archivos en el dispositivo y **sigue funcionando sin internet**, incluso si se reinicia.

## 1. Despliegue

Ya está desplegado en `https://pazionart-signage.energysoftmedia.workers.dev`. Para publicar cambios:

```bash
cd workers/pazionart-signage && npx wrangler deploy
```

Si algún día cambia esa URL, configura `NEXT_PUBLIC_PAZIONART_SIGNAGE_URL` en la web. Instalación desde cero:

```bash
npx wrangler login

npx wrangler d1 create pazionart-signage          # copia el database_id en wrangler.toml
npx wrangler r2 bucket create pazionart-signage-media
npx wrangler d1 execute DB --remote --file schema.sql   # crea las tablas
npx wrangler secret put ADMIN_TOKEN               # contraseña larga y aleatoria para el panel

npx wrangler deploy
```

Después, en Cloudflare › Workers › pazionart-signage › Settings › Domains, asígnale un subdominio, por ejemplo `pantallas.pazionart.com`.

**Seguridad recomendada:** además del token, protege `/admin*` y `/api/admin/*` con Cloudflare Access (Zero Trust, gratis hasta 50 usuarios), así solo entran los correos autorizados. **No** protejas `/tv/*`, `/api/feed/*`, `/api/ping/*`, `/media/*` ni `/sw.js`, porque los TVs los necesitan sin login.

## 2. Desarrollo local

```bash
echo 'ADMIN_TOKEN="dev"' > .dev.vars
npx wrangler d1 execute DB --local --file schema.sql
npx wrangler dev   # http://localhost:8787/admin  ·  http://localhost:8787/tv/salon-1
```

## 3. Configurar cada TV

**Recomendado:** un stick Android TV / Google TV por televisor, con **Fully Kiosk Browser** (la licencia Plus es un pago único por dispositivo y vale la pena).

1. Conecta el stick al HDMI y al WiFi del restaurante (si se puede, a una red solo para pantallas).
2. Instala Fully Kiosk Browser y configura:
   - *Start URL*: `https://pantallas.pazionart.com/tv/salon-1`
   - *Start on Boot*: activado
   - *Keep Screen On*: activado
   - *Kiosk Mode*: activado, con PIN de salida
   - *Autoplay Videos*: activado
   - *Remote Administration* (Plus): permite reiniciar o recargar a distancia
3. En el TV: activa **HDMI-CEC** para que encienda y cambie de entrada solo, y apaga el ahorro de energía y el protector de pantalla.
4. En el panel, crea la pantalla con el mismo id (`salon-1`) y asígnale una playlist.

**Alternativa sin stick:** abrir la URL en el navegador nativo del smart TV. Sirve para probar, pero suele dormirse, no arranca solo y algunos navegadores de TV no soportan service workers, así que pierdes el modo sin internet.

## 4. Formatos recomendados

| Tipo | Formato |
|---|---|
| Imagen | JPG/WebP 1920×1080 (vertical: 1080×1920) |
| Video | MP4 **H.264** + AAC, 1080p, 30 fps, máx. 100 MB, sin audio o con audio (sale silenciado) |

Comprimir un video para TV:
```bash
ffmpeg -i entrada.mov -vf scale=1920:-2 -c:v libx264 -crf 23 -preset medium -an -movflags +faststart salida.mp4
```

## 5. Cómo funciona la programación

- La playlist se reproduce **en orden y en bucle**.
- **Duración**: segundos en pantalla. En videos, `0` = completo.
- **Desde / Hasta**: el ítem solo aparece en esa franja según la hora del TV (admite cruzar medianoche, p. ej. 18:00–02:00).
- **Días**: si no marcas ninguno, se muestra todos los días.
- Para que un anuncio salga "cada X minutos", intercálalo varias veces en la playlist. Por ejemplo: menú (60 s) → promo → menú (60 s) → promo.
- **Orientación vertical**: para TVs montados de lado; el reproductor rota el contenido.
- **Ajuste**: *Completo* muestra la pieza entera con franjas negras si la proporción no coincide; *Llenar pantalla* recorta los bordes.

## Estructura

```
src/index.js      Worker: API, autenticación, streaming de medios con soporte Range
public/tv.html    Reproductor
public/sw.js      Caché sin conexión (incluye peticiones Range para video)
public/admin.html Panel
schema.sql        Tablas D1
```

## Costos

Con algunos TVs, todo cabe en los planes gratuitos de Workers, D1 y R2 (R2: 10 GB gratis y sin costo de salida de datos). El único gasto es el hardware de cada TV.
