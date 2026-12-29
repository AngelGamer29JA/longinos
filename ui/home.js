(() => {
  const prefs = window.studioPrefs || studioPrefs;
  const custom = {
    home: '<path d="m3 10 9-7 9 7v10H15V14H9V20H3z"/>',
    package:
      '<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7 5l9 5"/>',
    license: '<path d="M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-4v.2"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    minus: '<path d="M5 12h14"/>',
    keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M9 15h6"/>',
  };
  const glyph = (id) =>
    custom[id]
      ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
        custom[id] +
        "</svg>"
      : icon(id);
  function node(tag, parent, cls = "", text = "") {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = text;
    if (parent) parent.append(el);
    return el;
  }
  function btn(parent, text, fn, id = "", cls = "") {
    const b = node("button", parent, cls, text);
    if (id) b.insertAdjacentHTML("afterbegin", glyph(id));
    b.onclick = fn;
    return b;
  }
  const menu = $("projectActions");
  const homeButton = btn(null, "", () => window.showHome(), "home");
  homeButton.id = "homeButton";
  homeButton.setAttribute("aria-label", "Inicio");
  $("projectMenu").before(homeButton);
  const resume = btn(
    null,
    "Volver al editor",
    () => window.hideHome(),
    "arrow-left",
  );
  resume.id = "resumeEdit";
  $("windowButtons").before(resume);
  const shell = node("div", null, "home-shell");
  shell.id = "home";
  shell.setAttribute("role", "main");
  document.querySelector("header").after(shell);
  const side = node("div", shell, "home-side");
  side.setAttribute("role", "navigation");
  side.setAttribute("aria-label", "Estudio");
  const pane = node("div", shell, "home-pane"),
    page = node("div", pane, "home-page");
  const sections = [
    ["start", "Inicio", "home"],
    ["settings", "Configuración", "settings-2"],
    ["packages", "Paquetes", "package"],
    ["keys", "Atajos", "keys"],
    ["licenses", "Licencias", "license"],
    ["about", "Acerca de", "info"],
  ];
  let current = "",
    activeProject = false,
    seq = 0;
  const tabs = {};
  node("hr", menu);
  for (const [name, title, id] of sections) {
    if (name === "licenses") node("div", side, "grow");
    const action = () => window.showHome(name);
    const tab = btn(side, title, action, id);
    tab.dataset.page = name;
    tabs[name] = tab;
    btn(menu, title, action, id);
  }
  function heading(text, description) {
    const h = node("h1", page, "", text);
    h.tabIndex = -1;
    if (description) node("p", page, "home-sub", description);
  }
  function recent() {
    const list = $("recentProjects");
    if (!list) return;
    list.replaceChildren();
    const items = prefs.recent();
    if (!items.length) {
      const empty = btn(
        list,
        "",
        () => $("open").click(),
        "folder-open",
        "home-empty",
      );
      node("b", empty, "", "Abre un proyecto o arrastra un archivo .longinos");
      node(
        "small",
        empty,
        "",
        prefs.get().remember
          ? "Tus proyectos recientes aparecerán aquí."
          : "El historial está desactivado en Configuración.",
      );
      return;
    }
    for (const item of items) {
      const row = node("div", list, "recent-row");
      const b = btn(
        row,
        "",
        async () => {
          b.disabled = true;
          try {
            await prefs.openRecent(item.id);
          } catch {
            notice("No se pudo abrir el proyecto.");
          } finally {
            b.disabled = false;
          }
        },
        "film",
      );
      node("b", b, "", item.name);
      node(
        "small",
        b,
        "",
        item.scenes +
          " " +
          (item.scenes === 1 ? "escena" : "escenas") +
          " · " +
          clock(item.duration),
      );
      node(
        "small",
        b,
        "",
        new Date(item.updated).toLocaleString("es", {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      );
      const forget = btn(
        row,
        "",
        async () => {
          await prefs.forget(item.id);
          recent();
        },
        "x",
      );
      forget.setAttribute("aria-label", "Quitar de recientes " + item.name);
    }
  }
  function welcome() {
    const top = node("div", page, "home-heading");
    node("h1", top, "", "Proyectos");
    const tools = node("div", top, "home-tools");
    btn(tools, "Abrir proyecto", () => $("open").click(), "folder-open").id =
      "homeOpen";
    btn(
      tools,
      "Nuevo proyecto",
      () => $("newProject").click(),
      "plus",
      "hot",
    ).id = "homeNew";
    const feature = node("div", page, "home-demo");
    const cover = node("canvas", feature);
    cover.width = 1280;
    cover.height = 720;
    cover.setAttribute("aria-hidden", "true");
    cover.getContext("2d").drawImage(assets[0].el, 0, 0);
    const desc = node("div", feature, "demo-info");
    node("b", desc, "demo-label", "PROYECTO DE EJEMPLO");
    node("div", desc, "demo-title", "Horizontes");
    node("div", desc, "demo-detail", "4 escenas   ·   00:16   ·   16:9");
    btn(
      desc,
      "Explorar ejemplo",
      () => window.dispatchEvent(new Event("longinos-demo")),
      "play",
    ).id = "homeDemo";
    node("h2", page, "recent-title", "Recientes");
    node("div", page, "recent-list").id = "recentProjects";
    recent();
  }
  function row(parent, title, detail) {
    const r = node("div", parent, "pref-row");
    const content = node("div", r);
    node("b", content, "", title);
    if (detail) node("small", content, "", detail);
    return r;
  }
  function settings() {
    heading(
      "Configuración",
      "Las preferencias se guardan en este dispositivo.",
    );
    const data = prefs.get();
    const save = (key, value) => prefs.save({ ...prefs.get(), [key]: value });
    function group(title) {
      node("h2", page, "home-category", title);
      return node("div", page, "home-list");
    }
    function options(parent, key, title, values) {
      const box = node("div", row(parent, title), "pref-options");
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", title);
      for (const [value, text] of Object.entries(values)) {
        const b = btn(box, text, () => {
          save(key, value);
          for (const option of box.children)
            option.setAttribute("aria-pressed", String(option === b));
        });
        b.setAttribute("aria-pressed", String(value === data[key]));
        if (key === "theme") {
          b.dataset.swatch = value;
          const sample = node("i", null, "theme-preview");
          b.prepend(sample);
          box.classList.add("theme-grid");
        }
      }
    }
    const appearance = group("Apariencia");
    options(appearance, "theme", "Tema", {
      crimson: "Carmesí",
      blue: "Azul",
      mono: "Blanco y negro",
      light: "Claro",
      dark: "Carbón",
    });
    const video = group("Proyectos nuevos");
    options(video, "ratio", "Relación de aspecto", {
      "16:9": "16:9",
      "9:16": "9:16",
      "1:1": "1:1",
    });
    const steps = node("div", row(video, "Escenas iniciales"), "pref-options");
    const adjust = (delta) => {
      const count = Math.min(24, Math.max(1, prefs.get().scenes + delta));
      if (delta) save("scenes", count);
      amount.textContent = count;
      less.disabled = count <= 1;
      more.disabled = count >= 24;
    };
    const less = btn(steps, "", () => adjust(-1), "minus"),
      amount = node("output", steps),
      more = btn(steps, "", () => adjust(1), "plus");
    less.setAttribute("aria-label", "Reducir escenas");
    more.setAttribute("aria-label", "Aumentar escenas");
    adjust(0);
    options(video, "format", "Formato de exportación", {
      mp4: "MP4",
      webm: "WebM",
      mov: "MOV",
    });
    const app = group("Estudio");
    btn(
      row(app, "Agentes de IA", "Elige modelos y proveedores por tarea."),
      "Configurar",
      () => openAgents(),
      "network",
    );
    const toggle = btn(
      row(
        app,
        "Recordar proyectos recientes",
        "Al desactivar esta opción se borran las copias del historial local.",
      ),
      "",
      () => {
        const on = !prefs.get().remember;
        save("remember", on);
        toggle.setAttribute("aria-checked", String(on));
      },
      "",
      "prefs-switch",
    );
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", String(data.remember));
    toggle.setAttribute("aria-label", "Recordar proyectos recientes");
    btn(
      page,
      "Restablecer preferencias",
      () => {
        prefs.reset();
        window.showHome("settings");
      },
      "undo-2",
      "pref-reset",
    );
  }
  async function packages(ticket) {
    heading("Paquetes", "Componentes del editor y servicios locales.");
    const list = node("div", page, "home-list");
    list.textContent = "Comprobando componentes…";
    try {
      const items = await prefs.packages();
      if (ticket !== seq) return;
      list.replaceChildren();
      for (const item of items) {
        const r = row(
          list,
          [item.name, item.version].filter(Boolean).join("  "),
          item.description,
        );
        if (item.license)
          btn(
            r,
            "Licencia",
            () => {
              window.showHome("licenses");
              page
                .querySelector('[data-license="' + item.license + '"]')
                ?.click();
            },
            "license",
          ).setAttribute("aria-label", "Licencia de " + item.name);
        node("b", r, "package-status", item.status);
      }
    } catch {
      list.textContent = "No se ha podido consultar el estado de los paquetes.";
    }
    if (ticket !== seq) return;
    btn(
      page,
      "Volver a comprobar",
      () => window.showHome("packages"),
      "undo-2",
      "pref-reset",
    );
  }
  function licenses() {
    heading("Licencias", "Créditos y condiciones de uso de los componentes.");
    const choices = node("div", page, "pref-options");
    const text = node("pre", page, "license-copy");
    let load = 0;
    for (const [id, name] of Object.entries({
      MIT: "Longinos",
      Lucide: "Lucide",
      Wails: "Wails",
      Go: "Go",
      FFmpeg: "FFmpeg",
    })) {
      const b = btn(choices, name, async () => {
        const now = ++load;
        for (const item of choices.children)
          item.setAttribute("aria-pressed", String(item === b));
        text.textContent = "Cargando…";
        try {
          const content = await prefs.license(id);
          if (now === load) text.textContent = content;
        } catch {
          if (now === load) text.textContent = "Texto no disponible.";
        }
        text.scrollTop = 0;
      });
      b.dataset.license = id;
    }
    choices.firstChild.click();
  }
  function shortcuts() {
    heading("Atajos", "Comandos de edición y navegación.");
    const group = node("div", page, "home-list");
    for (const [label, key] of [
      ["Abrir proyecto", "Ctrl O"],
      ["Guardar proyecto", "Ctrl S"],
      ["Reproducir o pausar", "Espacio"],
      ["Deshacer", "Ctrl Z"],
      ["Rehacer", "Ctrl Mayús Z"],
      ["Dividir escena", "S"],
      ["Eliminar escena", "Supr"],
      ["Mover el cabezal o ajustar el zoom con el control enfocado", "← →"],
    ]) {
      const keys = node("div", row(group, label), "row");
      for (const part of key.split(" ")) node("kbd", keys, "", part);
    }
  }
  function about() {
    heading("Acerca de Longinos");
    const panel = node("div", page, "home-about");
    panel.append(document.querySelector("header strong").cloneNode(true));
    node(
      "p",
      panel,
      "",
      "Editor de vídeo de código abierto con montaje local y agentes de IA en paralelo.",
    );
    node("small", panel, "", "© 2026 Longinos contributors · Licencia MIT");
    const actions = node("div", panel, "home-tools");
    btn(actions, "Ver licencias", () => window.showHome("licenses"), "license");
    btn(actions, "Paquetes", () => window.showHome("packages"), "package");
  }
  window.showHome = (target = "start") => {
    if (recording) return;
    pause();
    current = target;
    document.body.classList.add("at-home");
    resume.hidden = !activeProject;
    resume.textContent = "Volver al editor";
    resume.insertAdjacentHTML("afterbegin", glyph("arrow-left"));
    for (const [name, tab] of Object.entries(tabs))
      tab.setAttribute("aria-current", name === target ? "page" : "false");
    page.replaceChildren();
    pane.scrollTop = 0;
    const render =
      { start: welcome, settings, packages, licenses, about, keys: shortcuts }[
        target
      ] || welcome;
    render(++seq);
  };
  window.hideHome = () => {
    activeProject = true;
    document.body.classList.remove("at-home");
    current = "";
    seq++;
    page.replaceChildren();
  };
  window.addEventListener("longinos-recent", () => {
    if (current === "start") recent();
  });
  window.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "Escape" && current && activeProject) window.hideHome();
    if ((e.ctrlKey || e.metaKey) && e.key === ",") {
      e.preventDefault();
      window.showHome("settings");
    }
  });
  window.showHome();
})();
if (
  location.hostname !== "127.0.0.1" &&
  new URLSearchParams(location.search).get("open") === "project"
) {
  api("startup-project", "")
    .then((r) => r.blob())
    .then((file) => openProject(file))
    .then(() => {
      if (runLog) showTrace();
    })
    .catch(() => notice("No se pudo abrir el proyecto."));
}
