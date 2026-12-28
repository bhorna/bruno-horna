(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const panel = $("#panel");
  const preview = $("#preview");
  const modal = $("#edition");
  const form = $("#edit-form");
  const apply = $("#apply");
  const importButton = $("#import");
  const importFile = $("#import-file");
  const exportButton = $("#export");
  const status = $("#draft-status");
  const notice = $("#notice");
  const tabButtons = [...document.querySelectorAll("[data-section]")];
  const draftsKey = `bruno-editor-v1:${location.href.split(/[?#]/)[0]}`;
  const mobileSwitch = { editor: $("#show-editor"), preview: $("#show-preview") };
  const designs = { club: "Club", cartelera: "Cartelera", panorama: "Panorama" };
  const dateLabel = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  const cardFields = [
    { name: "title", label: "Título", kind: "text" },
    { name: "url", label: "Enlace", kind: "url" },
    { name: "image", label: "Foto", kind: "image", size: 1000 },
  ];
  const postFields = [
    cardFields[1], cardFields[2],
    { name: "title", label: "Referencia interna", kind: "text", optional: true, help: "Solo aparece en el editor. Las publicaciones se muestran sin texto sobre la foto." },
  ];
  const eventFields = [
    { name: "title", label: "Nombre", kind: "text" },
    { name: "date", label: "Fecha de inicio", kind: "date", width: "half" },
    { name: "end", label: "Fecha de fin", kind: "date", width: "half", optional: true },
    { name: "venue", label: "Venue", kind: "text", width: "third" },
    { name: "city", label: "Ciudad", kind: "text", width: "third" },
    { name: "province", label: "Provincia", kind: "text", width: "third" },
    { name: "url", label: "Link de compra", kind: "url" },
    { name: "image", label: "Flyer", kind: "image", width: "half", size: 1200 },
    { name: "cover", label: "Foto de portada", kind: "image", width: "half", optional: true, size: 1520, help: "Si la dejás vacía, se usa el flyer." },
    { name: "featured", label: "Destacar en Recomendados", kind: "check", width: "half" },
    { name: "upcoming", label: "Mostrar en Próximos", kind: "check", width: "half" },
  ];
  const profileFields = [
    { name: "email", label: "Correo de contacto", kind: "email", optional: true },
    { name: "instagram", label: "Usuario de Instagram", kind: "handle", width: "half", optional: true },
    { name: "tiktok", label: "Usuario de TikTok", kind: "handle", width: "half", optional: true },
    { name: "design", label: "Diseño del sitio", kind: "design" },
    { name: "hidePast", label: "Ocultar eventos pasados", kind: "check" },
  ];
  const sections = {
    channel: { name: "Canal de difusión", fields: [
      { name: "url", label: "Enlace del canal", kind: "url", optional: true, help: "Pegá el enlace de invitación. Si lo dejás vacío, la cápsula solo se verá en la vista previa." },
      { name: "image", label: "Foto del canal", kind: "image", size: 2200, optional: true, help: "Elegí una foto horizontal con el motivo principal a la derecha. El texto queda a la izquierda." },
    ] },
    events: { name: "Eventos", singular: "evento", add: "Agregar evento", empty: "Todavía no hay eventos.", fields: eventFields },
    links: { name: "Links", singular: "link", add: "Agregar link", empty: "Todavía no hay links.", fields: cardFields.map((field) => field.name === "url" ? { ...field, anchor: true } : field) },
    instagram: { name: "Instagram", singular: "publicación", add: "Agregar publicación", empty: "Todavía no hay publicaciones manuales de Instagram.", fields: postFields },
    tiktok: { name: "TikTok", singular: "publicación", add: "Agregar publicación", empty: "Todavía no hay publicaciones manuales de TikTok.", fields: postFields },
    profile: { name: "Perfil", fields: profileFields },
  };

  let section = location.hash === "#canal" ? "channel" : "events";
  let data;
  let draftActive = false;
  let revision = 0;
  let saved = 0;
  let saveTimer;
  let noticeTimer;
  let saveQueue = Promise.resolve();
  let submitEdition;
  let db;

  function el(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = window.glyphs?.[name] || "";
    return svg;
  }

  function button(iconName, label, className, handler, iconOnly = false) {
    const node = el("button", className);
    node.type = "button";
    node.append(icon(iconName));
    if (iconOnly) {
      node.setAttribute("aria-label", label);
      node.title = label;
    } else {
      node.append(label);
    }
    node.addEventListener("click", handler);
    return node;
  }

  function notify(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.hidden = false;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 8500);
  }

  function setStatus(message, state = "") {
    $("#status-text").textContent = message;
    status.dataset.state = state;
  }

  function validHttps(value) {
    if (!/^https:\/\/\S+$/i.test(value)) return false;
    try {
      const url = new URL(value);
      return url.hostname.length > 0 && !url.username && !url.password && !value.includes("\\");
    } catch {
      return false;
    }
  }

  function validImage(value) {
    return validHttps(value) ||
      /^assets\/(?:[\w-]+\/)*[\w-][\w.-]*\.(?:avif|gif|jpe?g|png|webp)$/i.test(value) ||
      /^data:image\/(?:avif|gif|jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  }

  function validDate(value) {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00Z");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  function clean(field, raw) {
    if (field.kind === "check") {
      if (typeof raw !== "boolean") throw new Error("Debe estar activado o desactivado.");
      return raw;
    }
    if (typeof raw !== "string") throw new Error("Usá un valor de texto.");
    const value = raw.trim();
    if (!value && field.optional) return "";
    if (!value) throw new Error("Completá este campo.");
    switch (field.kind) {
      case "id":
        if (!/^[\w-]+$/.test(value)) throw new Error("El identificador contiene caracteres inválidos.");
        break;
      case "date":
        if (!validDate(value)) throw new Error("Ingresá una fecha válida.");
        break;
      case "url":
        if (!validHttps(value) && !(field.anchor && /^#[\w-]+$/.test(value))) {
          throw new Error(field.anchor ? "Usá un enlace HTTPS o un ancla como #proximos." : "Usá un enlace HTTPS.");
        }
        break;
      case "image":
        if (!validImage(value)) throw new Error("Subí un archivo de imagen o usá una URL HTTPS.");
        break;
      case "email":
        if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value)) throw new Error("Ingresá un correo válido.");
        break;
      case "handle":
        if (!/^@?[\w.]+$/.test(value)) throw new Error("Usá el nombre de usuario sin el enlace del perfil.");
        return value.replace(/^@/, "");
      case "design":
        if (!Object.hasOwn(designs, value)) throw new Error("Elegí un diseño disponible.");
        break;
    }
    return value;
  }

  function exactKeys(value, expected, context) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).length !== expected.length || !expected.every((key) => Object.hasOwn(value, key))) {
      throw new Error(`${context} tiene campos faltantes o inesperados.`);
    }
  }

  function validateRecord(value, fields, context) {
    exactKeys(value, fields.map((field) => field.name), context);
    const record = {};
    for (const field of fields) {
      try {
        record[field.name] = clean(field, value[field.name]);
      } catch (error) {
        throw new Error(`${context}, ${field.label.toLowerCase()}. ${error.message}`);
      }
    }
    if (record.end && record.end < record.date) throw new Error(`${context}. La fecha de fin es anterior al inicio.`);
    return record;
  }

  function validateData(source) {
    // Las versiones anteriores a la cápsula solo guardaban el perfil y las listas.
    const withChannel = { channel: { url: "", image: "" }, ...source };
    // La marca de muestra solo corresponde a la primera instalación.
    if (typeof withChannel.mostrarMuestra === "boolean") delete withChannel.mostrarMuestra;
    exactKeys(withChannel, ["profile", "channel", "events", "links", "instagram", "tiktok"], "El archivo");
    const normalized = {
      profile: validateRecord(source.profile, profileFields, "Perfil"),
      channel: validateRecord(withChannel.channel, sections.channel.fields, sections.channel.name),
    };
    const ids = new Set();
    for (const key of ["events", "links", "instagram", "tiktok"]) {
      const config = sections[key];
      if (!Array.isArray(source[key])) throw new Error(`${config.name} debe ser una lista.`);
      const fields = key === "events" ? [{ name: "id", label: "ID", kind: "id" }, ...config.fields] : config.fields;
      normalized[key] = source[key].map((value, index) => {
        const context = `${config.name}, fila ${index + 1}`;
        const record = validateRecord(value, fields, context);
        if (key === "events") {
          if (ids.has(record.id)) throw new Error(`${context}. El identificador está repetido.`);
          ids.add(record.id);
        }
        return record;
      });
    }
    return normalized;
  }

  function parseFile(text) {
    const match = /^\s*window\.BRUNO\s*=\s*(\{[\s\S]*\})\s*;\s*$/.exec(text);
    if (!match) throw new Error("Elegí un datos.js con el formato del sitio.");
    let source;
    try {
      source = JSON.parse(match[1]);
    } catch {
      throw new Error("El contenido de datos.js debe ser JSON válido.");
    }
    return validateData(source);
  }

  function openDraftStore() {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 1200);
      let request;
      try {
        request = indexedDB.open("bruno-editor", 1);
      } catch {
        clearTimeout(timer);
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => request.result.createObjectStore("drafts");
      request.onsuccess = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = request.onblocked = () => {
        clearTimeout(timer);
        resolve(null);
      };
    });
  }

  function dbDraft(mode, draft) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("drafts", mode);
      const store = transaction.objectStore("drafts");
      const request = draft ? store.put(draft, draftsKey) : store.get(draftsKey);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function readDraft() {
    let local;
    try {
      local = JSON.parse(localStorage.getItem(draftsKey));
    } catch {
      local = null;
    }
    const indexed = db ? await dbDraft("readonly").catch(() => null) : null;
    return (indexed?.updatedAt || 0) > (local?.updatedAt || 0) ? indexed : local;
  }

  async function writeDraft(draft) {
    if (db) {
      try {
        await dbDraft("readwrite", draft);
        return;
      } catch {
        // A blocked or full database can still leave room in localStorage.
      }
    }
    localStorage.setItem(draftsKey, JSON.stringify(draft));
  }

  function saveLater() {
    revision += 1;
    const nextRevision = revision;
    const snapshot = { updatedAt: Date.now(), data };
    clearTimeout(saveTimer);
    setStatus("Guardando borrador…");
    saveTimer = setTimeout(() => {
      saveQueue = saveQueue.then(async () => {
        try {
          await writeDraft(snapshot);
          saved = nextRevision;
          if (revision === saved) setStatus("Borrador guardado en este dispositivo");
        } catch {
          if (revision === nextRevision) {
            setStatus("El navegador no pudo guardar el borrador. Descargá datos.js.", "error");
          }
        }
      });
    }, 180);
  }

  function sendPreview() {
    if (data && preview.contentWindow) {
      const origin = location.protocol === "file:" ? "*" : location.origin;
      preview.contentWindow.postMessage({ type: "bruno-preview", data, section }, origin);
    }
  }

  function applyData(next) {
    data = next;
    draftActive = true;
    enableContent();
    render();
    sendPreview();
    saveLater();
  }

  function renderImage(container, value) {
    container.replaceChildren(icon("ImagePlus"));
    if (!value || !validImage(value)) return;
    const image = el("img");
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = value;
    container.append(image);
  }

  function eventSummary(event) {
    const start = dateLabel.format(new Date(event.date + "T00:00:00Z"));
    if (!event.end || event.date === event.end) return `${start} · ${event.city}`;
    const end = dateLabel.format(new Date(event.end + "T00:00:00Z"));
    return `${start} – ${end} · ${event.city}`;
  }

  function itemUrlLabel(link) {
    return link.startsWith("#") ? link : new URL(link).hostname.replace(/^www\./, "");
  }

  function moveItem(index, offset) {
    const list = [...data[section]];
    const nextIndex = index + offset;
    if (!list[nextIndex]) return;
    [list[index], list[nextIndex]] = [list[nextIndex], list[index]];
    applyData({ ...data, [section]: list });
    const row = panel.querySelectorAll(".item")[nextIndex];
    const movedControl = row.querySelector(offset < 0 ? ".move-up" : ".move-down");
    (movedControl.disabled ? row.querySelector(".item-main") : movedControl).focus();
  }

  function removeItem(index) {
    const source = data[section];
    if (!window.confirm(`¿Borrar «${source[index].title}» del borrador?`)) return;
    applyData({ ...data, [section]: source.filter((_, position) => position !== index) });
    const row = panel.querySelectorAll(".item-main")[Math.min(index, source.length - 2)];
    (row || panel.querySelector(".add-item")).focus();
  }

  function renderItem(entry, index, total) {
    const thumb = el("span", "thumb");
    renderImage(thumb, entry.image);
    const main = el("button", "item-main");
    const copy = el("span", "item-copy");
    const details = section === "events" ? eventSummary(entry) : itemUrlLabel(entry.url);
    copy.append(el("strong", "", entry.title), el("small", "", details));
    if (section === "events") {
      const slots = [entry.featured && "Recomendados", entry.upcoming && "Próximos"].filter(Boolean);
      if (slots.length) copy.append(el("small", "", slots.join(" · ")));
    }
    main.type = "button";
    main.setAttribute("aria-label", `Editar ${entry.title}`);
    main.addEventListener("click", () => openEdition(index));
    main.append(thumb, copy, icon("Pencil"));

    const up = button("ArrowUp", `Subir ${entry.title}`, "icon-button move-up", () => moveItem(index, -1), true);
    const down = button("ArrowDown", `Bajar ${entry.title}`, "icon-button move-down", () => moveItem(index, 1), true);
    const remove = button("Trash2", `Borrar ${entry.title}`, "icon-button", () => removeItem(index), true);
    up.disabled = index === 0;
    down.disabled = index === total - 1;
    const actions = el("div", "item-actions");
    actions.append(up, down, remove);
    const row = el("li", "item");
    row.append(main, actions);
    return row;
  }

  function renderProfile() {
    const values = {
      email: data.profile.email || "Sin correo",
      instagram: data.profile.instagram ? "@" + data.profile.instagram : "Sin usuario",
      tiktok: data.profile.tiktok ? "@" + data.profile.tiktok : "Sin usuario",
      design: designs[data.profile.design],
      hidePast: data.profile.hidePast ? "Sí" : "No",
    };
    const details = el("dl", "profile-data");
    for (const field of profileFields) {
      const row = el("div");
      row.append(el("dt", "", field.label), el("dd", "", values[field.name]));
      details.append(row);
    }
    panel.append(details);
  }

  function render() {
    panel.replaceChildren();
    for (const tab of tabButtons) tab.setAttribute("aria-pressed", String(tab.dataset.section === section));
    const config = sections[section];
    const isProfile = section === "profile";
    const heading = el("div", "section-head");
    const title = !isProfile && (section === "instagram" || section === "tiktok") ? "Publicaciones manuales" : config.name;
    const single = isProfile || section === "channel";
    const add = button(single ? "Pencil" : "Plus", single ? (isProfile ? "Editar perfil" : "Editar canal") : config.add, "button add-item", () => openEdition());
    heading.append(el("h2", "", title), add);
    panel.append(heading);

    if (section === "channel") {
      panel.append(el("p", "section-note", "La cápsula aparece primero, debajo de la cabecera. Toda la foto abre el canal."));
      const details = el("dl", "profile-data");
      for (const [label, value] of [
        ["Enlace", data.channel.url || "Pendiente"],
        ["Foto", data.channel.image ? "Personalizada" : "Predeterminada"],
      ]) {
        const row = el("div");
        row.append(el("dt", "", label), el("dd", "", value));
        details.append(row);
      }
      panel.append(details);
      if (!data.channel.url) panel.append(el("p", "empty", "Pegá el enlace en Editar canal para que la cápsula aparezca en la web pública."));
      return;
    }
    if (isProfile) {
      renderProfile();
      return;
    }
    if (section === "instagram" || section === "tiktok") {
      const note = el("p", "section-note");
      const docs = el("a", "", "Guía de sincronización");
      docs.href = "tools/REDES.md";
      docs.target = "_blank";
      docs.rel = "noopener";
      note.append("Para traer publicaciones de tu cuenta automáticamente, consultá la ", docs, ".");
      panel.append(note);
    }
    const entries = data[section];
    if (entries.length === 0) {
      panel.append(el("p", "empty", config.empty));
      return;
    }
    const list = el("ul", "item-list");
    entries.forEach((entry, index) => list.append(renderItem(entry, index, entries.length)));
    panel.append(list);
  }

  function fieldLabel(field) {
    const tag = field.kind === "image" ? "legend" : "label";
    const label = el(tag, "", field.label);
    if (tag === "label") label.htmlFor = `field-${field.name}`;
    if (field.optional) label.append(" ", el("span", "optional", "(opcional)"));
    return label;
  }

  function errorControl(field, wrapper, input) {
    const message = el("p", "field-error");
    message.id = `error-${field.name}`;
    message.hidden = true;
    message.setAttribute("aria-live", "polite");
    input.setAttribute("aria-describedby", message.id);
    wrapper.append(message);
    return {
      input,
      report(error = "") {
        message.hidden = !error;
        message.textContent = error;
        if (error) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
      },
    };
  }

  async function resizedImage(file, size) {
    if (file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name)) throw new Error("Elegí una foto o imagen rasterizada.");
    if (file.size > 30 * 1024 * 1024) throw new Error("Elegí una imagen de hasta 30 MB.");
    const source = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("El navegador no pudo abrir esta imagen. Probá con JPG, PNG o WebP."));
        image.src = source;
      });
      const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = el("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("El navegador no pudo preparar la imagen.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/webp", .83);
      if (!validImage(result)) throw new Error("El navegador no pudo guardar esta imagen.");
      return result;
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  function renderImageField(field, initial, wrapper) {
    wrapper.classList.add("image-field");
    const thumb = el("div", "image-preview");
    const controls = el("div", "image-controls");
    const options = el("div", "image-options");
    const actions = el("div", "image-buttons");
    const file = el("input");
    file.type = "file";
    file.accept = "image/*";
    file.hidden = true;
    const input = el("input");
    input.id = `field-${field.name}`;
    input.type = "text";
    input.inputMode = "url";
    input.autocapitalize = "off";
    input.spellcheck = false;
    input.placeholder = "https://…";
    input.setAttribute("aria-label", `URL de ${field.label.toLowerCase()}`);
    let uploaded = initial.startsWith("data:") ? initial : "";
    if (!uploaded) input.value = initial;

    const upload = button("Upload", "Subir imagen", "button", () => file.click());
    const remove = button("X", "Quitar", "button", () => {
      uploaded = "";
      input.value = "";
      control.report();
      refresh();
      input.focus();
    });
    const value = () => input.value.trim() || uploaded;
    const refresh = () => {
      renderImage(thumb, value());
      remove.hidden = !value();
      input.placeholder = uploaded ? "Imagen incorporada · pegá URL para cambiarla" : "https://…";
    };
    actions.append(upload, remove, file);
    options.append(input, actions);
    controls.append(thumb, options);
    wrapper.append(fieldLabel(field), controls);
    if (field.help) wrapper.append(el("p", "field-help", field.help));
    const control = errorControl(field, wrapper, input);
    const setLoading = (loading) => {
      wrapper.toggleAttribute("data-loading", loading);
      input.disabled = loading;
      upload.disabled = loading;
      remove.disabled = loading;
      apply.disabled = Boolean($("#fields [data-loading]"));
    };

    input.addEventListener("input", () => {
      uploaded = "";
      control.report();
    });
    input.addEventListener("change", refresh);
    file.addEventListener("change", async () => {
      const selected = file.files[0];
      file.value = "";
      if (!selected) return;
      setLoading(true);
      control.report("Preparando imagen…");
      try {
        const encoded = await resizedImage(selected, field.size);
        if (!wrapper.isConnected || !modal.open) return;
        input.value = "";
        uploaded = encoded;
        control.report();
        refresh();
      } catch (error) {
        control.report(error.message);
      } finally {
        if (wrapper.isConnected) setLoading(false);
      }
    });
    refresh();
    return { ...control, value };
  }

  function renderField(field, value, destination) {
    const wrapper = el(field.kind === "image" ? "fieldset" : "div", `field ${field.width || ""}`);
    destination.append(wrapper);
    if (field.kind === "image") return renderImageField(field, value, wrapper);

    const label = fieldLabel(field);
    if (field.kind === "check") {
      const input = el("input");
      input.id = `field-${field.name}`;
      input.type = "checkbox";
      input.checked = value;
      label.className = "checkbox-label";
      label.prepend(input);
      wrapper.append(label);
      return { ...errorControl(field, wrapper, input), value: () => input.checked };
    }

    const input = el(field.kind === "design" ? "select" : "input");
    input.id = `field-${field.name}`;
    if (field.kind === "design") {
      for (const [key, name] of Object.entries(designs)) {
        const option = el("option", "", name);
        option.value = key;
        input.append(option);
      }
    } else {
      input.type = ["email", "date"].includes(field.kind) ? field.kind : "text";
      if (field.kind === "url") {
        input.inputMode = "url";
        input.placeholder = field.anchor ? "https://… o #proximos" : "https://…";
      }
      if (field.kind === "email") input.placeholder = "nombre@correo.com";
      if (field.kind === "handle") input.placeholder = "@usuario";
      if (field.kind !== "text") {
        input.spellcheck = false;
        input.autocapitalize = "off";
      }
    }
    input.value = value;
    if (!field.optional) input.required = true;
    wrapper.append(label, input);
    if (field.help) wrapper.append(el("p", "field-help", field.help));
    const control = errorControl(field, wrapper, input);
    input.addEventListener("input", () => control.report());
    return { ...control, value: () => input.value };
  }

  function newEventId() {
    const prefix = `evento-${Date.now().toString(36)}`;
    let id = prefix;
    for (let suffix = 2; data.events.some((event) => event.id === id); suffix += 1) id = `${prefix}-${suffix}`;
    return id;
  }

  function openEdition(index) {
    const key = section;
    const config = sections[key];
    const single = key === "profile" || key === "channel";
    const existing = single ? data[key] : data[key][index];
    $("#dialog-title").textContent = single ? "Editar " + config.name.toLowerCase() : existing ? `Editar ${config.singular}` : config.add;
    const fields = $("#fields");
    fields.replaceChildren();
    apply.disabled = false;
    const controls = config.fields.map((field) => {
      const initial = existing?.[field.name] ?? (field.kind === "check" ? field.name === "upcoming" : "");
      return { field, ...renderField(field, initial, fields) };
    });
    modal.showModal();
    controls[0].input.focus();

    submitEdition = () => {
      if (apply.disabled) return;
      const result = {};
      let firstError;
      for (const control of controls) {
        try {
          result[control.field.name] = clean(control.field, control.value());
          control.report();
        } catch (error) {
          control.report(error.message);
          firstError ||= control.input;
        }
      }
      if (result.date && result.end && result.end < result.date) {
        const end = controls.find((control) => control.field.name === "end");
        end.report("La fecha de fin tiene que ser igual o posterior al inicio.");
        firstError ||= end.input;
      }
      if (firstError) {
        firstError.focus();
        return;
      }
      if (single) {
        modal.close();
        applyData({ ...data, [key]: result });
        panel.querySelector(".add-item").focus();
        return;
      }
      const list = [...data[key]];
      if ((key === "instagram" || key === "tiktok") && !result.title) {
        result.title = config.name + " · " + (new URL(result.url).pathname.split("/").filter(Boolean).pop() || (index ?? list.length) + 1);
      }
      const entry = key === "events" ? { id: existing?.id || newEventId(), ...result } : result;
      const nextIndex = index ?? list.length;
      list[nextIndex] = entry;
      modal.close();
      applyData({ ...data, [key]: list });
      panel.querySelectorAll(".item-main")[nextIndex].focus();
    };
  }

  function download() {
    try {
      const normalized = validateData(data);
      const json = JSON.stringify(normalized, null, 2)
        .replace(/</g, "\\u003c")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
      const content = `window.BRUNO = ${json};\n`;
      const url = URL.createObjectURL(new Blob([content], { type: "text/javascript;charset=utf-8" }));
      const link = el("a");
      link.href = url;
      link.download = "datos.js";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      notify("Tu archivo datos.js está listo. Reemplazá docs/contenido/datos.js en el repositorio para publicarlo.");
    } catch (error) {
      notify(error.message);
    }
  }

  importButton.addEventListener("click", () => importFile.click());
  exportButton.addEventListener("click", download);
  importFile.addEventListener("change", async () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file) return;
    try {
      const next = parseFile(await file.text());
      if (draftActive && !window.confirm("¿Reemplazar el borrador actual por este archivo?")) return;
      applyData(next);
      notify(`Importaste ${file.name} al editor.`);
    } catch (error) {
      notify(error.message);
    }
  });

  tabButtons.forEach((tab) => tab.addEventListener("click", () => {
    section = tab.dataset.section;
    render();
    if (["channel","instagram","tiktok"].includes(section)) sendPreview();
  }));
  for (const [view, control] of Object.entries(mobileSwitch)) {
    control.addEventListener("click", () => {
      $("#workspace").dataset.view = view;
      for (const [key, toggle] of Object.entries(mobileSwitch)) toggle.setAttribute("aria-pressed", String(key === view));
      if (view === "preview") sendPreview();
    });
  }
  $("#close-dialog").addEventListener("click", () => modal.close());
  $("#cancel-dialog").addEventListener("click", () => modal.close());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitEdition?.();
  });
  window.addEventListener("beforeunload", (event) => {
    if (revision === saved) return;
    event.preventDefault();
    event.returnValue = true;
  });

  async function start() {
    for (const placeholder of document.querySelectorAll("[data-icon]")) placeholder.replaceWith(icon(placeholder.dataset.icon));
    preview.addEventListener("load", sendPreview);
    preview.src = "docs/index.html?preview=1";
    db = await openDraftStore();
    const stored = await readDraft();
    if (stored) {
      try {
        data = validateData(stored.data);
        draftActive = true;
      } catch (error) {
        notify(`El borrador guardado tiene un error. ${error.message}`);
      }
    }
    if (!data) {
      try {
        data = validateData(window.BRUNO);
      } catch (error) {
        setStatus("Importá un datos.js válido para empezar.", "error");
        notify(error.message);
      }
    }
    importButton.disabled = false;
    if (!data) return;
    enableContent();
    setStatus(draftActive ? "Borrador guardado en este dispositivo" : "Archivo del sitio cargado");
    render();
    sendPreview();
  }

  function enableContent() {
    exportButton.disabled = false;
    for (const tab of tabButtons) tab.disabled = false;
  }

  start().catch(() => {
    importButton.disabled = false;
    setStatus("Importá un datos.js válido para empezar.", "error");
  });
})();
