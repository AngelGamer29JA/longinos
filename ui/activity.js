// A project keeps the last run. Only display data belongs in the record.
let runLog = null;
const flowTime = (ms) => (ms / 1000).toFixed(2) + " s";
function panelNode(parent, kind, cls, text) {
  const node = document.createElement(kind);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
function renderActivity() {
  const run = runLog;
  $("tracePrompt").textContent =
    run?.prompt || "Crea un montaje para ver cómo se reparten las tareas.";
  $("traceClock").textContent = run ? flowTime(run.elapsed) : "";
  $("traceState").textContent = run?.status || "Sin ejecución";
  const busy = run?.state === "running";
  $("traceCancel").hidden = !busy;
  $("traceDownload").hidden = !run || busy;
  $("traceExport").hidden = run?.state !== "done";
  $("traceLanes").replaceChildren();
  $("traceScenes").replaceChildren();
  $("traceFiles").replaceChildren();
  if (!run) return;
  for (const [index, s] of run.steps.entries()) {
    const card = panelNode($("traceLanes"), "section", "lane", "");
    const top = panelNode(card, "div", "lane-top", "");
    panelNode(top, "b", "", s.role);
    const end = s.finish || run.elapsed;
    const label =
      {
        running: "En curso",
        failed: "Error",
        pending: "En espera",
        cancelled: "Cancelado",
        done: "Finalizado",
      }[s.state] || "";
    panelNode(top, "small", "", label);
    panelNode(card, "strong", "", s.provider);
    panelNode(
      card,
      "small",
      "",
      s.model ||
        (s.provider === "Local" ? "Reglas locales" : "Modelo predeterminado"),
    );
    const rail = panelNode(card, "div", "lane-rail", "");
    const bar = panelNode(rail, "div", "lane-bar", "");
    const duration = Math.max(run.elapsed, 1);
    bar.style.left = (100 * s.start) / duration + "%";
    bar.style.width =
      s.state === "pending"
        ? "0"
        : Math.max(0.5, (100 * (end - s.start)) / duration) + "%";
    bar.classList.toggle("live", s.state === "running");
    panelNode(
      card,
      "div",
      "lane-clock",
      s.state === "pending"
        ? "Preparando…"
        : flowTime(Math.max(0, end - s.start)) +
            " · inicio +" +
            s.start +
            " ms",
    );
    panelNode(
      card,
      "pre",
      "lane-answer",
      s.response || (busy ? "Esperando respuesta…" : "Sin respuesta válida"),
    );
    const detail = panelNode(card, "button", "", "Ver instrucción");
    detail.disabled = !s.request;
    detail.onclick = () => {
      $("traceDetailTitle").textContent = s.role + " · " + s.provider;
      $("traceDetails").textContent = s.request;
      $("traceReply").textContent = s.response || "Sin respuesta todavía";
      $("traceDetail").showModal();
    };
  }
  if (run.scenes?.length) {
    const len = run.scenes.reduce((n, c) => n + c.Seconds, 0);
    panelNode(
      $("traceScenes"),
      "b",
      "trace-group",
      "Montaje aplicado · " + len + " s",
    );
    let pos = 0;
    for (const c of run.scenes) {
      const row = panelNode($("traceScenes"), "div", "trace-row", "");
      panelNode(row, "small", "", clock(pos));
      panelNode(row, "b", "", c.Title);
      panelNode(row, "small", "", c.Seconds + " s");
      panelNode(
        row,
        "span",
        "",
        { natural: "Original", warm: "Cálido", cool: "Frío", mono: "B/N" }[
          c.Look
        ] || c.Look,
      );
      pos += c.Seconds;
    }
  }
  for (const f of run.exports) {
    panelNode($("traceFiles"), "b", "trace-group", f.name + " · " + f.state);
    panelNode(
      $("traceFiles"),
      "small",
      "",
      f.settings +
        (f.bytes ? " · " + (f.bytes / 1048576).toFixed(2) + " MiB" : "") +
        (f.elapsed ? " · " + flowTime(f.elapsed) : ""),
    );
  }
}
function showTrace() {
  renderActivity();
  if (!$("activity").open) $("activity").showModal();
}
$("showActivity").onclick = showTrace;
$("traceCancel").onclick = () => planController?.abort();
$("traceExport").onclick = () => {
  $("activity").close();
  $("export").click();
};
$("traceDownload").onclick = () =>
  download(
    new Blob([JSON.stringify(runLog, null, 2)], { type: "application/json" }),
    "Longinos-flujo.json",
  ).catch((e) => notice(e.message));
function watchRun(agents, prompt) {
  const log = (runLog = {
    id: makeID(),
    prompt,
    started: new Date().toISOString(),
    elapsed: 0,
    state: "running",
    status: "Preparando agentes…",
    steps: agents.map(({ provider, model }, i) => ({
      role: roles[i],
      provider,
      model,
      start: 0,
      finish: 0,
      state: "pending",
      request: "",
      response: "",
    })),
    exports: [],
  });
  showTrace();
  let timer;
  const poll = async () => {
    try {
      const res = await api("agents/progress/" + log.id, "");
      if (res.status === 200) {
        const snapshot = await res.json();
        if (log.state !== "running" || log !== runLog) return;
        Object.assign(log, snapshot);
        log.status =
          "En paralelo · " +
          log.steps.filter((s) => s.state === "done").length +
          " de 3 terminados";
        renderActivity();
      }
    } catch {}
    if (log === runLog && log.state === "running")
      timer = setTimeout(poll, 380);
  };
  timer = setTimeout(poll, 120);
  return {
    id: log.id,
    finish(snapshot, scenes, message) {
      clearTimeout(timer);
      if (log !== runLog) return;
      if (snapshot) Object.assign(log, snapshot);
      log.state = scenes ? "done" : "failed";
      if (!scenes)
        for (const s of log.steps)
          if (["running", "pending"].includes(s.state)) s.state = "cancelled";
      log.scenes = scenes;
      log.status = message;
      renderActivity();
    },
  };
}
function noteExport(plan, name) {
  if (!runLog || runLog.state !== "done") return () => {};
  const started = Date.now(),
    item = {
      name,
      started: new Date(started).toISOString(),
      state: "En curso",
      settings:
        plan.fmt === "png"
          ? plan.width + " × " + plan.height
          : (plan.fmt === "wav"
              ? "PCM"
              : plan.width + " × " + plan.height + " · " + plan.fps + " fps") +
            " · " +
            plan.from +
            "–" +
            plan.to +
            " s",
      quality: plan.quality,
      audio: plan.sound,
    };
  runLog.exports.push(item);
  return (state, bytes) => {
    Object.assign(item, { state, bytes, elapsed: Date.now() - started });
    renderActivity();
  };
}
function restoreActivity(log) {
  runLog = null;
  if (
    log &&
    Array.isArray(log.steps) &&
    log.steps.length === 3 &&
    log.steps.every(
      (s) => s && typeof s.provider === "string" && typeof s.role === "string",
    ) &&
    Array.isArray(log.exports) &&
    log.exports.every((x) => x && typeof x.name === "string") &&
    (!log.scenes ||
      (Array.isArray(log.scenes) &&
        log.scenes.every((s) => s && Number.isFinite(s.Seconds))))
  ) {
    runLog = log;
    if (log.state === "running") {
      log.state = "failed";
      log.status = "Registro parcial";
    }
  }
}
