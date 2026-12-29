(() => {
  // Keep native selects as the source of truth for the editor and project files.
  if (location.hostname !== "127.0.0.1") {
    $("windowButtons").hidden = false;
    if (location.protocol !== "file:")
      import("/wails/runtime.js").catch(() =>
        notice("No se pudo cargar el control de la ventana."),
      );
    document.querySelectorAll("[data-window]").forEach((b) => {
      b.onclick = () => api("window/" + b.dataset.window, "");
    });
  }
  const fileMenu = $("projectActions");
  let anchor, menu;
  function place(box, target) {
    const r = target.getBoundingClientRect();
    const x = Math.min(innerWidth - box.offsetWidth - 8, r.left);
    const y =
      r.bottom + 6 + box.offsetHeight < innerHeight
        ? r.bottom + 6
        : r.top - box.offsetHeight - 6;
    box.style.left = Math.max(8, x) + "px";
    box.style.top = Math.max(8, y) + "px";
  }
  function dismiss(restore = false) {
    if (!menu) return;
    const source = anchor;
    anchor.setAttribute("aria-expanded", "false");
    if (menu === fileMenu) menu.hidden = true;
    else menu.remove();
    anchor = menu = null;
    if (restore) source.focus({ preventScroll: true });
  }
  function popup(source, box, index = 0) {
    if (source === anchor) return dismiss(true);
    dismiss();
    hideTip();
    anchor = source;
    menu = box;
    box.hidden = false;
    source.setAttribute("aria-expanded", "true");
    place(box, source);
    box.children[index]?.focus({ preventScroll: true });
  }
  $("projectMenu").onclick = () => popup($("projectMenu"), fileMenu);
  $("importMenu").onclick = () => $("add").click();
  $("saveMenu").onclick = () => $("save").click();
  fileMenu.addEventListener("click", (e) => {
    if (e.target.closest("button")) dismiss();
  });
  function options(s, trigger) {
    if (s.disabled) return;
    const box = document.createElement("div");
    box.className = "popup";
    box.setAttribute("role", "listbox");
    box.setAttribute(
      "aria-label",
      s.getAttribute("aria-label") ||
        s.labels[0]?.firstChild.textContent ||
        "Opciones",
    );
    box.style.minWidth = Math.max(106, trigger.offsetWidth) + "px";
    Array.from(s.options).forEach((o, i) => {
      const b = document.createElement("button");
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", String(o.selected));
      b.textContent = o.text;
      b.onclick = () => {
        dismiss(true);
        if (i === s.selectedIndex) return;
        s.selectedIndex = i;
        s.dispatchEvent(new Event("input", { bubbles: true }));
        s.dispatchEvent(new Event("change", { bubbles: true }));
      };
      box.append(b);
    });
    (s.closest("dialog") || document.body).append(box);
    box.id = trigger.id + "List";
    popup(trigger, box, s.selectedIndex);
  }
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (menu && !menu.contains(e.target) && !anchor.contains(e.target)) {
        dismiss();
      }
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (!menu) return;
      if (e.key === "Escape" || e.key === "Tab") {
        e.preventDefault();
        dismiss(true);
        return;
      }
      const items = Array.from(menu.children),
        i = items.indexOf(e.target);
      const next = {
        ArrowDown: i + 1,
        ArrowUp: i - 1,
        Home: 0,
        End: items.length - 1,
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        items[(next + items.length) % items.length].focus();
      }
    },
    true,
  );
  addEventListener("resize", () => dismiss());
  document.addEventListener(
    "scroll",
    (e) => {
      if (e.target !== menu) dismiss();
      hideTip();
    },
    true,
  );
  document
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach((d) =>
    d.addEventListener("close", () => {
      dismiss();
      hideTip();
    }),
  );
  const labelModels = () => {
    document.querySelectorAll("#models .row").forEach((row, i) => {
      row
        .querySelector("select")
        .setAttribute("aria-label", "Proveedor de " + roles[i]);
      row
        .querySelector("input[type=password]")
        .setAttribute("aria-label", "Clave API de " + roles[i]);
    });
  };
  labelModels();
  document.querySelectorAll("select").forEach((field, index) => {
    const trigger = document.createElement("button");
    const label =
      field.getAttribute("aria-label") ||
      field.labels[0]?.firstChild.textContent ||
      "Opciones";
    if (!field.id)
      field.id =
        "provider" +
        Array.from(document.querySelectorAll("#models select")).indexOf(field);
    trigger.id = field.id + "Control";
    trigger.type = "button";
    trigger.className = "choice";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", trigger.id + "List");
    trigger.innerHTML = '<span></span><i class="chevron"></i>';
    field.hidden = true;
    field.after(trigger);
    const refresh = () => {
      const value = field.selectedOptions[0]?.text || "Elegir…";
      trigger.firstChild.textContent = value;
      trigger.setAttribute("aria-label", label + " · " + value);
      trigger.disabled = field.disabled;
    };
    refresh();
    field.addEventListener("change", refresh);
    field.addEventListener("input", refresh);
    trigger.onclick = () =>
      anchor === trigger ? dismiss(true) : options(field, trigger);
    trigger.onkeydown = (e) => {
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        options(field, trigger);
      }
    };
  });
  // Expose step controls separately so they never invoke a platform spin button.
  document.querySelectorAll('input[type="number"]').forEach((input) => {
    const shell = document.createElement("span");
    shell.className = "stepper";
    const label = input.labels[0],
      title = label?.firstChild.textContent.trim() || "Valor";
    const row = document.createElement("span");
    row.className = "steps";
    input.before(shell);
    shell.append(input, row);
    if (label) label.htmlFor = input.id;
    for (const n of [-1, 1]) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", (n < 0 ? "Reducir " : "Aumentar ") + title);
      b.innerHTML =
        n < 0
          ? '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M5 12H19"/></svg>'
          : icon("plus");
      b.onclick = () => {
        if (n < 0) input.stepDown();
        else input.stepUp();
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      row.append(b);
    }
  });
  const form = $("initialCount")?.form;
  if (form) {
    form.noValidate = true;
    const warning = document.createElement("p");
    warning.setAttribute("role", "alert");
    form.querySelector(".actions").before(warning);
    form.addEventListener(
      "submit",
      (e) => {
        const invalid = form.querySelector(":invalid");
        if (invalid) {
          e.preventDefault();
          e.stopImmediatePropagation();
          warning.textContent =
            invalid.id === "initialCount"
              ? "Selecciona entre 1 y 24 escenas enteras."
              : "Escribe el nombre del proyecto.";
          invalid.focus();
        }
      },
      true,
    );
    form.oninput = () => (warning.textContent = "");
    form
      .closest("dialog")
      .addEventListener("close", () => (warning.textContent = ""));
  }
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.setAttribute("role", "tooltip");
  let timer;
  function hideTip() {
    clearTimeout(timer);
    tip.remove();
  }
  document.querySelectorAll("[title]").forEach((b) => {
    const text = b.title;
    if (!b.textContent.trim() && !b.hasAttribute("aria-label")) {
      b.setAttribute("aria-label", text);
    }
    b.removeAttribute("title");
    b.addEventListener("pointerenter", () => {
      hideTip();
      timer = setTimeout(() => {
        if (menu) return;
        tip.textContent = text;
        (b.closest("dialog") || document.body).append(tip);
        place(tip, b);
      }, 430);
    });
    b.addEventListener("pointerleave", hideTip);
    b.addEventListener("click", hideTip);
  });
  $("listView").onclick = () => {
    const list = $("media").classList.toggle("list");
    $("listView").setAttribute("aria-pressed", String(list));
  };
  const zoom = $("zoom"),
    ruler = $("ruler");
  let magnification = 1;
  function setZoom(value) {
    const scroll = $("scroll"),
      track = $("track");
    const oldX = (track.offsetWidth * time) / total() - scroll.scrollLeft;
    magnification = Math.min(5, Math.max(1, Math.round(value * 4) / 4));
    track.style.width = 100 * magnification + "%";
    zoom.style.setProperty("--level", (magnification - 1) * 25 + "%");
    zoom.setAttribute("aria-valuenow", String(magnification * 100));
    zoom.setAttribute("aria-valuetext", magnification * 100 + " %");
    scroll.scrollLeft = (track.offsetWidth * time) / total() - oldX;
  }
  function dragZoom(e) {
    const bounds = zoom.firstElementChild.getBoundingClientRect();
    setZoom(1 + (4 * (e.clientX - bounds.left)) / bounds.width);
  }
  zoom.onpointerdown = (e) => {
    if (e.button !== 0) return;
    zoom.setPointerCapture(e.pointerId);
    dragZoom(e);
  };
  zoom.onpointermove = (e) => {
    if (zoom.hasPointerCapture(e.pointerId)) dragZoom(e);
  };
  zoom.onkeydown = (e) => {
    const levels = {
      Home: 1,
      End: 5,
      ArrowUp: magnification + 0.25,
      ArrowDown: magnification - 0.25,
      ArrowLeft: magnification - 0.25,
      ArrowRight: magnification + 0.25,
    };
    if (Object.hasOwn(levels, e.key)) {
      e.preventDefault();
      setZoom(levels[e.key]);
    }
  };
  $("expand").onclick = () => setZoom(magnification + 0.25);
  $("shrink").onclick = () => setZoom(magnification - 0.25);
  ruler.onpointerdown = (e) => {
    if (e.button === 0) ruler.setPointerCapture(e.pointerId);
  };
  ruler.onpointermove = (e) => {
    if (ruler.hasPointerCapture(e.pointerId)) ruler.onclick(e);
  };
  ruler.onkeydown = (e) => {
    const t = {
      Home: 0,
      End: total(),
      ArrowLeft: time - 1,
      ArrowRight: time + 1,
    }[e.key];
    if (t === undefined) return;
    e.preventDefault();
    seek(t);
  };
  new MutationObserver(() => {
    ruler.setAttribute(
      "aria-valuenow",
      String(Math.round((time * 100) / total())),
    );
    ruler.setAttribute("aria-valuetext", $("clock").textContent);
    if (playing) {
      const scroll = $("scroll"),
        x = $("head").offsetLeft;
      if (
        x > scroll.scrollLeft + scroll.clientWidth - 20 ||
        x < scroll.scrollLeft
      )
        scroll.scrollLeft = Math.max(0, x - 30);
    }
  }).observe($("head"), { attributes: true, attributeFilter: ["style"] });
  document.addEventListener("dragover", (e) => {
    if (e.dataTransfer.types.includes("Files")) $("add").classList.add("over");
  });
  ["dragleave", "drop"].forEach((type) =>
    document.addEventListener(type, () => $("add").classList.remove("over")),
  );
})();

// Contextual editing actions use the same commands as the timeline toolbar.
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest("textarea,input")) return;
  e.preventDefault();
  if (document.querySelector("dialog[open]")) return;
  const b = e.target.closest("#clips button");
  if (!b) return;
  const i = [...$("clips").children].indexOf(b);
  if (i !== selected) seek(at(i));
  const popup = document.createElement("div");
  popup.className = "popup";
  popup.setAttribute("role", "menu");
  const close = () => {
    popup.remove();
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", key, true);
  };
  const outside = (event) => {
    if (!popup.contains(event.target)) close();
  };
  const key = (event) => {
    if (event.key === "Escape" || event.key === "Tab") {
      close();
      b.focus();
      return;
    }
    const n = popup.children.length,
      j = [...popup.children].indexOf(event.target);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      popup.children[
        (n + j + (event.key === "ArrowDown" ? 1 : -1)) % n
      ].focus();
    }
  };
  for (const [id, label] of [
    ["split", "Dividir en el cabezal"],
    ["duplicate", "Duplicar escena"],
    ["left", "Mover a la izquierda"],
    ["right", "Mover a la derecha"],
    ["remove", "Eliminar escena"],
  ]) {
    const item = document.createElement("button");
    item.textContent = label;
    item.setAttribute("role", "menuitem");
    item.onclick = () => {
      close();
      $(id).click();
    };
    popup.append(item);
  }
  document.body.append(popup);
  popup.style.left =
    Math.min(e.clientX, innerWidth - popup.offsetWidth - 8) + "px";
  popup.style.top =
    Math.min(e.clientY, innerHeight - popup.offsetHeight - 8) + "px";
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", key, true);
  popup.firstChild.focus();
});
