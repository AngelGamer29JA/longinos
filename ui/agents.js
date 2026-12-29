const roles = ["Guion", "Montaje", "Color"];
const commandProviders = {
  "Codex CLI": "codex",
  "Antigravity CLI": "agy",
  "Claude Code": "claude",
};
const loginHelp = {
  "Codex CLI": "codex login",
  "Antigravity CLI": "agy login",
  "Claude Code": "claude auth login",
};
const providerLabels = {
  Local: "Local",
  Ollama: "Ollama",
  "Codex CLI": "Codex · CLI",
  "Antigravity CLI": "Antigravity · agy",
  "Claude Code": "Claude Code · CLI",
  OpenAI: "OpenAI · API",
  Codex: "Codex · API",
  Claude: "Claude · API",
  Gemini: "Gemini · API",
  OpenRouter: "OpenRouter · API",
  Groq: "Groq · API",
};
const shortLabels = {
  "Codex CLI": "Codex CLI",
  "Antigravity CLI": "agy CLI",
  "Claude Code": "Claude CLI",
};
let installed = {},
  scanID = 0,
  planController;
const agentStorage = "longinos.agents.1";
let savedAgents = [];
try {
  savedAgents = JSON.parse(localStorage.getItem(agentStorage)) || [];
} catch {}
function persistAgents() {
  try {
    const safe = agentRows.map(({ provider, model }) => ({
      provider: provider.value,
      model: model.value.trim(),
    }));
    localStorage.setItem(agentStorage, JSON.stringify(safe));
  } catch {}
}
function openAgents() {
  $("config").showModal();
  scanClients();
}
const agentRows = roles.map((name, i) => {
  const b = button("agents", "", openAgents);
  const row = document.createElement("div");
  row.className = "row";
  const role = document.createElement("b");
  role.textContent = name;
  const provider = document.createElement("select");
  for (const [id, label] of Object.entries(providerLabels))
    provider.add(new Option(label, id));
  const model = document.createElement("input"),
    key = document.createElement("input"),
    hint = document.createElement("small");
  model.setAttribute("aria-label", "Modelo de " + name);
  model.maxLength = 128;
  model.autocomplete = "off";
  key.type = "password";
  key.placeholder = "Clave API";
  key.autocomplete = "off";
  hint.className = "agent-hint";
  row.append(role, provider, model, key, hint);
  $("models").append(row);
  const saved = savedAgents?.[i];
  if (saved && Object.hasOwn(providerLabels, saved.provider)) {
    provider.value = saved.provider;
    model.value = String(saved.model || "");
  }
  function paint() {
    const id = provider.value,
      cli = commandProviders[id];
    b.innerHTML =
      icon(["type", "timer", "palette"][i]) +
      name +
      "<span>" +
      (shortLabels[id] || id) +
      "</span>";
    model.hidden = model.disabled = id === "Local";
    model.placeholder = cli ? "Modelo opcional" : "Modelo";
    key.hidden = key.disabled = !!cli || id === "Local" || id === "Ollama";
    hint.hidden = !key.hidden;
    hint.textContent = cli
      ? installed[id] === false
        ? "Falta " + cli
        : "Sesión de " + cli
      : id === "Ollama"
        ? "Servidor local"
        : "Reglas sin IA";
    hint.classList.toggle("missing", !!cli && installed[id] === false);
  }
  provider.onchange = () => {
    model.value = key.value = "";
    paint();
    persistAgents();
    agentNotice();
  };
  model.oninput = persistAgents;
  paint();
  return { provider, model, key, paint };
});
function agentNotice() {
  $("status").textContent = agentRows.every((r) => r.provider.value === "Local")
    ? "Reglas locales · Sin enviar archivos"
    : "Se enviará el prompt a los proveedores elegidos.";
}
agentNotice();
$("copyAgent").onclick = () => {
  const source = agentRows[0];
  for (const row of agentRows.slice(1)) {
    row.provider.value = source.provider.value;
    row.provider.dispatchEvent(new Event("change", { bubbles: true }));
    row.model.value = source.model.value;
    row.key.value = source.key.value;
  }
  persistAgents();
  $("cliHint").textContent =
    "Se aplicó la configuración de Guion a los tres agentes.";
};
async function listClients() {
  return (await api("clients", "")).json();
}
async function scanClients() {
  const generation = ++scanID;
  $("scanCLI").disabled = true;
  try {
    installed = await listClients();
    if (generation !== scanID) return;
    $("installedCLI").replaceChildren();
    for (const [name, cmd] of Object.entries(commandProviders)) {
      const card = document.createElement("div");
      card.className = "cli-card";
      const title = document.createElement("b");
      title.textContent = name;
      const state = document.createElement("small");
      state.textContent =
        (installed[name] ? "Detectado" : "No detectado") + " · " + cmd;
      if (installed[name]) state.className = "found";
      const test = document.createElement("button");
      test.textContent = installed[name] ? "Comprobar" : "Cómo conectar";
      test.setAttribute("aria-label", test.textContent + " " + name);
      test.onclick = async () => {
        if (!installed[name]) {
          $("cliHint").textContent =
            "Instala " +
            cmd +
            " y ejecuta " +
            loginHelp[name] +
            " en la terminal. Luego pulsa Detectar.";
          return;
        }
        test.disabled = true;
        const controller = new AbortController();
        const abort = () => controller.abort();
        $("config").addEventListener("close", abort, { once: true });
        state.textContent = "Comprobando…";
        try {
          const model =
            agentRows
              .find((r) => r.provider.value === name)
              ?.model.value.trim() || "";
          const response = await api(
            "clients/check",
            JSON.stringify({ provider: name, model }),
            controller.signal,
          );
          state.textContent = await response.text();
          $("cliHint").textContent =
            name +
            " respondió correctamente" +
            (model ? " con " + model : " con su modelo predeterminado") +
            ".";
        } catch (e) {
          state.textContent = "Sin verificar";
          if (!controller.signal.aborted) $("cliHint").textContent = e.message;
        } finally {
          test.disabled = false;
          $("config").removeEventListener("close", abort);
        }
      };
      card.append(title, state, test);
      $("installedCLI").append(card);
    }
    agentRows.forEach((r) => r.paint());
  } catch {
    $("cliHint").textContent = "No se pudo consultar el equipo.";
  } finally {
    $("scanCLI").disabled = false;
  }
}
$("scanCLI").onclick = scanClients;
$("settings").onclick = openAgents;
$("plan").onclick = async () => {
  if (planController) {
    planController.abort();
    return;
  }
  const agents = agentRows.map(({ provider, model, key }) => ({
    provider: provider.value,
    model: model.disabled ? "" : model.value.trim(),
    key: key.disabled ? "" : key.value.trim(),
  }));
  const before = JSON.stringify(clips),
    id = projectID,
    brief = $("brief").value;
  const trace = watchRun(agents, brief);
  const control = (planController = new AbortController());
  const title = $("plan").innerHTML;
  $("plan").innerHTML = icon("x") + "Cancelar montaje";
  $("status").textContent = "Guion, montaje y color en paralelo…";
  try {
    const response = await api(
      "agents",
      JSON.stringify({
        prompt: brief,
        count: clips.length,
        agents,
        run: trace.id,
      }),
      control.signal,
    );
    const { scenes: result, trace: snapshot } = await response.json();
    control.signal.throwIfAborted();
    if (
      id !== projectID ||
      brief !== $("brief").value ||
      before !== JSON.stringify(clips)
    )
      throw Error("El proyecto cambió. Vuelve a intentarlo.");
    change(() => {
      clips = clips.map((c, i) => ({ ...c, ...result[i] }));
      return 0;
    });
    $("status").textContent = "Montaje aplicado · " + total() + " s";
    trace.finish(snapshot, result, "3 de 3 terminados · Montaje aplicado");
  } catch (e) {
    $("status").textContent = control.signal.aborted
      ? "Montaje cancelado."
      : e.message;
    trace.finish(null, null, $("status").textContent);
  } finally {
    planController = null;
    $("plan").innerHTML = title;
  }
};
