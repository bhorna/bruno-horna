# Publicaciones recientes

La web y el panel consultan `/api/social` en el servicio de la agenda. Muestran hasta seis publicaciones de @brunohorna en Instagram y seis de @bruhorna en TikTok. Las publicaciones que agregues a mano ocupan los primeros lugares. Las tarjetas enlazan a los posts originales.

El servicio lee los perfiles públicos integrados de ambas redes. Cuando recibe una visita y pasaron 30 minutos desde la última consulta, actualiza las portadas en segundo plano. Si una red deja de responder o cambia su formato, conserva la última lectura válida y vuelve a intentar en cinco minutos. Si cambiás el usuario en el panel, se dejan de mostrar los posts automáticos del perfil anterior. Para sincronizar otra cuenta hay que actualizar también la configuración del servicio.

## Opción de respaldo con las API oficiales

La automatización de GitHub Actions es opcional y está desactivada. Para configurarla, revisá la plantilla `tools/redes.yml.example` y copiala en `.github/workflows/redes.yml` cuando tengas los permisos y las credenciales necesarias.

La web lee `docs/feed.js`. Podés editarlo a mano o actualizarlo con las APIs oficiales de tus cuentas. El archivo asigna a `window.BRUNO_FEED` un objeto JSON con dos listas, `instagram` y `tiktok`. Cada publicación usa `title`, `url`, `image` y `date`. La fecha está en ISO 8601 y las portadas se guardan en `assets/feed/`.

## Ejecutalo localmente

Usá Node.js 22 o superior y guardá las variables en un archivo privado fuera de la carpeta pública. Desde la raíz del sitio, ejecutá lo siguiente con la ruta de ese archivo.

```sh
node --env-file="$HOME/.config/bruno-horna/redes.env" tools/social.mjs
node --test tools/social.test.mjs
```

| Variable | Valor |
| --- | --- |
| `INSTAGRAM_ACCESS_TOKEN` | Token de usuario de Instagram Login con `instagram_business_basic` para tu cuenta profesional de creador o empresa. Generá el token desde el panel de Meta y renovalo antes de que venza a los 60 días. |
| `INSTAGRAM_USER_ID` | Opcional. ID de la cuenta profesional. Si lo omitís, el script lo obtiene de la API. |
| `TIKTOK_ACCESS_TOKEN` | Token OAuth vigente de la cuenta que autorizó Login Kit y Display API con `video.list`. El token de acceso dura dos horas. |

Podés configurar una red por vez. Las credenciales van en el archivo privado o en los secretos de GitHub Actions. [Configuración de Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started), [renovación de Instagram](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login#long-lived), [configuración de Display API](https://developers.tiktok.com/docs/en/display-api-get-started), [OAuth de TikTok](https://developers.tiktok.com/docs/en/oauth-get-a-user-access-token).

## Automatizalo en GitHub

1. En **Settings → Secrets and variables → Actions**, cargá los tokens correspondientes como secretos. Si ya tenés el ID de Instagram, podés guardar `INSTAGRAM_USER_ID` como variable.
2. Para sincronizar TikTok cada 12 horas, guardá `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` y el `TIKTOK_REFRESH_TOKEN` de la misma autorización como secretos. Guardá también `TIKTOK_SECRET_WRITER`, un token de acceso personal de granularidad fina, limitado a este repositorio y con el permiso **Secrets: Read and write**. TikTok rota el token de renovación al usarlo. El workflow actualiza ese secreto con GitHub CLI antes de consultar el listado. Dejá vacío `TIKTOK_ACCESS_TOKEN` para usar la renovación automática. [Rotación en TikTok](https://developers.tiktok.com/docs/en/oauth-refresh-a-user-access-token), [permiso para guardar secretos en GitHub](https://docs.github.com/en/rest/actions/secrets#create-or-update-a-repository-secret).
3. Creá la variable de repositorio `ENABLE_SOCIAL_SYNC` con el valor `true`. **Actualizar publicaciones** se ejecuta cada 12 horas en la rama predeterminada y también se puede iniciar desde la pestaña **Actions**. Si hay cambios, guarda un commit con el feed y las portadas.

El commit del workflow usa `GITHUB_TOKEN`. Para reflejarlo en GitHub Pages, ejecutá el despliegue aparte. Un workflow de Pages configurado con `workflow_run` al terminar **Actualizar publicaciones** también puede desplegar la punta actual de la rama predeterminada. [Comportamiento de GitHub Actions y Pages](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs).

## Qué se sincroniza

- Hasta seis publicaciones recientes por red. Instagram entrega fotos, carruseles y videos del perfil profesional. La portada de los videos sale de la miniatura de la API. TikTok entrega sus videos públicos. [Campos de Instagram](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media), [listado de TikTok](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list).
- Cada portada se verifica antes de publicarse. Si una descarga falla, el script reutiliza la portada local de esa publicación cuando está disponible. Si la lista de una red falla o sus resultados son inutilizables, conserva su última versión y puede actualizar la otra red. Un listado confirmado sin publicaciones deja vacía esa red.
- La sincronización solo accede a las cuentas autorizadas. El token de Instagram, el cliente de TikTok y el permiso para renovar sus credenciales se usan durante la actualización. El navegador recibe el listado y las imágenes locales.
