const $ = (id) => document.getElementById(id),
  icon = (k) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    icons[k] +
    "</svg>";
document
  .querySelectorAll("[data-i]")
  .forEach((e) => e.insertAdjacentHTML("afterbegin", icon(e.dataset.i)));
const button = (parent, text, fn) => {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  $(parent).append(b);
  return b;
};
const stage = $("stage"),
  ctx = stage.getContext("2d"),
  assets = [],
  historyStack = [],
  future = [];
let clips = [],
  selected = 0,
  time = 0,
  playing = false,
  tick,
  start,
  recording = false,
  film,
  rec;
const total = () => clips.reduce((n, c) => n + c.Seconds, 0),
  at = (i) => clips.slice(0, i).reduce((n, c) => n + c.Seconds, 0);
const pad = (n) => String(n).padStart(2, "0"),
  clock = (n) => pad(Math.floor(n / 60)) + ":" + pad(Math.floor(n % 60));
function scenery(k) {
  const el = document.createElement("canvas");
  el.width = 1280;
  el.height = 720;
  const g = el.getContext("2d"),
    colors = [
      ["#575b87", "#fe9c71", "#ffe3a6", "#141629"],
      ["#133656", "#73b5c1", "#f7eba6", "#081d33"],
      ["#2c214b", "#bd7186", "#ffbc82", "#17132b"],
      ["#613124", "#f56439", "#ffca70", "#221416"],
    ][k];
  let seed = 873 + k,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grad = g.createLinearGradient(0, 0, 0, 540);
  colors.slice(0, 3).forEach((c, i) => grad.addColorStop(i / 2, c));
  g.fillStyle = grad;
  g.fillRect(0, 0, 1280, 720);
  const sun = [920, 430, 650, 760][k];
  g.fillStyle = "#fff1bd";
  g.shadowColor = "#ffd988";
  g.shadowBlur = 65;
  g.beginPath();
  g.arc(sun, 260, 90, 0, 7);
  g.fill();
  g.shadowBlur = 0;
  for (let i = 0; i < 80; i++) {
    g.fillStyle = "rgba(255,236,188,.08)";
    g.fillRect(rand() * 1280, rand() * 360, rand() * 280, rand() * 4);
  }
  for (let n = 0; n < 8; n++) {
    let phase = rand() * 8;
    g.globalAlpha = 0.19 + n * 0.11;
    g.fillStyle = colors[3];
    g.beginPath();
    g.moveTo(0, 720);
    let noise = 0;
    for (let x = 0; x <= 1280; x++) {
      noise = 0.977 * noise + (rand() - 0.5) * 7;
      let y =
        307 +
        n * 56 +
        noise +
        64 * Math.sin(x / 172 + phase) +
        31 * Math.sin(x / 71 + phase) +
        11 * Math.sin(x / 23 + phase) -
        Math.abs(640 - x) * 0.14;
      g.lineTo(x, y);
      if (n >= 5 && rand() < 0.21) {
        let h = rand() * 12 * (n - 4);
        g.lineTo(x + 3, y - h);
        g.lineTo(x + 6, y);
      }
    }
    g.lineTo(1280, 720);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    let x = rand() * 350 + 140,
      y = rand() * 110 + 90;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 6, y - 1, x + 10, y + 6);
    g.quadraticCurveTo(x + 13, y - 2, x + 22, y - 4);
    g.stroke();
  }
  let pixels = g.getImageData(0, 0, 1280, 720);
  for (let i = 0; i < pixels.data.length; i += 4) {
    let z = rand() * 16 - 8;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += z;
  }
  g.putImageData(pixels, 0, 0);
  return el;
}
function asset(el, name, file) {
  let thumb = document.createElement("canvas");
  thumb.width = 288;
  thumb.height = 162;
  thumb.getContext("2d").drawImage(el, 0, 0, 288, 162);
  assets.push({ el, name, file, thumb: thumb.toDataURL("image/jpeg") });
}
function clip(id, Title = "") {
  return { id, Title, Look: "natural", Seconds: 4, offset: 0 };
}
["Alba", "Cumbres", "Bruma", "Ocaso"].forEach((n, i) => {
  asset(scenery(i), n);
  clips.push(
    clip(
      i,
      ["Horizontes", "Entre montañas", "Tras la luz", "El último sol"][i],
    ),
  );
});
function draw() {
  let c = clips[selected],
    el = assets[c.id].el,
    w = stage.width,
    h = stage.height,
    t = Math.max(0, time - at(selected)),
    video = el instanceof HTMLVideoElement;
  if (video) {
    let pos = (c.offset + t) % el.duration;
    if (Math.abs(el.currentTime - pos) > 0.22 && !el.seeking) {
      el.currentTime = pos;
    }
    if (playing && el.paused) el.play().catch(() => {});
  }
  let sw = el.videoWidth || el.width,
    sh = el.videoHeight || el.height,
    scale = Math.max(w / sw, h / sh) * (video ? 1 : 1 + (0.08 * t) / c.Seconds);
  ctx.save();
  ctx.filter =
    {
      warm: "sepia(.45) saturate(1.4)",
      cool: "hue-rotate(28deg)",
      mono: "grayscale(1)",
    }[c.Look] || "none";
  ctx.drawImage(
    el,
    (w - sw * scale) / 2,
    (h - sh * scale) / 2,
    sw * scale,
    sh * scale,
  );
  ctx.restore();
  if (c.Title) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.shadowColor = "#100d20a0";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#fff9ed";
    ctx.font = "italic " + Math.round(w * 0.102) + "px Georgia,serif";
    ctx.fillText(c.Title, w / 2, h * 0.585, w * 0.86);
    ctx.restore();
  }
  $("clock").textContent = clock(time) + " / " + clock(total());
  $("head").style.left = (100 * time) / total() + "%";
}
function pause() {
  playing = false;
  cancelAnimationFrame(tick);
  assets.forEach((a) => a.el.pause?.());
  $("play").innerHTML = icon("play");
}
function inspect() {
  let c = clips[selected];
  $("scene").textContent = "Escena " + pad(selected + 1);
  $("caption").value = c.Title;
  $("seconds").value = c.Seconds;
  $("look").value = c.Look;
  $("look").dispatchEvent(new Event("input", { bubbles: true }));
  $("offset").value = c.offset;
  $("trim").hidden = !(assets[c.id].el instanceof HTMLVideoElement);
  Array.from($("clips").children).forEach((b, j) =>
    b.classList.toggle("sel", j === selected),
  );
}
function seek(t) {
  pause();
  time = Math.max(0, Math.min(t, total() - 0.001));
  selected = clips.findIndex((c, i) => time < at(i + 1));
  inspect();
  draw();
}
function update(i = selected) {
  $("media").replaceChildren();
  $("clips").replaceChildren();
  $("ruler").replaceChildren();
  $("count").textContent = assets.length;
  $("total").textContent =
    clips.length +
    (clips.length === 1 ? " escena · " : " escenas · ") +
    clock(total());
  assets.forEach(({ name, thumb }, id) => {
    let b = button("media", name, () =>
      change(() => {
        clips.push(clip(id));
        return clips.length - 1;
      }),
    );
    let im = new Image();
    im.src = thumb;
    b.prepend(im);
    b.title = name;
  });
  $("track").style.minWidth = Math.max(total() * 23, clips.length * 84) + "px";
  clips.forEach((c, i) => {
    let b = button("clips", "", () => seek(at(i))),
      width = (c.Seconds / total()) * 100 + "%";
    b.style.width = width;
    b.draggable = true;
    b.setAttribute(
      "aria-label",
      "Escena " + (i + 1) + " · " + (c.Title || assets[c.id].name),
    );
    b.ondragstart = (e) => {
      pause();
      e.dataTransfer.setData("application/x-longinos", String(i));
      e.dataTransfer.effectAllowed = "move";
    };
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      const from = e.dataTransfer.getData("application/x-longinos");
      if (!/^\d+$/.test(from) || !clips[+from]) return;
      e.preventDefault();
      e.stopPropagation();
      if (+from !== i) {
        change(() => {
          clips.splice(i, 0, ...clips.splice(+from, 1));
          return i;
        });
      }
    };
    let d = document.createElement("div");
    d.style.backgroundImage = "url(" + assets[c.id].thumb + ")";
    let s = document.createElement("span");
    s.textContent = "T  " + (c.Title || "Sin título");
    b.append(d, s);
    let mark = document.createElement("div");
    mark.style.width = width;
    mark.textContent = clock(at(i));
    $("ruler").append(mark);
  });
  seek(at(Math.max(0, Math.min(i, clips.length - 1))));
}
function change(fn) {
  pause();
  future.length = 0;
  historyStack.push(structuredClone({ clips, selected }));
  if (historyStack.length > 80) historyStack.shift();
  const i = fn();
  update(i ?? selected);
}
$("undo").onclick = () => {
  const last = historyStack.pop();
  if (last) {
    future.push(structuredClone({ clips, selected }));
    clips = last.clips;
    update(last.selected);
  }
};
$("caption").onchange = (e) =>
  change(() => {
    clips[selected].Title = e.target.value;
  });
$("seconds").onchange = (e) =>
  change(() => {
    clips[selected].Seconds = Math.max(
      1,
      Math.min(60, Math.round(+e.target.value)),
    );
  });
$("offset").onchange = (e) =>
  change(() => {
    clips[selected].offset = Math.max(0, +e.target.value);
  });
$("look").onchange = (e) =>
  change(() => {
    clips[selected].Look = e.target.value;
  });
$("remove").onclick = () => {
  if (clips.length > 1) {
    change(() => {
      clips.splice(selected, 1);
    });
  }
};
$("duplicate").onclick = () =>
  change(() => {
    clips.splice(selected, 0, { ...clips[selected] });
    return selected + 1;
  });
function move(d) {
  let i = selected + d;
  if (clips[i]) {
    change(() => {
      clips.splice(i, 0, ...clips.splice(selected, 1));
      return i;
    });
  }
}
$("left").onclick = () => move(-1);
$("right").onclick = () => move(1);
$("ratio").onchange = () => {
  stage.width = $("ratio").value === "16:9" ? 1280 : 720;
  stage.height = $("ratio").value === "9:16" ? 1280 : 720;
  draw();
};
$("full").onclick = () => stage.requestFullscreen();
$("ruler").onclick = (e) =>
  seek(
    ((e.clientX - $("ruler").getBoundingClientRect().left) /
      $("ruler").offsetWidth) *
      total(),
  );
$("back").onclick = () => seek(at(Math.max(0, selected - 1)));
$("next").onclick = () => seek(at(Math.min(clips.length - 1, selected + 1)));
function play() {
  if (playing) return pause();
  if (time >= total() - 0.01) seek(0);
  playing = true;
  start = performance.now() - time * 1000;
  $("play").innerHTML = icon("pause");
  function frame() {
    time = Math.min(total(), (performance.now() - start) / 1000);
    if (time >= at(selected + 1) && selected + 1 < clips.length) {
      assets[clips[selected].id].el.pause?.();
      selected++;
      inspect();
    }
    draw();
    if (recording) {
      $("progress").textContent =
        "Capturando · " + Math.floor((time / total()) * 100) + "%";
    }
    if (time < total()) tick = requestAnimationFrame(frame);
    else {
      pause();
      if (recording) rec.stop();
    }
  }
  frame();
}
$("play").onclick = play;
async function load(file) {
  const video = file.type.startsWith("video/"),
    el = video ? document.createElement("video") : new Image();
  if (video) {
    el.loop = true;
    el.playsInline = true;
    el.preload = "auto";
  }
  await new Promise((ok, fail) => {
    el[video ? "onloadeddata" : "onload"] = ok;
    el.onerror = () => fail(Error("Formato incompatible: " + file.name));
    el.src = URL.createObjectURL(file);
  });
  if (video) {
    el.onseeked = () => {
      if (!playing && assets[clips[selected].id]?.el === el) draw();
    };
  }
  asset(el, file.name, file);
}
async function imports(list) {
  for (const f of list) {
    try {
      await load(f);
    } catch (e) {
      notice(e.message);
    }
  }
  update();
}
$("add").onclick = () => browse("media", imports);
$("files").onchange = (e) => imports([...e.target.files]);
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (
    !document.querySelector("dialog[open]") &&
    !recording &&
    e.dataTransfer.files.length
  ) {
    const file = e.dataTransfer.files[0];
    if (file.name.toLowerCase().endsWith(".longinos")) openProject(file);
    else if (document.body.classList.contains("at-home"))
      notice(
        "Abre un archivo .longinos o crea un proyecto para importar medios.",
      );
    else imports(e.dataTransfer.files);
  }
};
const roles = ["Guion", "Montaje", "Color"];
roles.forEach((name, i) => {
  const b = button("agents", "", () => $("config").showModal());
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML =
    "<select>" +
    [
      "Local",
      "Ollama",
      "OpenAI",
      "Codex",
      "Claude",
      "Gemini",
      "OpenRouter",
      "Groq",
    ]
      .map((n) => "<option>" + n + "</option>")
      .join("") +
    '</select><input placeholder="Modelo" aria-label="Modelo"><input type=password placeholder="Clave API" autocomplete="off">';
  $("models").append(name, row);
  const select = row.firstChild;
  select.onchange = () => {
    b.innerHTML =
      icon(["type", "timer", "palette"][i]) +
      name +
      "<span>" +
      select.value +
      "</span>";
    row.querySelectorAll("input")[0].disabled = select.value === "Local";
    row.querySelectorAll("input")[1].disabled = ["Local", "Ollama"].includes(
      select.value,
    );
    row.querySelectorAll("input")[1].value = "";
    row.querySelectorAll("input")[0].value = "";
  };
  select.onchange();
});
$("settings").onclick = () => $("config").showModal();
async function api(path, body) {
  const res = await fetch("/" + path, {
    method: "POST",
    body,
    headers: { "X-Longinos": "1" },
  });
  if (!res.ok) throw Error(await res.text());
  return res;
}
$("plan").onclick = async () => {
  const agents = [...$("models").querySelectorAll(".row")].map((row) => {
    const [p, m, k] = row.querySelectorAll("select,input");
    return { provider: p.value, model: m.value, key: k.value };
  });
  let before = JSON.stringify(clips);
  $("plan").disabled = true;
  $("status").textContent = "Guion, montaje y color en paralelo…";
  try {
    let a = await (
      await api(
        "agents",
        JSON.stringify({
          prompt: $("brief").value,
          count: clips.length,
          agents,
        }),
      )
    ).json();
    if (before !== JSON.stringify(clips)) {
      throw Error("El montaje cambió. Vuelve a intentarlo.");
    }
    change(() => {
      clips = clips.map((c, i) => ({ ...c, ...a[i] }));
      return 0;
    });
    $("status").textContent = "Montaje aplicado · " + total() + " s";
  } catch (e) {
    $("status").textContent = e.message;
  } finally {
    $("plan").disabled = false;
  }
};
$("flow").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("brief").value);
    $("status").textContent =
      "Prompt copiado · Importa después el vídeo de Flow";
  } catch {}
  if (location.hostname === "127.0.0.1") {
    window.open("https://labs.google/fx/tools/flow", "_blank", "noopener");
  } else await api("flow", "");
};
update();
async function download(blob, name) {
  if (location.hostname !== "127.0.0.1") {
    const r = await api("save?ext=" + name.split(".").pop(), blob);
    notice("Guardado en " + (await r.text()));
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$("save").onclick = async () => {
  const data = {
    id: projectID,
    name: $("name").value,
    brief: $("brief").value,
    ratio: $("ratio").value,
    clips: structuredClone(clips),
    files: [],
  };
  for (const { file } of assets.slice(4)) {
    const url = await new Promise((ok, fail) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result);
      reader.onerror = fail;
      reader.readAsDataURL(file);
    });
    data.files.push({ name: file.name, url });
  }
  try {
    await download(new Blob([JSON.stringify(data)]), "proyecto.longinos");
    cleanState = signature();
    await studioPrefs.remember(data.id, data);
  } catch (e) {
    notice(e.message);
  }
};
$("open").onclick = () => browse("project", ([file]) => openProject(file));
async function openProject(f, existingID) {
  if (!f || !(await allowReplace())) return;
  const n = assets.length;
  try {
    const data = JSON.parse(await f.text());
    if (
      !Array.isArray(data.clips) ||
      !data.clips.length ||
      !Array.isArray(data.files) ||
      !["16:9", "9:16", "1:1"].includes(data.ratio) ||
      typeof data.name !== "string" ||
      typeof data.brief !== "string"
    )
      throw Error();
    for (const c of data.clips) {
      if (
        !Number.isInteger(c.id) ||
        c.id < 0 ||
        c.id >= 4 + data.files.length ||
        typeof c.Title !== "string" ||
        !Number.isFinite(c.offset) ||
        !Number.isInteger(c.Seconds) ||
        c.Seconds < 1 ||
        c.Seconds > 60
      )
        throw Error();
    }
    for (const item of data.files) {
      if (!/^data:(video|image)\//.test(item.url)) throw Error();
      let blob = await (await fetch(item.url)).blob();
      await load(new File([blob], item.name, { type: blob.type }));
    }
    pause();
    assets.splice(4, n - 4).forEach((a) => URL.revokeObjectURL(a.el.src));
    clearEdits();
    projectID =
      existingID || (/^[a-f0-9-]{36}$/.test(data.id) ? data.id : makeID());
    clips = data.clips;
    $("name").value = data.name;
    $("brief").value = data.brief;
    $("ratio").value = data.ratio;
    update(0);
    $("ratio").dispatchEvent(new Event("change", { bubbles: true }));
    cleanState = signature();
    window.hideHome();
    await studioPrefs.remember(projectID, data);
  } catch {
    assets.splice(n);
    notice("Proyecto inválido o formato incompatible");
  }
}
let audioCtx, mix;
$("export").onclick = () => {
  $("output").showModal();
};
$("cancel").onclick = () => $("output").close();
$("output").onclose = () => {
  if (recording) {
    recording = false;
    pause();
    if (rec.state === "recording") rec.stop();
  }
};
$("render").onclick = async () => {
  const fmt = $("format").value;
  $("render").disabled = true;
  $("result").hidden = true;
  try {
    seek(0);
    const stream = stage.captureStream(30);
    if (assets.some((a) => a.el instanceof HTMLVideoElement)) {
      audioCtx ??= new AudioContext();
      await audioCtx.resume();
      mix ??= audioCtx.createMediaStreamDestination();
      for (let a of assets) {
        if (a.el instanceof HTMLVideoElement && !a.source) {
          a.source = audioCtx.createMediaElementSource(a.el);
          a.source.connect(audioCtx.destination);
          a.source.connect(mix);
        }
      }
      stream.addTrack(mix.stream.getAudioTracks()[0]);
    }
    const chunks = [];
    rec = new MediaRecorder(stream, { videoBitsPerSecond: 4500000 });
    rec.ondataavailable = (e) => chunks.push(e.data);
    recording = true;
    await new Promise((ok, fail) => {
      rec.onstop = ok;
      rec.onerror = fail;
      rec.start(500);
      play();
    });
    stream.getVideoTracks().forEach((t) => t.stop());
    if (!recording) return;
    recording = false;
    $("progress").textContent = "Convirtiendo con FFmpeg…";
    const form = new FormData();
    form.append("format", fmt);
    form.append("film", new Blob(chunks), "film");
    let response = await api("render", form);
    film = new Blob([await response.blob()], {
      type: "video/" + (fmt === "mov" ? "quicktime" : fmt),
    });
    $("progress").textContent =
      "Listo · " + (film.size / 1048576).toFixed(2) + " MiB";
    $("result").hidden = false;
    $("result").onclick = () =>
      download(film, "Longinos." + fmt).catch((e) => notice(e.message));
  } catch (e) {
    recording = false;
    pause();
    $("progress").textContent = e.message;
  } finally {
    $("render").disabled = false;
  }
};
$("share").onclick = () => {
  $("publish").showModal();
  if ($("secret").value) refresh();
};
$("server").value = "https://longinos-catalog.angeljamer29ja.workers.dev";
$("server").oninput = () => {
  $("secret").value = "";
  $("mine").replaceChildren();
};
function server() {
  const u = new URL($("server").value);
  if (u.protocol !== "https:" && u.hostname !== "127.0.0.1") {
    throw Error("Usa HTTPS");
  }
  return u.origin;
}
async function catalog(path, method = "GET", body) {
  const r = await fetch(server() + path, {
    method,
    body,
    redirect: "error",
    headers: { Authorization: "Bearer " + $("secret").value.trim() },
  });
  if (!r.ok) {
    throw Error("Catálogo · " + r.status + " " + (await r.text()).slice(0, 80));
  }
  return r;
}
async function refresh() {
  $("mine").replaceChildren();
  try {
    const list = await (await catalog("/mine")).json();
    for (const { name, mode, id } of list) {
      const p = document.createElement("p");
      p.textContent = name + " · " + mode;
      $("mine").append(p);
      if (mode !== "private") {
        const link = document.createElement("input");
        link.readOnly = true;
        link.value = server() + "/" + id;
        link.onclick = () => link.select();
        $("mine").append(link);
        button("mine", "Copiar", () =>
          navigator.clipboard.writeText(link.value),
        );
      }
      button("mine", "Descargar", async () => {
        const data = await (await catalog("/film/" + id)).blob();
        download(
          data,
          "Longinos." +
            {
              "video/quicktime": "mov",
              "video/mp4": "mp4",
              "video/webm": "webm",
            }[data.type],
        );
      });
      button("mine", "Aplicar visibilidad y revocar enlace", () =>
        mutate("/film/" + id + "?mode=" + $("visibility").value, "PATCH"),
      );
    }
  } catch (e) {
    $("message").textContent = e.message;
  }
}
async function mutate(path, method, body) {
  try {
    $("message").textContent = "Procesando…";
    await catalog(path, method, body);
    $("message").textContent = "Actualizado";
    await refresh();
  } catch (e) {
    $("message").textContent = e.message;
  }
}
$("secret").onchange = refresh;
$("send").onclick = () => {
  if (!film || film.size > 16777216) {
    return ($("message").textContent =
      "Exporta primero un vídeo de hasta 16 MiB.");
  }
  mutate(
    "/film?name=" +
      encodeURIComponent($("name").value) +
      "&mode=" +
      $("visibility").value,
    "POST",
    film,
  );
};

function clearEdits() {
  historyStack.length = future.length = 0;
  film = undefined;
  $("result").hidden = true;
  $("progress").textContent = "";
  $("message").textContent = "";
}
$("redo").onclick = () => {
  const next = future.pop();
  if (!next) return;
  historyStack.push(structuredClone({ clips, selected }));
  clips = next.clips;
  update(next.selected);
};
$("split").onclick = () => {
  const cut = Math.round(time - at(selected)),
    c = clips[selected];
  if (cut <= 0 || cut >= c.Seconds) {
    $("status").textContent =
      "Sitúa el cabezal dentro de la escena para dividirla.";
    return;
  }
  change(() => {
    clips.splice(selected + 1, 0, {
      ...c,
      Seconds: c.Seconds - cut,
      offset: c.offset + cut,
    });
    c.Seconds = cut;
    return selected + 1;
  });
};
const setup = document.createElement("dialog");
setup.setAttribute("aria-labelledby", "new-title");
setup.innerHTML =
  '<form method="dialog"><h2 id="new-title">Nuevo proyecto</h2><label>Nombre<input id="projectTitle" required maxlength="100" value="Sin título"></label><label>Escenas iniciales<input id="initialCount" type="number" min="1" max="24" value="4" required></label><p>Se cerrará el montaje actual y se perderán los cambios sin guardar.</p><div class="actions"><button type="button" id="cancelNew">Cancelar</button><button type="submit" class="hot">Crear proyecto</button></div></form>';
document.body.append(setup);
$("cancelNew").onclick = () => setup.close();
$("newProject").onclick = () => {
  pause();
  $("initialCount").value = studioPrefs.get().scenes;
  $("projectTitle").value = "Sin título";
  setup.querySelector("p").textContent =
    cleanState !== signature()
      ? "Se perderán los cambios sin guardar."
      : "Elige el número de escenas para tu primer montaje.";
  setup.showModal();
  $("projectTitle").select();
};
setup.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  setup.close();
  pause();
  clearEdits();
  assets.splice(4).forEach((a) => URL.revokeObjectURL(a.el.src));
  clips = Array.from({ length: Number($("initialCount").value) }, (_, i) =>
    clip(i % 4),
  );
  $("name").value = $("projectTitle").value.trim() || "Sin título";
  $("brief").value = "";
  projectID = makeID();
  $("ratio").value = studioPrefs.get().ratio;
  $("status").textContent = "Añade medios o describe tu vídeo";
  update(0);
  $("ratio").dispatchEvent(new Event("change", { bubbles: true }));
  cleanState = signature();
  window.hideHome();
  $("brief").focus();
};
$("loadKey").onclick = () =>
  browse("key", async ([f]) => {
    if (!f || f.size > 1024) return notice("Clave inválida");
    $("secret").value = (await f.text()).trim();
    $("message").textContent = "";
    await refresh();
  });
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || document.querySelector("dialog[open]") || recording)
    return;
  const editing = e.target.closest(
    "input,textarea,select,[contenteditable=true],[role=listbox]",
  );
  const cmd = e.ctrlKey || e.metaKey,
    key = e.key.toLowerCase();
  if (document.body.classList.contains("at-home")) {
    if (cmd && ["o", "n"].includes(key)) {
      e.preventDefault();
      $(key === "o" ? "open" : "newProject").click();
    }
    return;
  }
  if (editing && !(cmd && ["s", "o"].includes(key))) return;
  const action = cmd
    ? { s: "save", o: "open", z: e.shiftKey ? "redo" : "undo", y: "redo" }[key]
    : { s: "split", delete: "remove", " ": "play" }[key];
  if (!action || e.altKey || (key === " " && e.target.closest("button")))
    return;
  e.preventDefault();
  if (editing) e.target.blur();
  $(action).click();
});

const extraStyles = document.createElement("style");
extraStyles.textContent = `
.notice{position:fixed;z-index:9999;bottom:24px;left:50%;transform:translateX(-50%);max-width:80%;background:#303039;color:#fff;border:1px solid #51505c;border-radius:10px;padding:13px 20px;box-shadow:0 4px 24px #0006;overflow-wrap:anywhere}
.browser{width:min(680px,94vw)}
.browser .roots{display:flex;gap:5px;flex-wrap:wrap}
.browser .roots button[aria-pressed=true],.browser .entries button[aria-pressed=true]{color:var(--accent);background:#392d29}
.browser .entries{height:clamp(145px,34vh,390px);overflow:auto;background:#101115;border-radius:8px;padding:6px;margin:12px 0}
.browser .entries button{background:transparent;border:0;width:100%;display:flex;justify-content:start;text-align:left;gap:10px;overflow-wrap:anywhere}
.browser .entries button:hover{background:#262730}
.browser .entries small{margin-left:auto;white-space:nowrap}
.browser .location{margin-top:12px;display:flex;gap:10px;align-items:center;overflow-wrap:anywhere}
.browser .dropzone{padding:42px 20px;border:1px dashed #696975;text-align:center;border-radius:12px;margin:18px 0;color:var(--muted)}
.browser .dropzone.over{color:var(--accent);border-color:var(--accent)}
`;
document.head.append(extraStyles);
function notice(text) {
  document.querySelector(".notice")?.remove();
  const node = document.createElement("div");
  node.className = "notice";
  node.setAttribute("role", "status");
  node.textContent = text;
  (
    Array.from(document.querySelectorAll("dialog[open]")).at(-1) ||
    document.body
  ).append(node);
  setTimeout(() => node.remove(), 5000);
}
async function browse(kind, accept) {
  pause();
  const d = document.createElement("dialog"),
    multi = kind === "media",
    native = location.hostname !== "127.0.0.1";
  d.className = "browser";
  d.innerHTML =
    "<h2>" +
    icon(multi ? "images" : "folder-open") +
    " " +
    {
      media: "Importar medios",
      project: "Abrir proyecto",
      key: "Cargar clave de publicación",
    }[kind] +
    '</h2><div class="roots"></div><div class="location"></div><div class="entries"></div><div class="dropzone">Suelta aquí ' +
    {
      media: "vídeos o imágenes",
      project: "un archivo .longinos",
      key: "el archivo catalog.key",
    }[kind] +
    '</div><p role="status"></p><div class="actions"><button>Cancelar</button><button class="hot">Abrir</button></div>';
  document.body.append(d);
  d.onclose = () => d.remove();
  d.showModal();
  const [roots, locationBar, entries, drop, status, actions] =
    d.querySelectorAll(".roots,.location,.entries,.dropzone,p,.actions");
  const [cancel, ok] = actions.children;
  cancel.onclick = () => d.close();
  async function finish(files) {
    const valid = files.filter((f) =>
      multi
        ? /^(image|video)\//.test(f.type)
        : f.name.toLowerCase().endsWith(kind === "key" ? ".key" : ".longinos"),
    );
    if (!valid.length) {
      status.textContent = "Tipo de archivo incompatible";
      return;
    }
    d.close();
    await accept(multi ? valid : valid.slice(0, 1));
  }
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("over");
  };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    finish([...e.dataTransfer.files]);
  };
  if (!native) {
    entries.hidden = roots.hidden = locationBar.hidden = true;
    ok.textContent = "Elegir archivos…";
    ok.onclick = () => {
      const input = document.createElement("input");
      input.type = "file";
      input.multiple = multi;
      input.accept = multi
        ? "video/*,image/*"
        : kind === "key"
          ? ".key"
          : ".longinos";
      input.onchange = () => finish([...input.files]);
      input.click();
    };
    return;
  }
  if (
    kind === "key" &&
    server() !== "https://longinos-catalog.angeljamer29ja.workers.dev"
  ) {
    d.close();
    notice("Para otro servidor, introduce su propia clave.");
    return;
  }
  let base = "",
    parts = [],
    selectedFiles = new Set(),
    revision = 0;
  const read = (name = "") =>
    api(
      "local?" +
        new URLSearchParams({
          kind,
          base,
          path: [...parts, name].filter(Boolean).join("/") || ".",
        }),
      "",
    );
  function choose(parent, title, action) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = action;
    parent.append(b);
    return b;
  }
  async function show() {
    const seq = ++revision;
    selectedFiles.clear();
    ok.disabled = true;
    entries.replaceChildren();
    locationBar.replaceChildren();
    status.textContent = "";
    for (const b of roots.children)
      b.setAttribute("aria-pressed", String(b.textContent === base));
    if (parts.length)
      choose(locationBar, "← Atrás", () => {
        parts.pop();
        show();
      });
    locationBar.append([base, ...parts].join(" / "));
    try {
      const files = await (await read()).json();
      if (seq !== revision) return;
      files.sort(
        (a, b) =>
          Number(b.Folder) - Number(a.Folder) || a.Name.localeCompare(b.Name),
      );
      if (!files.length)
        entries.textContent = "No hay archivos compatibles en esta carpeta.";
      for (const f of files) {
        const b = choose(entries, f.Name, () => {
          if (f.Folder) {
            parts.push(f.Name);
            show();
            return;
          }
          if (!multi) {
            selectedFiles.clear();
            for (const other of entries.children)
              other.setAttribute("aria-pressed", "false");
          }
          if (selectedFiles.has(f.Name)) selectedFiles.delete(f.Name);
          else selectedFiles.add(f.Name);
          b.setAttribute("aria-pressed", String(selectedFiles.has(f.Name)));
          ok.disabled = !selectedFiles.size;
          status.textContent = multi
            ? selectedFiles.size + " seleccionados"
            : f.Name;
        });
        b.insertAdjacentHTML(
          "afterbegin",
          icon(f.Folder ? "folder-open" : "film"),
        );
        if (!f.Folder) {
          const size = document.createElement("small");
          size.textContent = (f.Size / 1048576).toFixed(2) + " MiB";
          b.append(size);
          b.ondblclick = () => {
            selectedFiles.add(f.Name);
            ok.disabled = false;
            ok.click();
          };
        }
      }
    } catch {
      status.textContent = "No se pudo leer la carpeta.";
    }
  }
  ok.disabled = true;
  ok.onclick = async () => {
    const files = [];
    ok.disabled = true;
    try {
      const pending = [...selectedFiles].map((name) => [name, read(name)]);
      for (const [name, response] of pending) {
        const blob = await (await response).blob();
        files.push(new File([blob], name, { type: blob.type }));
      }
      if (d.open) await finish(files);
    } catch {
      status.textContent = "No se pudo abrir el archivo.";
    } finally {
      ok.disabled = false;
    }
  };
  try {
    const folders = await (await read()).json();
    folders.sort((a, b) => a.localeCompare(b));
    for (const folder of folders)
      choose(roots, folder, () => {
        base = folder;
        parts = [];
        show();
      });
    base = folders.includes("Longinos") ? "Longinos" : folders[0];
    if (base) await show();
    else entries.hidden = true;
  } catch {
    status.textContent = "Arrastra el archivo al área de importación.";
  }
}

function makeID() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function signature() {
  return JSON.stringify([
    $("name").value,
    $("brief").value,
    $("ratio").value,
    clips,
    assets.length,
  ]);
}
let projectID = makeID(),
  cleanState = signature();
function allowReplace() {
  if (cleanState === signature()) return Promise.resolve(true);
  pause();
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.innerHTML =
      '<h2>¿Descartar los cambios?</h2><p>El proyecto actual tiene cambios sin guardar. Puedes volver al editor y guardarlos antes de continuar.</p><div class="actions"><button>Cancelar</button><button class="hot">Descartar cambios</button></div>';
    const [cancel, discard] = dialog.querySelectorAll("button");
    cancel.onclick = () => dialog.close();
    discard.onclick = () => dialog.close("discard");
    dialog.onclose = () => {
      resolve(dialog.returnValue === "discard");
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
window.addEventListener("longinos-demo", async () => {
  if (!(await allowReplace())) return;
  pause();
  clearEdits();
  assets.splice(4).forEach((a) => URL.revokeObjectURL(a.el.src));
  clips = ["Horizontes", "Entre montañas", "Tras la luz", "El último sol"].map(
    (title, i) => clip(i, title),
  );
  projectID = makeID();
  $("name").value = "Horizontes";
  $("brief").value = clips.map((c) => c.Title).join(". ") + ".";
  $("ratio").value = "16:9";
  update(0);
  $("ratio").dispatchEvent(new Event("change", { bubbles: true }));
  cleanState = signature();
  window.hideHome();
});
