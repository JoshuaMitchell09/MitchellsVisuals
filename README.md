# Mitchell Visuals — Portafolio

Sitio web estático (HTML + CSS + JS, sin build) con estilo neofuturista, intro animada del logo y animaciones con GSAP.

## Editar contenido
Todo el contenido está en **`config.js`**: textos, estadísticas, servicios, clientes, links del portafolio y contacto.

- Fotos → súbelas a `assets/img/` y pon la ruta en `config.js`, por ejemplo `photo: "assets/img/mitchell.jpg"`.
- Clientes → cada uno tiene `name`, `type`, `image` y `link` (opcional).
- Portafolio de video → cuando esté listo, pon el `url` y cambia `soon: false`.
- Galería "Trabajo seleccionado" → sube fotos a `assets/img/trabajo/` y agrégalas en `gallery` (aparece con 3 o más).
- Música → reemplaza `assets/audio/musica.mp3` (mismo nombre).
- Frases de la cabra → `mascot` en `config.js`.
- Testimonios → `testimonials` en `config.js` (la sección aparece con al menos uno).
- Preguntas frecuentes → `faq` · Pasos del proceso → `process` · Lo que incluye cada servicio → `services[].includes`.
- La intro completa se ve solo en la primera visita; en el footer está "Ver intro de nuevo".

Recomendado: fotos en `.jpg` o `.webp`, máximo ~2000px de ancho, para que cargue rápido.

## Ver en local
```bash
python3 -m http.server 8080
```
Luego abre http://localhost:8080

## Publicar en Cloudflare Pages
1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Elige este repositorio.
3. Framework preset: **None**. Build command: *(vacío)*. Build output directory: **`/`**.
4. Deploy. Cada `git push` vuelve a publicar automáticamente.

## Estructura
```
index.html      estructura de la página
styles.css      estilos
main.js         animaciones e interacciones
mascot.js       la cabra que salta por la página (textos en config.js → mascot)
intro.js        intro stop-motion de la cabra + música
assets/audio/   musica.mp3 (reemplázalo para cambiar la canción)
config.js       ← tu contenido
assets/         logo, fotos, audio y librerías (GSAP)
```

## Perfil: facturas y contabilidad (`/perfil`)
Zona privada para crear facturas (proforma), registrar gastos y ver el resumen del año.
Los datos se guardan en una base de datos de Cloudflare (D1), **no** en este repositorio público.

Configuración en Cloudflare (una sola vez):
1. **Base de datos:** Workers & Pages → D1 → *Create database* → nombre `mitchellsvisuals`.
2. **Conectarla al sitio:** tu proyecto de Pages → *Settings* → *Bindings* → *Add* → *D1 database* →
   nombre de variable **`DB`** → elige `mitchellsvisuals`.
3. **Código de acceso:** *Settings* → *Variables and Secrets* → *Add* → tipo **Secret** →
   nombre **`ADMIN_CODE`** → tu código (mínimo 8 caracteres).
4. Vuelve a publicar (*Deployments* → *Retry deployment*) y entra a `tu-sitio/perfil`.

Las tablas se crean solas la primera vez. Para cambiar el código, cambia `ADMIN_CODE` y vuelve a publicar
(eso también cierra todas las sesiones abiertas).

### Envío automático de facturas por correo (opcional)

**Sin dominio propio → Brevo** (gratis, 300 correos/día):

1. Crea una cuenta en brevo.com con tu correo (ej. Mitchells_Visuals@outlook.com).
2. Brevo → **Senders, domains & dedicated IPs → Senders** → agrega ese correo y confírmalo con el código que te llega.
3. Brevo → **SMTP & API → API Keys** → genera una clave.
4. Cloudflare → Pages → mitchellsvisuals → Settings → **Variables and Secrets**:
   - Secret `BREVO_API_KEY` = la clave de Brevo
   - Variable `MAIL_FROM` = `Mitchell Visuals <Mitchells_Visuals@outlook.com>`
5. Retry deployment.

**Con dominio propio → Resend** (ver abajo). Si están las dos claves, se usa Brevo.

El botón **Correo** de la factura envía el PDF directo al correo del cliente usando [Resend](https://resend.com) (plan gratis: 3 000 correos/mes). Si no está configurado, el botón abre tu app de correo con todo listo y descarga el PDF.

1. Crea una cuenta en resend.com y **verifica un dominio propio** (Domains → Add domain; agrega los registros DNS que te da). Sin dominio propio Resend solo deja enviarte correos a ti mismo.
2. Resend → **API Keys** → crea una clave con permiso "Sending access".
3. Cloudflare → Pages → mitchellsvisuals → Settings → **Variables and Secrets**:
   - Secret `RESEND_API_KEY` = la clave de Resend
   - Variable `MAIL_FROM` = `Mitchell Visuals <facturas@tudominio.com>` (con tu dominio verificado)
4. Vuelve a desplegar (Deployments → Retry deployment).

Cada correo sale con respuesta a tu correo de Ajustes y te llega una copia oculta.
