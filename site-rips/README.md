# Site-rips: copia de solo lectura de Pilas Bloques

Una copia de la app real que se publica en GitHub Pages **sin servidor ni base de datos**: inicio, libros, desafíos oficiales jugables, creador y comunidad (ver, jugar, descargar, remixar). Un cartel dice de cuándo es.

```
backend local ─ GET público ─▶ dump.js (anonimiza) ─▶ public/dump/*.json
                                                          │
              vite build con VITE_STATIC_DUMP=1  ◀────────┘
                      │  site/  →  site.zip  →  release dump-AAAA-MM-DD
                      ▼
      workflow (release publicado) → GitHub Pages
```

## Qué entra y qué no
- **Entra:** los desafíos publicados en la comunidad, con su contenido completo (para jugarlos y remixarlos) y sus conteos de estrellas, jugadas, descargas y favoritos. Los autores aparecen como «Autor N», sin avatar.
- **No entra:** usuarios, mails, DNI, adultos responsables, tokens ni identificadores internos. Los **comentarios** tampoco (solo su cantidad), porque son texto libre.
- **Desactivado con aviso:** iniciar sesión, registrarse, publicar, calificar, comentar, favoritos, compartir enlace, guardar soluciones, métricas y funciones de IA. El creador sigue guardando en el navegador de cada persona y se puede exportar `.dpbq` y PNG.
- **Sin el Ember viejo** (`public/emberPB`): las pantallas que lo usan muestran un aviso.
- **Límite del chequeo de datos personales:** busca mails y números largos en título, descripción, pista y enunciado. **No detecta nombres propios.** Lo que se publica en `github.io` es público: mirá el dump antes de publicarlo.

## Cómo se actualiza
1. **Dump** (con el backend local andando): `node site-rips/dump.js`. Si encuentra datos personales no escribe nada y lo avisa; `--exclude id1,id2` deja afuera esos desafíos (decisión tuya).
2. **Armado:** `sh site-rips/build.sh`. Usa Docker con la imagen de la app de desarrollo (`pb-dev-app`) y su volumen de `node_modules`; no descarga nada. Necesita `public/libs/` y `public/assets/mulang.js` (se generan en la app de desarrollo y no están versionados: copialos de ahí si falta).
3. **Chequeo:** `node site-rips/check-site.js`. Revisa que nada apunte a un servidor, que el dump sea consistente y que no haya datos personales.
4. **Release:** `sh site-rips/release.sh` arma y chequea todo, y **muestra** el comando para crear el release. Ejecutarlo publica la copia.

Para probarlo antes de publicar: `python3 -m http.server 8080 --directory site` y abrir `http://localhost:8080`.

## Pasos manuales (una sola vez, los hacés vos)
1. **Settings → Pages → Source: «GitHub Actions».**
2. **Settings → Environments → `github-pages` → Deployment branches and tags:** permitir las etiquetas `dump-*` (si no, el despliegue se rechaza).
3. Subir la rama (`git push origin site-rips`): el release se crea sobre su último commit, que es el que tiene el workflow. **No lo crees desde `develop`.**
4. Crear el release con el comando que imprime `release.sh`.

`workflow_dispatch` (para republicar un dump viejo) puede exigir que el workflow esté en la rama por defecto: **sin verificar**. Si el botón no aparece, publicar de nuevo un release dispara el workflow igual.

## Pruebas
`src/test/unit/siteRips/` (biblioteca del dump, comando y chequeo del sitio) y `src/test/unit/staticDump/` (capa de lectura e interfaz de solo lectura).
