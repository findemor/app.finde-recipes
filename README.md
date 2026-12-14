# Recetario

Antes apuntaba las recetas en un cuaderno. Creé Recetario para hacer lo mismo en la web. Es un **proyecto de prueba para uso personal y sin fines comerciales**.

## Uso, autoría y privacidad

- Al pulsar **Importar**, la aplicación consulta una página elegida por el usuario y extrae automáticamente la ficha para su revisión. No hay rastreo autónomo de webs, descargas masivas ni publicación de recetas guardadas.
- Respeta las condiciones de cada fuente y los derechos de sus autores. Si dudas de si puedes reutilizar un texto o una foto, guarda el enlace y redacta tus propias notas. Los contenidos y las marcas pertenecen a sus respectivos titulares. Las menciones no implican afiliación ni patrocinio.
- Cada usuario guarda sus fichas en su navegador o en su propio Google Drive. Quien mantiene el proyecto no gestiona una base central de usuarios o recetas ni puede borrar las fichas de otros. El alojamiento, Google, el importador y los servidores de imágenes pueden recibir datos técnicos.

Consulta el [aviso legal y de privacidad](public/aviso-legal.html) y las [licencias de terceros](public/licencias.txt). La compilación actualiza estas licencias desde los paquetes instalados. Si añades una dependencia que se distribuye con la web, revisa también `scripts/licenses.mjs`.

## Prueba local

Con Node.js 24, ejecuta `npm ci` y `npm run dev`. Abre [localhost:5173](http://localhost:5173). En PowerShell se puede usar `npm.cmd` si la política de ejecución bloquea el archivo ps1. El servidor de desarrollo solo acepta importaciones desde el propio localhost.

- Pulsa **Usar en este navegador**. El catálogo empieza vacío. Desde **Mi cuenta** puedes descargar un JSON e importar copias. Al abrir un recetario anterior se retiran los ejemplos originales del catálogo y de las semanas guardadas. Se conservan las recetas personales y los ejemplos personalizados. La restauración agrega identificadores nuevos y conserva las fichas ya presentes.
- Prueba **Añadir receta → Importar** con [este enlace de Directo al Paladar](https://www.directoalpaladar.com/recetas-de-legumbres-y-verduras/como-elaborar-hummus-receta). Revisa la ficha, selecciona los momentos y guarda. Para probar la recepción de un enlace en el ordenador, [abre esta simulación de Compartir](http://localhost:5173/?text=https%3A%2F%2Fwww.directoalpaladar.com%2Frecetas-de-legumbres-y-verduras%2Fcomo-elaborar-hummus-receta).
- Si el sitio no es compatible, pega el texto con el título en la primera línea, los encabezados «Ingredientes», «Especias» (opcional) y «Preparación» y un elemento por línea. También puedes guardar solo el enlace. La ficha quedará marcada como pendiente.
- Puedes buscar por nombre, ingredientes o especias. En los desplegables **Ingrediente** y **Momento** puedes marcar varias opciones. Cada receta debe coincidir con al menos una opción de cada filtro activo. El corazón guarda favoritas y el calendario añade el plato a **Mi semana**.
- En la ficha se pueden marcar los ingredientes mientras se cocina. Las marcas son temporales.
- Al final de **Mi semana**, la **Lista de la compra** reúne los ingredientes y las especias por separado. Incluye todas las recetas de la semana aunque se filtren las tarjetas. Suma medidas compatibles y conserva aparte las cantidades ambiguas. Las marcas de compra se mantienen al cambiar de sección y se reinician al vaciar o reemplazar la semana, cerrar sesión o recargar.

## Guardar y reutilizar semanas

1. En **Mi semana**, pulsa **Guardar semana** y escribe un nombre. Se guarda la selección completa, incluidas las recetas ocultas por los filtros.
2. Abre **Semanas guardadas** y selecciona una para ver sus recetas, cambiar el nombre o eliminarla. Eliminarla deja intactos el catálogo y la semana activa.
3. Pulsa **Reemplazar Mi semana** para usar esa selección. Puedes añadir y quitar recetas en **Mi semana** sin cambiar la selección guardada. Si quieres conservar la nueva combinación, guárdala como otra semana. Al reemplazar o vaciar la semana tienes seis segundos para deshacer la acción.

Cada semana conserva una copia de sus fichas hasta que la elimines. Al reutilizarla se usan las versiones actuales del catálogo y se recuperan las recetas que falten. Las copias de seguridad incluyen las semanas guardadas. También puedes importar copias antiguas que solo contengan recetas.

## Cómo se guardan las recetas

| Modo | Ubicación y límites |
| --- | --- |
| Local | localStorage del perfil y origen actual. Es compartido por las personas que usen el mismo perfil del navegador. Se pierde si borras sus datos. |
| Google | Un archivo JSON por cuenta en la carpeta privada de la aplicación en Drive. Se abre con **Continuar con Google**. No se copia el catálogo local al conectar. Exporta e importa si quieres trasladarlo. |
| Fotos | La portada viaja con la web. Las fotos de las recetas se cargan desde la URL externa, que puede caducar. El servidor de imágenes recibe la IP de quien la consulta. |

El archivo contiene listas de ingredientes, especias, pasos y momentos, junto con enlaces, tiempo, categoría y dos indicadores independientes para semana y favoritas. Evita las conversiones de una hoja de cálculo y permite leer todo el catálogo en pocas operaciones. Se limita la escritura en Drive a 4,8 MB. El recetario de Drive se mantiene en memoria, se guarda en cada cambio y se relee con **Mi cuenta → Actualizar**. La sesión debe iniciarse de nuevo tras recargar o caducar. Al cerrar sesión se descarta el token y se retira el catálogo de la pantalla. Las ediciones sin guardar se pierden al caducar la sesión. Cerrar la sesión de Recetario no cierra tu sesión de Google. Para retirar permisos utiliza tu cuenta de Google.

Al guardar se compara el contenido de Drive con la última copia leída o guardada. Si detecta cambios, pulsa **Actualizar y conservar borrador** en el editor para continuar en la misma sesión. Si alguien modificó o eliminó esa misma receta, puedes guardar tu versión como copia. Dos escrituras exactamente simultáneas aún podrían sobrescribirse. Conserva copias descargadas en un lugar privado, sobre todo antes de desvincular la aplicación y borrar sus datos.

Con Google, abre **Mi cuenta → Ver carpeta de datos de Drive** para consultar y descargar el archivo `recetario-v1.json` guardado en tu cuenta. Google oculta [esta carpeta privada](https://developers.google.com/workspace/drive/api/guides/appdata?hl=es) en la interfaz de Drive. Recetario muestra su contenido con el mismo permiso que usa para guardar. Consultar el archivo no modifica las recetas abiertas.

## Activar el inicio de sesión con Google

1. Crea un proyecto dedicado llamado **Recetario** en [Google Cloud](https://console.cloud.google.com/projectcreate) sin vincular facturación. Selecciona ese proyecto y habilita [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com). Mantén el [nivel estándar](https://developers.google.com/workspace/drive/api/guides/quotas).
2. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview) y pulsa **Comenzar** si aparece. Usa Recetario como nombre y tu correo de asistencia y contacto. Selecciona **Externo**, acepta las condiciones de Google y termina la configuración. En [Audiencia](https://console.cloud.google.com/auth/audience) deja el estado en **Pruebas** y añade tu cuenta como usuario de prueba. Añade solo a las personas que quieras invitar.
3. En [Acceso a datos](https://console.cloud.google.com/auth/scopes) añade únicamente [https://www.googleapis.com/auth/drive.appdata](https://developers.google.com/workspace/drive/api/guides/appdata). Si hace falta, introduce el permiso manualmente y guarda. Permite leer y modificar los archivos del espacio oculto de esta aplicación en la cuenta elegida. Recetario no solicita acceso al correo, al perfil ni al resto de Drive.
4. Abre [Clientes](https://console.cloud.google.com/auth/clients). Crea un [cliente OAuth de aplicación web](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) llamado **Recetario local**. En **Orígenes autorizados de JavaScript** añade por separado **http://localhost** y **http://localhost:5173**. Deja vacías las URI de redirección. Guarda.
5. Copia únicamente el **ID de cliente** terminado en `.apps.googleusercontent.com`. Pégalo a la derecha de `VITE_GOOGLE_CLIENT_ID=` en `.env.local`. Si ese archivo aún no existe, copia antes `.env.example`. Nunca pongas aquí secretos OAuth, tokens, contraseñas ni archivos de credenciales. El ID de cliente se publica en la web. La compilación solo admite un identificador de cliente web y el origen HTTPS del importador.
6. Reinicia Vite con `npm run dev` y abre [Recetario](http://localhost:5173/). Pulsa **Continuar con Google**, elige una cuenta de prueba y revisa el permiso de datos de la aplicación. El primer acceso abre un catálogo privado vacío. Añade una receta, cierra sesión desde **Mi cuenta** y vuelve a entrar para comprobar que se conserva. Si pruebas una segunda cuenta deberá tener su propio catálogo. El modo local sigue separado.
7. Para probar en Pages, añade el origen HTTPS exacto, sin la ruta del repositorio, a los orígenes autorizados. Usa el ID público como **variable** de Actions `VITE_GOOGLE_CLIENT_ID`. Las rutas de un host de Pages comparten origen y almacenamiento. Usa un dominio dedicado si no controlas las demás webs de ese host. Para pasar de las pruebas a producción, sigue las [políticas de Google sobre separación de proyectos](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance). Exporta tu recetario antes de cambiar de proyecto.

La autorización se realiza mediante el [modelo de token de Google](https://developers.google.com/identity/oauth2/web/guides/use-token-model). La selección de cuenta concede acceso a Drive. No se crea una contraseña ni una sesión en un servidor de Recetario. El token temporal se conserva solo en memoria y se envía en las peticiones a la API de Drive. Puedes retirar el consentimiento en [Conexiones de tu cuenta de Google](https://myaccount.google.com/connections). Las copias exportadas contienen tus datos en texto claro y deben mantenerse fuera del repositorio.

## Publicación y captura desde Android

La web incluye `aviso-legal.html`, accesible antes de iniciar sesión. Si configuras Google en producción, utiliza la URL pública de esa página en el [apartado de privacidad de Google Auth Platform](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification). Antes de ofrecer el servicio a terceros, revisa los permisos de las fuentes, los registros de los proveedores y la [información de privacidad aplicable](https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0217-que-informacion-debe-facilitarse-cuando-los-datos-se-obtengan-directamente-del-afectado), incluida la identificación y un canal de contacto cuando corresponda.

1. [Pages con GitHub Free](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) requiere un repositorio público. Revisa antes el historial y los archivos. Con un plan que admita Pages privado, conservar la visibilidad del repositorio requiere además definir la variable de Actions `ENABLE_PRIVATE_PAGES=true` para activar este flujo. No presupongas que la web publicada es privada.
2. En **Settings → Pages → Build and deployment** elige **GitHub Actions**. Define las variables en **Settings → Secrets and variables → Actions → Variables**. El flujo valida las propuestas de cambio, compila y publica `dist` en cada actualización de main. Se puede lanzar manualmente tras cambiar variables. No se incluyen los recetarios de los usuarios en la compilación.
3. Para importar enlaces en la web publicada configura el Worker que se explica abajo. Sin él siguen disponibles el guardado de enlaces, la entrada manual y el análisis de texto pegado.
4. Abre la web HTTPS en Chrome para Android y elige **Instalar aplicación**. Desde una receta pulsa **Compartir → Recetario**. Elige la cuenta de Google o el almacenamiento local. Pulsa **Importar**, revisa la ficha y guarda. El [destino de Compartir](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target) depende del navegador y la instalación. Si no aparece, copia el enlace y pégalo en Añadir receta. El enlace compartido llega en la URL de una petición GET al alojamiento. Evita compartir enlaces privados o con tokens.

## Importar una receta en JSON

En **Añadir receta → Importar receta en JSON**, pega el contenido y pulsa **Rellenar desde JSON** o elige **Abrir archivo JSON**. Revisa la ficha y pulsa **Guardar receta**. El JSON se lee en el navegador.

El formato es un objeto por receta. Copia este ejemplo y sustituye los valores por los de tu receta.

```json
{
  "title": "Arroz con verduras",
  "source": "https://example.com/arroz-con-verduras",
  "photo": "https://example.com/arroz-con-verduras.jpg",
  "category": "Arroces",
  "meals": ["Comida", "Cena"],
  "minutes": 30,
  "ingredients": ["200 g de arroz", "1 zanahoria", "1 calabacín"],
  "spices": ["1 pizca de sal", "½ cucharadita de comino"],
  "steps": ["Cuece el arroz durante 18 minutos.", "Saltea las verduras y mézclalas con el arroz."]
}
```

| Campo | Formato |
| --- | --- |
| `title` | Nombre de la receta. Es el único campo obligatorio. |
| `ingredients`, `spices`, `steps` | Listas de textos. Escribe un ingrediente, una especia o un paso en cada elemento, en una sola línea. Se respeta el orden de los pasos. |
| `category` | `Legumbres`, `Pasta`, `Verduras`, `Arroces`, `Huevos`, `Dulces` u `Otros`. |
| `meals` | Lista que puede incluir `Desayuno`, `Comida`, `Cena`, `Postre` y `Otro`. |
| `minutes` | Número entero de 0 a 99999. Usa `0` si no conoces el tiempo. |
| `source`, `photo` | URL HTTPS de la receta o de su foto. Usa `""` para dejar el campo vacío. |

Los campos omitidos conservan el valor que ya ves en el editor. Usa `[]` para vaciar una lista. Recetario gestiona el identificador, las favoritas y «Mi semana». Para importar una copia de todo el recetario, usa **Mi cuenta → Copia de seguridad → Importar**.

## Importador de páginas

En [Webs](http://localhost:5173/#webs) puedes buscar por nombre, dominio o idioma entre recetarios vegetarianos y veganos y recetarios generales. Cada enlace abre la web original en otra pestaña. Para importar, comparte o copia la dirección de **una receta concreta**. Los índices, las recopilaciones y algunas plantillas no contienen una ficha completa. Las recetas en inglés se guardan en su idioma original.

El directorio y el importador comparten la lista de `sites.mjs`. Cada entrada define la URL del recetario y, cuando procede, los dominios antiguos o el prefijo de ruta permitido. `recipe-card.mjs` también lee microdatos de Delantal de Alces y las secciones de ingredientes y preparación de Begin Vegan Begun y Mis Recetas Veganas. Si se modifica la lista o un extractor hay que actualizar también el Worker.

Muchas webs bloquean la lectura directa desde otro origen mediante [CORS](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch). Vite ejecuta el importador en local. En producción puede ejecutarse como [Cloudflare Worker Free](https://developers.cloudflare.com/workers/platform/limits/). No requiere una API de IA. Mantén el plan gratuito y respeta las condiciones de cada sitio.

- Para automatizarlo, activa workers.dev en la cuenta de Cloudflare. El flujo de Actions pasa al Worker el origen de Pages del propietario del repositorio. Si usas un dominio personalizado cambia el argumento `APP_ORIGIN` del flujo. Para publicar manualmente define ese origen en `wrangler.jsonc`. Añade `VITE_IMPORT_URL=https://recetario-import.TU-SUBDOMINIO.workers.dev/` y `DEPLOY_IMPORTER=true` como variables de Actions. Guarda `CLOUDFLARE_API_TOKEN` limitado al despliegue de Workers en esa cuenta y `CLOUDFLARE_ACCOUNT_ID` como **secretos** de Actions. El [despliegue del Worker](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) corre después de Pages. Revisa los cambios del flujo antes de integrarlos en main.
- También puedes desplegar el Worker por separado con Wrangler y definir solo la URL pública en Actions.
- El servicio recibe el enlace cuando pulsas Importar. Consulta sin cookies solo sitios HTTPS de la lista de `sites.mjs`, elimina parámetros y fragmentos antes de consultar, vuelve a validar las redirecciones y limita tiempo y tamaño. Devuelve bloques de datos estructurados. No recibe tu archivo de recetas ni tu token de Google. La comprobación de origen se aplica a los navegadores. Un tercero podría consumir la cuota del Worker. Si hay abuso se puede desactivar.
- Busca [Recipe en JSON-LD](https://developers.google.com/search/docs/appearance/structured-data/recipe). Descarta el texto exterior a la ficha y aplica reglas conservadoras en español para abreviar indicaciones y separar especias. Se pueden restaurar los pasos originales en el editor si se abreviaron. Los sitios bloqueados, redes sociales, vídeos y artículos sin ficha pueden requerir pegar texto o completar campos. La clasificación puede equivocarse.

## Verificación

- `node tests/login.mjs` prueba Google simulado con Chrome, incluidos permisos, aislamiento de cuentas, cierre y caducidad.
- Con el servidor local en marcha, `node tests/weeks.mjs` prueba los filtros y las semanas guardadas en Chrome con tamaños de móvil y escritorio.
- `npm test` comprueba importación, validación de la copia, filtros, semana y Drive simulado.
- `npm run build` comprueba tipos y genera la web. `npm run preview` sirve el resultado.
- Con Chrome, `node tests/production.mjs` prueba el contenido de dist desde una simulación local de la ruta de Pages y comprueba cambios entre pestañas.
- Con Chrome y el servidor local en marcha, ejecuta `node tests/browser.mjs`. La prueba usa un perfil aislado y simula la respuesta de importación. Para probar un sitio real, define REAL_RECIPE con el enlace de hummus anterior. Para otro servidor define APP_URL con la URL base terminada en barra.
