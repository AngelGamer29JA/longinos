const studioPrefs = (() => {
  const defaults = {
    theme: "crimson",

    format: "mp4",
    ratio: "16:9",
    scenes: 4,
    remember: true,
  };
  function read(key, def) {
    try {
      return JSON.parse(localStorage.getItem("longinos." + key)) ?? def;
    } catch {
      return def;
    }
  }
  function store(key, data) {
    try {
      localStorage.setItem("longinos." + key, JSON.stringify(data));
    } catch {
      notice("El almacenamiento local está desactivado.");
    }
  }
  let settings = { ...defaults, ...read("prefs", {}) };
  let recents = read("recent", []),
    db;
  const apply = () => {
    document.body.dataset.theme = settings.theme;
    document.body.dataset.accent = settings.theme;
    $("format").value = settings.format;
    $("format").dispatchEvent(new Event("change", { bubbles: true }));
  };
  function openDB() {
    return (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open("LonginosProjects", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("projects");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }
  async function transaction(fn) {
    const conn = await openDB();
    return new Promise((ok, fail) => {
      const t = conn.transaction("projects", "readwrite");
      const request = fn(t.objectStore("projects"));
      t.oncomplete = () => ok(request?.result);
      t.onabort = () => fail(t.error);
    });
  }
  function notify() {
    store("recent", recents);
    window.dispatchEvent(new Event("longinos-recent"));
  }
  function save(opts) {
    settings = { ...settings, ...opts };
    settings.scenes = Math.max(
      1,
      Math.min(24, Math.round(+settings.scenes) || 4),
    );
    store("prefs", settings);
    apply();
    if (!settings.remember) {
      recents = [];
      notify();
      transaction((s) => s.clear()).catch(() =>
        notice("No se pudo limpiar el historial local."),
      );
    }
  }
  async function remember(id, data) {
    if (!settings.remember) return;
    try {
      const file = JSON.stringify(data);
      const item = {
        id,
        name: data.name,
        updated: Date.now(),
        scenes: data.clips.length,
        duration: data.clips.reduce((n, c) => n + c.Seconds, 0),
      };
      if (file.length > 80 * 1024 * 1024) throw Error();
      const list = [item, ...recents.filter((x) => x.id !== id)];
      await transaction((s) => {
        s.put(file, id);
        for (const old of list.slice(6)) s.delete(old.id);
      });
      if (settings.remember) {
        recents = list.slice(0, 6);
        notify();
      }
    } catch {
      notice(
        "Proyecto demasiado grande para el historial o sin espacio local. Usa el archivo .longinos.",
      );
    }
  }
  function forget(id) {
    recents = recents.filter((x) => x.id !== id);
    notify();
    return transaction((s) => s.delete(id)).catch(() =>
      notice("No se pudo borrar la copia local."),
    );
  }
  async function openRecent(id) {
    try {
      const file = await transaction((s) => s.get(id));
      if (!file) {
        await forget(id);
        notice("Esta copia ya no está disponible.");
        return;
      }
      await openProject(new Blob([file]), id);
    } catch {
      notice("No se pudo leer el historial. Abre el archivo .longinos.");
    }
  }
  async function packages() {
    const [data, available] = await Promise.all([
      api("packages", "").then((r) => r.json()),
      listClients(),
    ]);
    return [
      {
        name: "Wails",
        version: "3.2.0",
        status: "Integrado",
        description: "Ventana de escritorio y comunicación con Go.",
        license: "Wails",
      },
      {
        name: "Go",
        version: data.Go,
        status: "Integrado",
        description: "Motor paralelo para " + data.platform + ".",
        license: "Go",
      },
      {
        name: "Lucide",
        version: "SVG",
        status: "Integrado",
        description: "Iconos de la interfaz.",
        license: "Lucide",
      },
      {
        name: "FFmpeg",
        version: data.FFmpeg || "—",
        status: data.FFmpeg ? "Instalado" : "No detectado",
        description: "Conversión de vídeo y audio para la exportación.",
        license: "FFmpeg",
      },
      ...Object.entries(commandProviders).map(([name, command]) => ({
        name,
        version: command,
        status: available[name] ? "Detectado" : "No detectado",
        description: available[name]
          ? "Comprueba la sesión en Configuración → Agentes de IA."
          : "Instala la CLI y ejecuta " + loginHelp[name] + ".",
        license: null,
      })),
      {
        name: "Ollama",
        version: data.Ollama || "—",
        status: data.Ollama ? "Conectado" : "Sin conexión",
        description: "Servicio opcional de IA en 127.0.0.1:11434.",
        license: null,
      },
    ];
  }
  apply();
  return {
    get: () => ({ ...settings }),
    save,
    reset: () => save(defaults),
    recent: () => recents.slice(),
    openRecent,
    remember,
    forget,
    packages,
    license: async (id) => await (await api("license/" + id, "")).text(),
  };
})();
