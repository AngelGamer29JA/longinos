let audioCtx, mix, activeExport;
const exportVideo = (fmt) => ["mp4", "webm", "mov"].includes(fmt);
function exportPlan() {
  const fmt = $("format").value,
    span = $("spanMode").value,
    video = exportVideo(fmt);
  const from =
    span === "clip"
      ? at(selected)
      : span === "range"
        ? Number($("fromSec").value)
        : 0;
  const to =
    span === "clip"
      ? at(selected + 1)
      : span === "range"
        ? Number($("toSec").value)
        : total();
  const seconds = to - from;
  const fps = fmt === "gif" ? 12 : +$("fps").value;
  const res = fmt === "gif" || fmt === "wav" ? 360 : +$("resolution").value;
  const ratio = $("ratio").value;
  const width = ratio === "16:9" ? (res * 16) / 9 : res,
    height = ratio === "9:16" ? (res * 16) / 9 : res;
  const quality = $("quality").value;
  const rate = Math.round(
    Math.min(
      68000000,
      Math.max(
        550000,
        width *
          height *
          fps *
          { high: 0.29, balanced: 0.17, small: 0.088 }[quality],
      ),
    ),
  );
  const hasVideo = clips.some(
    (c, i) =>
      at(i) < to &&
      at(i + 1) > from &&
      assets[c.id].el instanceof HTMLVideoElement,
  );
  const sound =
    hasVideo && (fmt === "wav" || (video && $("audioMode").value === "on"));
  return {
    fmt,
    span,
    from,
    to,
    seconds,
    fps,
    width,
    height,
    quality,
    rate,
    sound,
    video,
  };
}
function describeExport() {
  const {
    fmt,
    span,
    from,
    to,
    seconds,
    fps,
    width,
    height,
    video,
    rate,
    sound,
  } = exportPlan();
  const still = fmt === "png",
    audio = fmt === "wav";
  $("spanLabel").hidden = still;
  $("rangeRow").hidden = still || span !== "range";
  $("fpsLabel").hidden =
    $("audioLabel").hidden =
    $("qualityLabel").hidden =
      !video;
  $("resLabel").hidden = !(video || still);
  const invalid =
    !still &&
    (seconds < 0.099 || from < 0 || to > total() || !Number.isFinite(seconds));
  $("exportSummary").textContent = audio
    ? "WAV · PCM 16 bits · 48 kHz"
    : width + " × " + height + (still ? " · PNG" : " · " + fps + " fps");
  $("estimate").textContent = still
    ? "Fotograma en " + time.toFixed(2) + " s"
    : invalid
      ? "Intervalo no válido"
      : seconds.toFixed(1) + " s · " + (sound ? "Con audio" : "Sin audio");
  const mb = ((rate + 192000) * seconds) / 8388608;
  let help = "Captura en tiempo real. Mantén visible la ventana.";
  if (still)
    help =
      "Se guardará el fotograma del cabezal con el título y el color actuales.";
  else if (invalid)
    help =
      "Indica un intervalo de al menos 0,1 s dentro de los " +
      total() +
      " s del montaje.";
  else if (audio && !sound)
    help = "Selecciona un intervalo que incluya vídeo con audio.";
  else if (mb > 480)
    help =
      "La captura podría superar 512 MiB. Reduce el intervalo, la resolución o la calidad.";
  else if (fmt === "gif")
    help =
      "Animación en bucle a 12 fps y sin audio. Para archivos ligeros, elige un intervalo corto.";
  else if (video)
    help +=
      " Captura estimada de " + mb.toFixed(1) + " MiB antes de comprimir.";
  $("exportHelp").textContent = help;
  $("render").disabled = invalid || (audio && !sound) || !!activeExport;
  $("render").textContent = still ? "Capturar fotograma" : "Renderizar";
  $("exportThumb").src =
    assets[
      clips[
        still
          ? selected
          : Math.max(
              0,
              clips.findIndex((_, i) => at(i + 1) > from),
            )
      ].id
    ].thumb;
}
$("export").onclick = () => {
  pause();
  $("outputName").value = $("name").value || "Longinos";
  $("fromSec").value = 0;
  $("toSec").value = total();
  $("fromSec").max = total() - 0.1;
  $("toSec").max = total();
  $("progress").textContent = "";
  $("result").hidden = true;
  describeExport();
  $("output").showModal();
};
$("exportSetup").onchange = $("exportSetup").oninput = () => {
  if (activeExport) return;
  $("progress").textContent = "";
  $("result").hidden = true;
  describeExport();
};
function abortExport() {
  if (!activeExport) return;
  activeExport.abort();
  if (recording) {
    pause();
    recording = false;
    if (rec?.state === "recording") rec.stop();
  }
}
$("cancel").onclick = () =>
  activeExport ? abortExport() : $("output").close();
$("output").onclose = abortExport;
$("output").oncancel = (e) => {
  if (activeExport) {
    e.preventDefault();
    abortExport();
  }
};
function exportBusy(busy) {
  $("exportSetup").inert = busy;
  $("bar").hidden = !busy;
  $("render").hidden = busy;
  $("cancel").textContent = busy ? "Cancelar" : "Cerrar";
  $("outputTitle").querySelector("button").disabled = busy;
}
async function captureVideo(plan, signal) {
  const { from, to, sound, fps, rate, seconds } = plan;
  seek(from);
  const stream = stage.captureStream(fps);
  try {
    if (sound) {
      audioCtx ??= new AudioContext();
      await audioCtx.resume();
      mix ??= audioCtx.createMediaStreamDestination();
      for (const a of assets) {
        if (a.el instanceof HTMLVideoElement && !a.source) {
          a.source = audioCtx.createMediaElementSource(a.el);
          a.source.connect(audioCtx.destination);
          a.source.connect(mix);
        }
      }
      stream.addTrack(mix.stream.getAudioTracks()[0]);
    }
    const first = assets[clips[selected].id].el;
    if (first.seeking)
      await new Promise((ok) => {
        first.addEventListener("seeked", ok, { once: true });
        setTimeout(ok, 1500);
      });
    signal.throwIfAborted();
    const chunks = [];
    rec = new MediaRecorder(stream, { videoBitsPerSecond: rate });
    let size = 0;
    await new Promise((ok, fail) => {
      rec.onstop = ok;
      rec.onerror = () =>
        fail(
          Error(
            "El dispositivo no admite esta captura. Prueba una resolución inferior.",
          ),
        );
      rec.ondataavailable = (e) => {
        size += e.data.size;
        if (size > 510 * 1048576) {
          fail(
            Error("Captura demasiado grande. Prueba un intervalo más corto."),
          );
          return;
        }
        chunks.push(e.data);
      };
      rec.start(500);
      recording = true;
      play(to, (t) => {
        const percent = Math.round(((t - from) / seconds) * 100);
        $("bar").firstElementChild.style.width = percent + "%";
        $("progress").textContent =
          "Capturando · " +
          percent +
          " % · " +
          Math.ceil(to - t) +
          " s restantes";
      });
    });
    signal.throwIfAborted();
    return new Blob(chunks);
  } finally {
    if (recording && rec?.state === "recording") rec.stop();
    recording = false;
    pause();
    stream.getVideoTracks().forEach((t) => t.stop());
  }
}
$("render").onclick = async () => {
  if (activeExport || $("render").disabled) return;
  const plan = exportPlan(),
    { fmt, width, height } = plan;
  const savedTime = time;
  const filename =
    ($("outputName")
      .value.trim()
      .replace(/[\\/:*?"<>|]/g, "_") || "Longinos") +
    "." +
    fmt;
  const { signal } = (activeExport = new AbortController());
  $("result").hidden = true;
  $("bar").firstElementChild.style.width = "0";
  const logged = noteExport(plan, filename);
  exportBusy(true);
  try {
    stage.width = width;
    stage.height = height;
    draw();
    let blob;
    if (fmt === "png") {
      blob = await new Promise((resolve) => stage.toBlob(resolve, "image/png"));
    } else {
      const capture = await captureVideo(plan, signal);
      $("bar").classList.add("converting");
      $("progress").textContent =
        "Codificando " + fmt.toUpperCase() + " con FFmpeg…";
      const body = new FormData();
      body.append("format", fmt);
      body.append("durationMs", String(Math.round(plan.seconds * 1000)));
      body.append("film", capture, "capture");
      body.append("fps", String(plan.fps));
      body.append("quality", plan.quality);
      body.append("audio", plan.sound ? "on" : "off");
      const response = await api("render", body, signal);
      blob = new Blob([await response.blob()], {
        type: {
          mp4: "video/mp4",
          webm: "video/webm",
          mov: "video/quicktime",
          wav: "audio/wav",
          gif: "image/gif",
        }[fmt],
      });
    }
    signal.throwIfAborted();
    if (!blob?.size)
      throw Error("No se generó el archivo. Prueba otra resolución.");
    logged("Exportado", blob.size);
    film = plan.video ? blob : undefined;
    $("progress").textContent =
      filename +
      " · " +
      (blob.size / 1048576).toFixed(2) +
      " MiB" +
      (film?.size > 16777216
        ? " · Supera el límite de 16 MiB del catálogo."
        : "");
    $("result").hidden = false;
    $("result").onclick = () =>
      download(blob, filename).catch((e) => notice(e.message));
  } catch (e) {
    logged(signal.aborted ? "Cancelado" : "Error", 0);
    $("progress").textContent = signal.aborted
      ? "Exportación cancelada."
      : e.message;
  } finally {
    $("bar").classList.remove("converting");
    activeExport = null;
    exportBusy(false);
    $("ratio").onchange();
    seek(savedTime);
    describeExport();
  }
};
