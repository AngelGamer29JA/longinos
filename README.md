# Longinos

Editor de vídeo de escritorio en español con Wails v3, Go, Canvas y FFmpeg. Esta primera versión permite crear montajes cortos con imágenes y vídeos, trabajar sin cuenta y delegar guion, ritmo y color en tres agentes paralelos.

[Catálogo público](https://longinos-catalog.angeljamer29ja.workers.dev) · [Código fuente](https://github.com/AngelGamer29JA/longinos)

## Inicio y configuración

Longinos abre **Proyectos** sin entrar en el editor. Desde aquí se puede explorar el ejemplo Horizontes, crear un montaje o recuperar un archivo. El botón de inicio permite volver al menú y después retomar la edición sin cerrarla.

**Configuración** guarda en el dispositivo el tema (Carmesí por defecto, Azul, Blanco y negro, Claro o Carbón), la proporción y el número de escenas de los proyectos nuevos y el formato de exportación preferido. El historial almacena hasta seis copias locales de proyectos abiertos o guardados. Al desactivarlo, se eliminan esas copias. Los archivos originales permanecen en su ubicación. Los proyectos cuyo JSON supera 80 millones de caracteres aproximadamente quedan fuera del historial.

En **Paquetes** se puede comprobar si FFmpeg está disponible y si hay un servidor local de Ollama en ejecución. **Licencias** muestra las condiciones de los componentes y de la compilación instalada de FFmpeg. Desde el editor, el menú **Archivo** también da acceso a estas páginas, a los atajos y a la información de la aplicación.

## Crear el primer vídeo

1. Prueba el montaje de ejemplo o selecciona **Archivo → Nuevo proyecto** y el número de escenas.
2. Importa tus medios y pulsa una miniatura para añadirla al final del montaje. Selecciona una escena para cambiar el título, color, duración o punto de inicio del vídeo. Los vídeos cortos se repiten para cubrir la duración.
3. Escribe una idea y pulsa **Crear montaje**. En modo local se separan las frases del prompt. Prueba «Amanecer cálido. Un viaje rápido. Al otro lado del valle. Vuelta a casa».
4. Arrastra las escenas para reordenarlas. Pulsa la regla para mover el cabezal y usa el menú contextual de un clip para dividirlo en segundos enteros o duplicarlo.
5. Elige 16:9, 9:16 o 1:1 y pulsa **Exportar → Renderizar → Guardar archivo**. Mantén visible la ventana mientras graba. El escritorio guarda en la carpeta Longinos de tu directorio personal. El modo web usa las descargas del navegador.
6. Guarda el proyecto editable en formato `.longinos`. Contiene los medios importados y el prompt. Las claves de los proveedores y del catálogo se excluyen.

| Acción | Atajo |
| --- | --- |
| Reproducir o pausar | Espacio |
| Configuración | Ctrl , |
| Nuevo desde Inicio | Ctrl N |
| Abrir o guardar | Ctrl O / Ctrl S |
| Deshacer o rehacer | Ctrl Z / Ctrl Mayús Z |
| Dividir o quitar escena | S / Supr |
| Ajustar zoom | Flechas con el deslizador enfocado |

## Seguir el flujo de los agentes

**Crear montaje** abre el panel de ejecución. Las tres barras comparten una escala de tiempo y muestran el inicio, la duración y el estado de cada tarea. Los tiempos incluyen el arranque de las CLI y la espera de red. Pulsa **Ver instrucción** en una tarjeta para leer la petición enviada y la respuesta JSON utilizada en el montaje. Los registros no incluyen las credenciales, el texto de la terminal ni el razonamiento interno del modelo.

Al finalizar, revisa el orden, el texto, los segundos y el color de cada escena. Pulsa **Ver editor** para reproducir el vídeo o **Exportar** para renderizarlo. Vuelve a **Ver flujo de agentes** para consultar el resultado de la conversión y guardar el informe en JSON.

Se guarda la última ejecución con el proyecto y sus exportaciones posteriores. Guarda el archivo `.longinos` después de exportar para conservar el informe actualizado. El informe y el proyecto contienen el prompt y las respuestas. Revísalos antes de compartirlos. El enlace del catálogo solo comparte el vídeo. También puedes abrir un proyecto al lanzar la aplicación con `./bin/longinos ruta/proyecto.longinos`.

## Exportación

| Salida | Contenido | Ajustes |
| --- | --- | --- |
| MP4 o MOV | Vídeo H.264 y audio AAC opcional | 360p, 720p, 1080p o 2160p |
| WebM | Vídeo VP9 y audio Opus opcional | 24, 25, 30, 50 o 60 fps, igual que MP4 y MOV |
| GIF | Bucle sin sonido | 12 fps, lado corto de 360 píxeles |
| PNG | Fotograma bajo el cabezal | Incluye título y tratamiento de color |
| WAV | Audio de los clips de vídeo | PCM de 16 bits a 48 kHz |

Elige entre todo el montaje, una escena o un intervalo en segundos. La calidad ligera, equilibrada o alta cambia la tasa de captura y la compresión. El tamaño indicado es una estimación previa a la conversión. En equipos lentos, la exportación a 4K o 60 fps puede repetir fotogramas. Si faltan fotogramas al final de la captura, se prolonga el último hasta dos segundos para completar el intervalo. El catálogo solo admite MP4, MOV y WebM.

## Compilación en Linux

En Linux, la aplicación prefiere X11 si está disponible para evitar un fallo observado con GTK 4.14 en Wayland. Respeta la variable de entorno GDK_BACKEND. Se probó en Linux Mint con Go 1.26.10, GTK 4 y WebKitGTK 6. Instala FFmpeg con H.264, AAC, VP9 y Opus en el PATH o junto al ejecutable. La interfaz está integrada en el binario. No necesita un servidor de desarrollo de Node.

```sh
go mod download
go test -tags web ./...
mkdir -p bin
CGO_ENABLED=0 go build -tags purego -o bin/longinos .
./bin/longinos
```

Para probar el mismo editor desde Edge, ejecuta `go run -tags web .` y abre [127.0.0.1:7319](http://127.0.0.1:7319). El explorador integrado de carpetas y los controles de ventana son exclusivos del escritorio. En la web se puede soltar un archivo o usar el selector del navegador.

## Equipo de IA

En **Configuración → Agentes de IA → Configurar** puedes usar sesiones de terminal, APIs y reglas locales en el mismo montaje. El modo inicial es Local. Cada función recuerda el proveedor y el modelo en este dispositivo. Las claves API se conservan en memoria hasta cerrar la aplicación.

### Usar una sesión de terminal sin introducir una clave API

1. Instala la CLI del proveedor que quieras usar e inicia sesión en la terminal con tu cuenta.
2. Pulsa **Detectar**. Longinos busca los ejecutables en PATH y en directorios habituales como `~/.local/bin`. Si cambiaste PATH con la aplicación abierta, reiníciala. **Detectado** solo indica que se encontró el programa.
3. Selecciona el proveedor en Guion, Montaje o Color. Deja el modelo vacío para emplear el predeterminado de la CLI. **Usar Guion para todos** copia su configuración a las tres funciones.
4. Si quieres verificar el acceso antes de crear un montaje, pulsa **Comprobar**. Se envía una solicitud breve al proveedor, que puede consumir cuota. La prueba no incluye el proyecto.
5. Pulsa **Crear montaje**. Una sesión por tarea puede consumir tres solicitudes simultáneas. Usa **Cancelar montaje** si necesitas detenerlo. El proveedor podría contabilizar solicitudes ya recibidas.

| Opción | Programa | Inicio de sesión |
| --- | --- | --- |
| Codex · CLI | `codex` | `codex login` con ChatGPT |
| Antigravity · agy | `agy` | `agy login` |
| Claude Code · CLI | `claude` | `claude auth login` |

Longinos entrega el texto por entrada estándar a procesos independientes, en carpetas temporales vacías. Utiliza Codex en modo efímero de solo lectura, [Antigravity en modo no interactivo](https://antigravity.google/docs/cli/headless/) con [permisos restringidos](https://antigravity.google/docs/permissions/) y [Claude Code](https://code.claude.com/docs/en/cli-reference) sin herramientas integradas. Las CLI administran sus propias sesiones y pueden conservar registros según su configuración. Longinos no lee sus credenciales ni cambia automáticamente a una API cuando fallan. La disponibilidad y los límites dependen de la cuenta de cada proveedor.

### Usar otros proveedores

Configura un proveedor y el identificador exacto del modelo por función. El programa coordina tres solicitudes concurrentes y aplica el resultado completo solo si todas las respuestas son válidas. No hay una llamada adicional a un coordinador de pago.

- **Local** usa reglas deterministas. No requiere IA, red ni suscripción.
- **Ollama** usa un modelo instalado por el usuario en 127.0.0.1, puerto 11434.
- **OpenAI**, **Gemini**, **OpenRouter** y **Groq** usan Chat Completions. **Claude** usa Messages. **Codex · API** usa Responses con un modelo compatible de OpenAI. Estos adaptadores requieren claves API y pueden generar cargos. No usan la sesión de ChatGPT.
- Los agentes reciben el prompt, su función y el número de escenas. No se envían los medios a los modelos. El montaje admite entre 1 y 24 escenas por solicitud.
- **Google Flow** copia el prompt si el portapapeles lo permite y abre Flow. Descarga e importa el clip resultante manualmente.

Los agentes eligen textos, duraciones y tratamientos de color sobre medios existentes. Los fondos de ejemplo se dibujan localmente. Esta versión no genera metraje nuevo con un modelo de vídeo. La captura en tiempo real puede perder fotogramas según el equipo y los códecs del WebView. La conversión admite hasta 512 MiB por captura. Los proyectos grandes requieren memoria adicional al empaquetar medios.

## Catálogo en Cloudflare Workers

El propietario puede publicar la última exportación de hasta 16 MiB y cambiar la visibilidad. **Privado** exige la clave de propietario. **Enlace** permite ver el vídeo a quien tenga la URL. **Público** lo incluye en el catálogo. Al aplicar permisos se genera otro identificador y se revoca el enlace anterior. No se revocan copias ya descargadas. Se comparte el vídeo renderizado, sin el proyecto editable.

Cada instalación puede gestionar su propio catálogo con un Durable Object SQLite. Configura un nombre único en `wrangler.jsonc`, inicia sesión en Wrangler y despliega en tu propia cuenta. Revisa las cuotas de Cloudflare antes de publicar.

```sh
npx wrangler deploy
npx wrangler secret put PUBLISH_KEY
```

Introduce una clave aleatoria larga por el canal de secretos de Wrangler y conserva una copia privada. En **Compartir** comprueba el servidor antes de introducir la clave. Nunca la incluyas en el repositorio ni la compartas con espectadores. El propietario de la instalación original puede usar **Cargar** para elegir `catalog.key` junto al ejecutable. Para otra instalación introduce su propia URL HTTPS y clave. El administrador es único y no hay cuentas de colaboración.

Para probar los permisos en un entorno local aislado, ejecuta `npx wrangler dev --local --ip 127.0.0.1 --port 8000 --var PUBLISH_KEY:test` y, en otra terminal, `node deploy/test.mjs`. El valor de prueba solo se utiliza en local.

## Licencia

Código MIT. Los iconos Lucide conservan sus [licencias](ui/LICENSE-lucide). FFmpeg se instala por separado.
