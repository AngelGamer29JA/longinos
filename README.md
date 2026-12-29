# Longinos

Editor de vídeo de escritorio en español con Wails v3, Go, Canvas y FFmpeg. Esta primera versión permite crear montajes cortos con imágenes y vídeos, trabajar sin cuenta y delegar guion, ritmo y color en tres agentes paralelos.

[Catálogo público](https://longinos-catalog.angeljamer29ja.workers.dev) · [Código fuente](https://github.com/AngelGamer29JA/longinos)

## Crear el primer vídeo

1. Prueba el montaje de ejemplo o selecciona **Archivo → Nuevo proyecto** y el número de escenas.
2. Importa tus medios y pulsa una miniatura para añadirla al final del montaje. Selecciona una escena para cambiar el título, color, duración o punto de inicio del vídeo. Los vídeos cortos se repiten para cubrir la duración.
3. Escribe una idea y pulsa **Crear montaje**. En modo local se separan las frases del prompt. Prueba «Amanecer cálido. Un viaje rápido. Al otro lado del valle. Vuelta a casa».
4. Arrastra las escenas para reordenarlas. Pulsa la regla para mover el cabezal y usa el menú contextual de un clip para dividirlo en segundos enteros o duplicarlo.
5. Elige 16:9, 9:16 o 1:1 y pulsa **Exportar → Renderizar → Guardar vídeo**. Mantén visible la ventana mientras graba. El escritorio guarda en la carpeta Longinos de tu directorio personal. El modo web usa las descargas del navegador.
6. Guarda el proyecto editable en formato `.longinos`. Contiene los medios importados y el prompt. Las claves de los proveedores y del catálogo se excluyen.

| Acción | Atajo |
| --- | --- |
| Reproducir o pausar | Espacio |
| Abrir o guardar | Ctrl O / Ctrl S |
| Deshacer o rehacer | Ctrl Z / Ctrl Mayús Z |
| Dividir o quitar escena | S / Supr |
| Ajustar zoom | Flechas con el deslizador enfocado |

## Compilación en Linux

Se probó en Linux Mint con Go 1.26.10, GTK 4 y WebKitGTK 6. Instala FFmpeg con H.264, AAC, VP9 y Opus en el PATH o junto al ejecutable. La interfaz está integrada en el binario. No necesita un servidor de desarrollo de Node.

```sh
go mod download
go test -tags web ./...
mkdir -p bin
CGO_ENABLED=0 go build -tags purego -o bin/longinos .
./bin/longinos
```

Para probar el mismo editor desde Edge, ejecuta `go run -tags web .` y abre [127.0.0.1:7319](http://127.0.0.1:7319). El explorador integrado de carpetas y los controles de ventana son exclusivos del escritorio. En la web se puede soltar un archivo o usar el selector del navegador.

## Equipo de IA

Configura un proveedor y el identificador exacto del modelo por función. El programa coordina tres solicitudes concurrentes y aplica el resultado completo solo si todas las respuestas son válidas. No hay una llamada adicional a un coordinador de pago.

- **Local** usa reglas deterministas. No requiere IA, red ni suscripción.
- **Ollama** usa un modelo instalado por el usuario en 127.0.0.1, puerto 11434.
- **OpenAI**, **Gemini**, **OpenRouter** y **Groq** usan Chat Completions. **Claude** usa Messages. **Codex** usa Responses con un modelo compatible de OpenAI. Estos adaptadores requieren claves API y pueden generar cargos. No usan la sesión de ChatGPT.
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
