/* =========================================================
   PERFIL — facturas y contabilidad de Mitchell Visuals
   Los datos viven en Cloudflare D1, detrás de /api (con código).
   ========================================================= */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (t = "") => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Todas las fechas se calculan con la hora de Costa Rica, aunque estés de viaje.
  const TZ = "America/Costa_Rica";
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  const MONTHS_LONG = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
  const addDays = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
  const fmtDate = (d) => (d ? new Date(d + "T12:00").toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" }) : "—");
  const money = (n, cur = "CRC") => new Intl.NumberFormat("es-CR", { style: "currency", currency: cur, maximumFractionDigits: cur === "CRC" ? 0 : 2 }).format(n || 0);
  const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];
  const TYPES = ["Fotografía", "Video", "Contenido para redes", "Edición", "Diseño / imágenes", "Cobertura de evento", "Otro"];
  const TCOLOR = { "Fotografía": "#ff4a1c", "Video": "#6aa8ff", "Contenido para redes": "#c77dff", "Edición": "#3ecf8e", "Diseño / imágenes": "#ffc145", "Cobertura de evento": "#ff8a3d", "Otro": "#8b8b91" };
  const DEFAULT_CATALOG = [
    ["Fotografía", "Sesión de fotos"], ["Fotografía", "Fotos de producto (por foto)"], ["Fotografía", "Retrato profesional"],
    ["Cobertura de evento", "Cobertura de partido"], ["Cobertura de evento", "Cobertura de evento"],
    ["Video", "Reel de 15 a 60 segundos"], ["Video", "Video de evento"], ["Video", "Videoclip"],
    ["Contenido para redes", "Paquete mensual de contenido"], ["Contenido para redes", "Imágenes para publicar"],
    ["Edición", "Edición y retoque (por foto)"], ["Edición", "Edición de video"],
    ["Diseño / imágenes", "Diseño de post o flyer"], ["Diseño / imágenes", "Portada o banner"],
    ["Otro", "Transporte"], ["Otro", "Entrega express"],
  ].map(([type, name]) => ({ type, name, price: 0 }));
  const typeOpts = (sel) => TYPES.map((t) => `<option${t === sel ? " selected" : ""}>${t}</option>`).join("");
  const tagHtml = (t) => `<span class="tag"><i style="background:${TCOLOR[t] || TCOLOR.Otro}"></i>${esc(t)}</span>`;
  const typesOf = (inv) => [...new Set((inv.items || []).map((it) => it.type || "Otro"))];
  const catalog = () => { try { const c = JSON.parse(state.settings.catalog || "null"); return Array.isArray(c) && c.length ? c : DEFAULT_CATALOG; } catch { return DEFAULT_CATALOG; } };
  const CATS = ["Gasolina", "Peajes y parqueo", "Transporte / Uber", "Comida en eventos", "Equipo y cámaras", "Lentes y accesorios", "Baterías y tarjetas de memoria", "Mantenimiento de equipo", "Software y suscripciones", "Almacenamiento en la nube", "Internet y teléfono", "Publicidad y redes", "Asistente o ayudante", "Entradas y acreditaciones", "Impresiones", "Impuestos y cargas sociales", "Otros"];
  const QUICK = [["Gasolina", "⛽"], ["Peajes y parqueo", "🅿️"], ["Comida en eventos", "🍔"], ["Software y suscripciones", "💻"], ["Equipo y cámaras", "📷"], ["Mantenimiento de equipo", "🔧"]];

  const state = { invoices: [], expenses: [], settings: {}, filter: "", editing: null };

  /* ---------- API ---------- */
  async function api(path, opts = {}) {
    const res = await fetch("/api/" + path, { credentials: "same-origin", headers: { "Content-Type": "application/json" }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
    let data = null; try { data = await res.json(); } catch {}
    if (res.status === 401 && path !== "login") { showLogin(); throw new Error("auth"); }
    if (!res.ok) throw Object.assign(new Error((data && (data.error && data.message ? data.message : data.error)) || "Error " + res.status), { status: res.status, data });
    return data;
  }
  const toast = (t) => { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2400); };

  /* ---------- inicio de sesión ---------- */
  function showLogin(msg = "") { $("#app").hidden = true; $("#login").hidden = false; $("#login-err").textContent = msg; setTimeout(() => $("#code").focus(), 50); }
  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true; $("#login-err").textContent = "";
    try { await api("login", { method: "POST", body: { code: $("#code").value } }); $("#code").value = ""; await boot(); }
    catch (err) { $("#login-err").textContent = err.message === "auth" ? "" : err.message; $("#code").select(); }
    finally { btn.disabled = false; }
  });
  $("#logout").addEventListener("click", async () => { try { await api("logout", { method: "POST" }); } catch {} showLogin("Sesión cerrada."); });

  async function boot() {
    try { const me = await api("me"); state.mail = !!(me && me.mail); }
    catch (e) { if (e.message !== "auth") showLogin(e.status === 503 ? e.message : "No se pudo conectar. " + e.message); return; }
    $("#login").hidden = true; $("#app").hidden = false;
    const [inv, exp, set] = await Promise.all([api("invoices"), api("expenses"), api("settings")]);
    state.invoices = inv; state.expenses = exp; state.settings = set;
    fillYears(); fillSettings(); fillCatalog(); renderAll();
  }

  /* ---------- pestañas ---------- */
  function go(tab) {
    $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $$(".view").forEach((v) => (v.hidden = v.dataset.view !== tab));
    history.replaceState(null, "", "#" + tab); scrollTo(0, 0);
  }
  $$(".tabs button").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  if (["facturas", "gastos", "ajustes"].includes(location.hash.slice(1))) go(location.hash.slice(1));

  /* ---------- estado efectivo (vencida se calcula) ---------- */
  const effStatus = (i) => (i.status === "enviada" && i.due_date && i.due_date < today() ? "vencida" : i.status);
  const pill = (s) => `<span class="pill ${s}">${s}</span>`;

  function renderAll() { renderSummary(); renderInvoices(); renderExpenses(); fillClients(); }

  /* ---------- RESUMEN ---------- */
  function fillYears() {
    const ys = new Set([+today().slice(0, 4)]);
    state.invoices.forEach((i) => ys.add(+i.issue_date.slice(0, 4)));
    state.expenses.forEach((x) => ys.add(+x.date.slice(0, 4)));
    const sel = $("#year"), cur = sel.value || today().slice(0, 4);
    sel.innerHTML = [...ys].sort((a, b) => b - a).map((y) => `<option>${y}</option>`).join("");
    sel.value = cur;
    const ms = $("#month");
    if (!ms.options.length) {
      ms.innerHTML = `<option value="">Todo el año</option>` + MONTHS_LONG.map((m, k) => `<option value="${String(k + 1).padStart(2, "0")}">${m[0].toUpperCase() + m.slice(1)}</option>`).join("");
      ms.value = today().slice(5, 7); // arranca en el mes actual
    }
  }
  $("#year").addEventListener("change", renderSummary);
  $("#month").addEventListener("change", renderSummary);

  /* Si dejas el perfil abierto, detecta el cambio de día, mes y año solo */
  let lastDay = today();
  setInterval(() => {
    const t = today(); if (t === lastDay) return;
    const newYear = t.slice(0, 4) !== lastDay.slice(0, 4), newMonth = t.slice(0, 7) !== lastDay.slice(0, 7);
    if ($("#year").value === lastDay.slice(0, 4) && ($("#month").value === lastDay.slice(5, 7) || $("#month").value === "")) {
      fillYears(); $("#year").value = t.slice(0, 4); if (newMonth && $("#month").value) $("#month").value = t.slice(5, 7);
    }
    lastDay = t;
    if (EF && !editingExp) EF.date.value = t;
    renderAll();
    if (newYear) toast(`¡Feliz ${t.slice(0, 4)}! Las facturas empiezan en MV-${t.slice(0, 4)}-001 🐐`);
    else if (newMonth) toast(`Nuevo mes: ${MONTHS_LONG[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`);
  }, 30000);

  function renderSummary() {
    const y = $("#year").value, m = $("#month").value;
    const period = m ? `${y}-${m}` : y;
    const pName = m ? `${MONTHS_LONG[+m - 1]} ${y}` : y;
    $("#year-label").textContent = pName;
    const inY = (d) => d && d.startsWith(period);
    const inYear = (d) => d && d.startsWith(y);
    const crc = (c) => c === "CRC";
    const paid = state.invoices.filter((i) => i.status === "pagada" && inY(i.paid_date || i.issue_date));
    const cobrado = paid.filter((i) => crc(i.currency)).reduce((s, i) => s + i.total, 0);
    const iva = paid.filter((i) => crc(i.currency)).reduce((s, i) => s + i.tax, 0);
    const open = state.invoices.filter((i) => i.status === "enviada");
    const porCobrar = open.filter((i) => crc(i.currency)).reduce((s, i) => s + i.total, 0);
    const vencidas = open.filter((i) => effStatus(i) === "vencida").length;
    const gastosY = state.expenses.filter((x) => inY(x.date));
    const gastos = gastosY.filter((x) => crc(x.currency)).reduce((s, x) => s + x.amount, 0);
    const balance = cobrado - iva - gastos;
    $("#cards").innerHTML = [
      ["hl", "Cobrado " + (m ? MONTHS_LONG[+m - 1] : y), money(cobrado), `${paid.length} factura${paid.length === 1 ? "" : "s"} pagada${paid.length === 1 ? "" : "s"}`],
      ["", "Por cobrar", money(porCobrar), vencidas ? `<span class="neg">${vencidas} vencida${vencidas === 1 ? "" : "s"}</span>` : `${open.length} enviada${open.length === 1 ? "" : "s"}`],
      ["", "Gastos " + (m ? MONTHS_LONG[+m - 1] : y), money(gastos), `${gastosY.length} registro${gastosY.length === 1 ? "" : "s"}`],
      ["", "Ganancia neta", `<span class="${balance >= 0 ? "pos" : "neg"}">${money(balance)}</span>`, "Cobrado − IVA − gastos"],
      ["", "IVA cobrado", money(iva), "Para tu declaración"],
    ].map(([c, k, v, s]) => `<div class="card ${c}"><span class="mono">${k}</span><b>${v}</b><small>${s}</small></div>`).join("");

    // gráfico mensual (colones)
    const inM = Array(12).fill(0), outM = Array(12).fill(0);
    state.invoices.filter((i) => i.status === "pagada" && crc(i.currency) && inYear(i.paid_date || i.issue_date)).forEach((i) => (inM[+(i.paid_date || i.issue_date).slice(5, 7) - 1] += i.total));
    state.expenses.filter((x) => crc(x.currency) && inYear(x.date)).forEach((x) => (outM[+x.date.slice(5, 7) - 1] += x.amount));
    const max = Math.max(1, ...inM, ...outM);
    $("#chart").innerHTML = MONTHS.map((mn, k) => `<div class="mcol${(m && String(k + 1).padStart(2, "0") !== $("#month").value) ? " dim" : ""}${(y + "-" + String(k + 1).padStart(2, "0")) === today().slice(0, 7) ? " now" : ""}" title="${mn}: cobrado ${money(inM[k])} · gastos ${money(outM[k])}"><div class="bars"><i class="bar in" style="height:${(inM[k] / max) * 100}%"></i><i class="bar out" style="height:${(outM[k] / max) * 100}%"></i></div><span>${mn}</span></div>`).join("");
    const usdIn = paid.filter((i) => !crc(i.currency)).reduce((s, i) => s + i.total, 0);
    const usdOut = gastosY.filter((x) => !crc(x.currency)).reduce((s, x) => s + x.amount, 0);
    $("#usd-note").textContent = usdIn || usdOut ? `Además en dólares: cobrado ${money(usdIn, "USD")} · gastos ${money(usdOut, "USD")} (no incluidos arriba).` : "Montos en colones.";

    const byType = {};
    paid.filter((i) => crc(i.currency)).forEach((i) => {
      const k = i.subtotal ? Math.max(0, i.subtotal - i.discount) / i.subtotal : 0;
      i.items.forEach((it) => { const t = it.type || "Otro"; byType[t] = (byType[t] || 0) + it.qty * it.price * k; });
    });
    const tsum = Object.values(byType).reduce((s, v) => s + v, 0), tl = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    $("#by-type").innerHTML = tl.length
      ? tl.map(([t, v]) => `<div class="bt"><span><i class="bt-dot" style="background:${TCOLOR[t] || TCOLOR.Otro}"></i> ${esc(t)}</span><div class="bt-bar"><span style="width:${(v / tl[0][1]) * 100}%;background:${TCOLOR[t] || TCOLOR.Otro}"></span></div><b>${money(v)}<small>${Math.round((v / tsum) * 100)}%</small></b></div>`).join("")
      : `<p class="muted">Cuando marques facturas como pagadas, aquí verás cuánto te deja cada tipo de trabajo.</p>`;

    $("#pending").innerHTML = open.length
      ? open.sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9")).map((i) => `<div class="mini"><span>${pill(effStatus(i))} ${esc(i.client)} <small class="muted">· vence ${fmtDate(i.due_date)}</small></span><span>${money(i.total, i.currency)}</span></div>`).join("")
      : `<p class="muted">Nada pendiente. 🐐</p>`;
    const byCat = {};
    gastosY.filter((x) => crc(x.currency)).forEach((x) => (byCat[x.category] = (byCat[x.category] || 0) + x.amount));
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    $("#cats").innerHTML = cats.length
      ? cats.map(([c, v]) => `<div class="mini" style="flex-direction:column;gap:0"><div style="display:flex;justify-content:space-between"><span>${esc(c)}</span><span>${money(v)}</span></div><div class="cat-bar" style="width:${(v / cats[0][1]) * 100}%"></div></div>`).join("")
      : `<p class="muted">Sin gastos registrados en ${pName}.</p>`;
  }

  /* ---------- FACTURAS ---------- */
  $$("#inv-filter button").forEach((b) => b.addEventListener("click", () => {
    state.filter = b.dataset.f; $$("#inv-filter button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderInvoices();
  }));
  $("#inv-search").addEventListener("input", renderInvoices);
  $("#inv-type").innerHTML += TYPES.map((t) => `<option>${t}</option>`).join("");
  $("#inv-type").addEventListener("change", renderInvoices);

  function renderInvoices() {
    const q = $("#inv-search").value.trim().toLowerCase();
    const ty = $("#inv-type").value;
    const rows = state.invoices.filter((i) => (!state.filter || effStatus(i) === state.filter) && (!ty || typesOf(i).includes(ty)) && (!q || i.client.toLowerCase().includes(q) || i.number.toLowerCase().includes(q)));
    $("#inv-list").innerHTML = rows.length
      ? rows.map((i) => `<div class="li click" data-id="${i.id}">
          <span class="n">${esc(i.number)}</span><span class="cl"><span class="c">${esc(i.client)}</span><span class="tags">${typesOf(i).map(tagHtml).join("")}</span></span><span class="d">${fmtDate(i.issue_date)}</span>
          <span class="t">${money(i.total, i.currency)}</span>${pill(effStatus(i))}
          <span class="acts">${i.status !== "pagada" && i.status !== "anulada" ? `<button class="icon" data-pay="${i.id}" title="Marcar pagada" aria-label="Marcar pagada">✓</button>` : ""}<button class="icon" data-print="${i.id}" title="PDF / imprimir" aria-label="PDF">⎙</button></span>
        </div>`).join("")
      : `<p class="empty">${state.invoices.length ? "No hay facturas con ese filtro." : "Aún no tienes facturas. Crea la primera con “Nueva factura”."}</p>`;
  }
  $("#inv-list").addEventListener("click", async (e) => {
    const pay = e.target.closest("[data-pay]"), pr = e.target.closest("[data-print]"), row = e.target.closest(".li");
    if (pay) { e.stopPropagation(); const i = state.invoices.find((x) => x.id == pay.dataset.pay); await saveInvoice({ ...i, status: "pagada", paid_date: today() }, i.id); toast("Factura marcada como pagada"); return; }
    if (pr) { e.stopPropagation(); printInvoice(state.invoices.find((x) => x.id == pr.dataset.print)); return; }
    if (row) openEditor(state.invoices.find((x) => x.id == row.dataset.id));
  });
  $$("[data-new-invoice]").forEach((b) => b.addEventListener("click", () => openEditor(null)));

  function fillClients() {
    const names = [...new Set(state.invoices.map((i) => i.client))];
    $("#client-list").innerHTML = names.map((n) => `<option value="${esc(n)}">`).join("");
  }

  /* ---------- EDITOR ---------- */
  const dlg = $("#editor"), F = $("#inv-form");
  function itemRow(it = { description: "", qty: 1, price: "", type: "Fotografía" }) {
    const d = document.createElement("div"); d.className = "it";
    d.innerHTML = `<select data-k="type" aria-label="Tipo de trabajo">${typeOpts(it.type || "Otro")}</select><input data-k="description" placeholder="Ej: Cobertura de partido" value="${esc(it.description)}" />
      <input data-k="qty" type="number" min="0" step="0.01" value="${esc(it.qty)}" inputmode="decimal" aria-label="Cantidad" />
      <input data-k="price" type="number" min="0" step="0.01" value="${esc(it.price)}" inputmode="decimal" placeholder="Precio" aria-label="Precio" />
      <span class="lt"></span><button class="icon" type="button" data-rm aria-label="Quitar línea">✕</button>`;
    $("#items").appendChild(d);
  }
  function readForm() {
    const d = Object.fromEntries(new FormData(F).entries());
    d.items = $$("#items .it").map((r) => ({ type: $("[data-k=type]", r).value, description: $("[data-k=description]", r).value.trim(), qty: +$("[data-k=qty]", r).value || 0, price: +$("[data-k=price]", r).value || 0 }));
    d.tax_rate = +d.tax_rate; d.discount = +d.discount || 0;
    return d;
  }
  function calc() {
    const d = readForm(), cur = d.currency;
    $$("#items .it").forEach((r, k) => ($(".lt", r).textContent = money(d.items[k].qty * d.items[k].price, cur)));
    const sub = d.items.reduce((s, it) => s + it.qty * it.price, 0), base = Math.max(0, sub - d.discount), tax = base * d.tax_rate / 100;
    renderProfit(base, cur);
    $("#ed-totals").innerHTML = `<dt>Subtotal</dt><dd>${money(sub, cur)}</dd>${d.discount ? `<dt>Descuento</dt><dd>− ${money(d.discount, cur)}</dd>` : ""}<dt>IVA ${d.tax_rate}%</dt><dd>${money(tax, cur)}</dd><dt class="big">Total</dt><dd class="big">${money(base + tax, cur)}</dd>`;
  }
  function renderProfit(base, cur) {
    const box = $("#ed-profit"), inv = state.editing;
    const ex = inv ? state.expenses.filter((x) => x.invoice_id === inv.id && x.currency === cur) : [];
    if (!ex.length) { box.hidden = true; return; }
    const g = ex.reduce((s, x) => s + x.amount, 0);
    box.hidden = false;
    box.innerHTML = `<dt>Gastos de este trabajo (${ex.length})</dt><dd>− ${money(g, cur)}</dd><dt class="big">Ganancia (sin IVA)</dt><dd class="big ${base - g >= 0 ? "pos" : "neg"}">${money(base - g, cur)}</dd>`;
  }
  F.addEventListener("input", calc);
  $("#add-item").addEventListener("click", () => { itemRow({ description: "", qty: 1, price: "", type: [...svcTypes].pop() || "Otro" }); calc(); $("#items .it:last-child [data-k=description]").focus(); });

  /* Selector rápido: se pueden marcar VARIOS tipos de trabajo; abajo salen
     los servicios de cada tipo marcado, agrupados. */
  const svcTypes = new Set();
  function renderSvcTypes() {
    $("#svc-types").innerHTML = TYPES.map((t) => `<button type="button" data-t="${t}" aria-pressed="${svcTypes.has(t)}"><i style="background:${TCOLOR[t]}"></i>${t}${svcTypes.has(t) ? " ✓" : ""}</button>`).join("");
    const box = $("#svc-items");
    if (!svcTypes.size) { box.hidden = true; return; }
    box.hidden = false;
    const cat = catalog();
    box.innerHTML = TYPES.filter((t) => svcTypes.has(t)).map((t) => `<div class="svc-group"><span class="mono" style="color:${TCOLOR[t]}">${esc(t)}</span><div class="svc-list">${
      cat.map((c, k) => (c.type === t ? `<button type="button" data-c="${k}">${esc(c.name)}${c.price ? `<small>${money(c.price)}</small>` : ""}</button>` : "")).join("") +
      `<button type="button" class="free" data-free="${esc(t)}">+ Otro trabajo de ${esc(t.toLowerCase())}</button>`}</div></div>`).join("");
  }
  $("#svc-types").addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]"); if (!b) return;
    svcTypes.has(b.dataset.t) ? svcTypes.delete(b.dataset.t) : svcTypes.add(b.dataset.t); renderSvcTypes();
  });
  $("#svc-items").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const c = b.dataset.free != null ? { type: b.dataset.free, name: "", price: "" } : catalog()[+b.dataset.c];
    // reemplaza la línea vacía inicial si no se ha usado
    const rows = $$("#items .it"), last = rows[rows.length - 1];
    if (rows.length === 1 && !$("[data-k=description]", last).value && !$("[data-k=price]", last).value) last.remove();
    itemRow({ description: c.name, qty: 1, price: c.price || "", type: c.type });
    calc();
    const nr = $("#items .it:last-child"); (c.name ? (c.price ? $("[data-k=qty]", nr) : $("[data-k=price]", nr)) : $("[data-k=description]", nr)).focus();
  });
  $("#items").addEventListener("click", (e) => { if (e.target.closest("[data-rm]")) { e.target.closest(".it").remove(); if (!$("#items .it")) itemRow(); calc(); } });
  $$("[data-close]", dlg).forEach((b) => b.addEventListener("click", () => dlg.close()));

  function openEditor(inv) {
    state.editing = inv;
    F.reset(); $("#items").innerHTML = ""; $("#ed-err").textContent = "";
    const v = inv || { issue_date: today(), due_date: addDays(today(), 15), currency: "CRC", status: "borrador", tax_rate: 13, discount: 0, items: [] };
    for (const k of ["client", "client_tax_id", "client_phone", "client_email", "issue_date", "due_date", "currency", "status", "notes", "discount", "tax_rate"]) if (F[k]) F[k].value = v[k] ?? "";
    (v.items.length ? v.items : [undefined]).forEach((it) => itemRow(it));
    $("#ed-number").textContent = inv ? inv.number : "Nueva factura";
    // al abrir una factura existente, quedan marcados los tipos que ya tiene
    svcTypes.clear(); if (inv) typesOf(inv).forEach((t) => svcTypes.add(t)); renderSvcTypes();
    $("#ed-delete").hidden = !inv;
    calc(); dlg.showModal();
    if (!inv) F.client.focus();
  }
  // al escribir un cliente conocido, completa sus datos
  F.client.addEventListener("change", () => {
    const prev = state.invoices.find((i) => i.client === F.client.value);
    if (prev && !state.editing) for (const k of ["client_tax_id", "client_phone", "client_email"]) if (!F[k].value) F[k].value = prev[k] || "";
  });

  async function saveInvoice(data, id) {
    const saved = id ? await api("invoices/" + id, { method: "PUT", body: data }) : await api("invoices", { method: "POST", body: data });
    const k = state.invoices.findIndex((x) => x.id === saved.id);
    if (k >= 0) state.invoices[k] = saved; else state.invoices.unshift(saved);
    state.invoices.sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id);
    fillYears(); renderAll();
    return saved;
  }
  F.addEventListener("submit", async (e) => {
    e.preventDefault(); $("#ed-err").textContent = "";
    try { const s = await saveInvoice(readForm(), state.editing && state.editing.id); dlg.close(); toast(`${s.number} guardada`); }
    catch (err) { if (err.message !== "auth") $("#ed-err").textContent = err.message; }
  });
  $("#ed-delete").addEventListener("click", async () => {
    const inv = state.editing; if (!inv || !confirm(`¿Eliminar la factura ${inv.number}? Esto no se puede deshacer.\n\nSi ya la enviaste, mejor márcala como "Anulada".`)) return;
    try { await api("invoices/" + inv.id, { method: "DELETE" }); state.invoices = state.invoices.filter((x) => x.id !== inv.id); dlg.close(); renderAll(); toast("Factura eliminada"); }
    catch (err) { $("#ed-err").textContent = err.message; }
  });
  async function saveIfNeeded() {
    try { const s = await saveInvoice(readForm(), state.editing && state.editing.id); state.editing = s; $("#ed-number").textContent = s.number; $("#ed-delete").hidden = false; return s; }
    catch (err) { if (err.message !== "auth") $("#ed-err").textContent = err.message; return null; }
  }
  /* Mensaje para el cliente según el estado de la factura
     - pendiente (borrador / enviada): cobro con total, vencimiento y datos de pago
     - vencida: recordatorio amable de pago
     - pagada: agradecimiento + comprobante, sin datos de pago
     - anulada: aviso de que queda sin efecto */
  function clientMessage(s, mode) {
    const st = state.settings, brand = st.business_name || "Mitchell Visuals";
    const b = (t) => (mode === "wa" ? `*${t}*` : t);
    const total = money(s.total, s.currency), kind = effStatus(s);
    const sign = mode === "mail" ? ["", st.owner_name || brand, [st.phone, "@Mitchells_Visuals"].filter(Boolean).join(" · ")] : [];
    const hello = mode === "wa" ? `¡Hola ${s.client}!` : `Hola ${s.client},`;
    const pay = st.payment_info ? [`\nDatos de pago:\n${st.payment_info}`] : [];
    let out;
    if (kind === "pagada") out = [
      hello, mode === "mail" ? "" : null,
      `✅ Confirmamos que recibimos tu pago de la factura ${b(s.number)}. ¡Muchas gracias!`,
      `Monto pagado: ${b(total)}`,
      s.paid_date ? `Fecha de pago: ${fmtDate(s.paid_date)}` : null,
      "", "Te comparto la factura cancelada como comprobante.",
      "", "Fue un gusto trabajar contigo. ¡Aquí estoy para el próximo proyecto! 🐐", ...sign];
    else if (kind === "anulada") out = [
      hello, mode === "mail" ? "" : null,
      `Te informo que la factura ${b(s.number)} quedó ${b("anulada")} y no tienes que pagarla.`,
      "Si tienes alguna duda, me escribes con gusto.", ...sign];
    else if (kind === "vencida") out = [
      hello, mode === "mail" ? "" : null,
      `Te escribo para recordarte que la factura ${b(s.number)} venció el ${fmtDate(s.due_date)} y aún está pendiente.`,
      `Total a pagar: ${b(total)}`, ...pay,
      "", "Si ya realizaste el pago, por favor envíame el comprobante y no hagas caso a este mensaje. ¡Gracias! 🐐", ...sign];
    else out = [
      hello, mode === "mail" ? "" : null,
      `Te comparto la factura ${b(s.number)} de ${brand}.`,
      `Total a pagar: ${b(total)}`,
      s.due_date ? `Fecha límite de pago: ${fmtDate(s.due_date)}` : null, ...pay,
      "", "Cuando realices el pago, por favor envíame el comprobante. ¡Gracias por tu confianza! 🐐", ...sign];
    return out.filter((x) => x !== null && x !== undefined);
  }
  $("#ed-print").addEventListener("click", async () => { const s = await saveIfNeeded(); if (s) printInvoice(s); });
  $("#ed-wa").addEventListener("click", async () => {
    const s = await saveIfNeeded(); if (!s) return;
    let phone = (s.client_phone || "").replace(/\D/g, ""); if (phone.length === 8) phone = "506" + phone;
    const lines = clientMessage(s, "wa");
    const touch = matchMedia("(pointer: coarse)").matches;
    // en computadora se abre la pestaña de WhatsApp ya (si se espera al PDF, el navegador la bloquea)
    const waWin = touch ? null : window.open("about:blank", "_blank");
    const btn = $("#ed-wa"), label = btn.textContent; btn.disabled = true; btn.textContent = "Preparando factura…";
    let file = null, link = "";
    try {
      file = await invoicePDF(s);
      const r = await api("invoice-link", { method: "POST", body: { id: s.id, pdf: await fileB64(file) } });
      link = r.url;
    } catch (err) { if (err.message !== "auth") toast(err.message || "No se pudo preparar la factura"); }
    btn.disabled = false; btn.textContent = label;
    if (!file && waWin) waWin.close();
    if (!file) return;
    // la factura va dentro del mensaje como enlace al PDF
    const msg = lines.join("\n") + (link ? `\n\n📄 *${effStatus(s) === "pagada" ? "Tu factura cancelada (PDF)" : "Tu factura en PDF"}:*\n${link}` : "");
    const canFiles = touch && navigator.canShare && navigator.canShare({ files: [file] });
    if (canFiles) {
      // Celular: menú de compartir con el PDF adjunto + mensaje con el enlace → elegir WhatsApp
      try { await navigator.clipboard.writeText(msg); } catch (e) {}
      const share = () => navigator.share({ files: [file], text: msg, title: `Factura ${s.number}` }).catch((e) => { if (e.name !== "AbortError") toast("No se pudo compartir: " + e.message); });
      try { await navigator.share({ files: [file], text: msg, title: `Factura ${s.number}` }); }
      catch (e) { if (e.name === "NotAllowedError") sharePrompt(share); else if (e.name !== "AbortError") toast("No se pudo compartir: " + e.message); }
    } else {
      // Computadora: abre el chat del cliente con el mensaje y la factura incluida (enlace al PDF)
      const url = `https://api.whatsapp.com/send?${phone ? "phone=" + phone + "&" : ""}text=${encodeURIComponent(msg)}`;
      if (waWin) { waWin.opener = null; waWin.location.href = url; } else window.open(url, "_blank", "noopener");
      if (!link) {
        const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.parentNode.removeChild(a); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        toast("No se pudo crear el enlace: PDF descargado para adjuntarlo 📎");
      }
    }
    if (s.status === "borrador") { await saveInvoice({ ...s, status: "enviada" }, s.id); toast("Marcada como enviada"); }
  });

  /* ---------- PDF real (para adjuntar en WhatsApp) ---------- */
  async function fileB64(file) {
    const buf = new Uint8Array(await file.arrayBuffer()); let bin = "";
    for (let k = 0; k < buf.length; k += 8192) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 8192));
    return btoa(bin);
  }
  const loadScript = (src) => new Promise((ok, bad) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => bad(new Error("No se pudo cargar el generador de PDF.")); document.head.appendChild(s); });
  let pdfLibs;
  async function invoicePDF(i) {
    pdfLibs = pdfLibs || Promise.all([loadScript("../assets/vendor/html2canvas.min.js"), loadScript("../assets/vendor/jspdf.umd.min.js")]);
    await pdfLibs;
    const stage = document.createElement("div"); stage.className = "pdf-stage"; stage.innerHTML = invoiceHTML(i);
    document.body.appendChild(stage);
    try {
      await waitImgs(stage); if (document.fonts) await document.fonts.ready;
      const canvas = await window.html2canvas(stage.firstElementChild, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: "mm", format: "letter", compress: true });
      const W = 215.9, H = 279.4, pageH = Math.round(canvas.width * H / W);
      for (let y = 0, n = 0; y < canvas.height - 4; y += pageH, n++) {
        const part = document.createElement("canvas"); part.width = canvas.width; part.height = Math.min(pageH, canvas.height - y);
        const ctx = part.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, part.width, part.height); ctx.drawImage(canvas, 0, -y);
        if (n) pdf.addPage();
        pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, part.height * W / canvas.width);
      }
      pdf.setProperties({ title: `Factura ${i.number}`, author: state.settings.business_name || "Mitchell Visuals" });
      const name = `Factura ${i.number} - ${i.client}`.replace(/[\\/:*?"<>|]+/g, "").slice(0, 80) + ".pdf";
      return new File([pdf.output("blob")], name, { type: "application/pdf" });
    } finally { stage.parentNode && stage.parentNode.removeChild(stage); }
  }
  function sharePrompt(run) {
    const box = document.createElement("div"); box.className = "share-sheet";
    box.innerHTML = `<p>📎 El PDF está listo. Toca para enviarlo.</p><button class="btn primary" type="button">Enviar PDF</button><button class="btn ghost" type="button">Cerrar</button>`;
    const [send, close] = box.querySelectorAll("button");
    const done = () => box.parentNode && box.parentNode.removeChild(box);
    send.addEventListener("click", () => { done(); run(); }); close.addEventListener("click", done);
    (dlg.open ? dlg : document.body).appendChild(box);
  }

  /* ---------- enviar por correo ---------- */
  $("#ed-mail").addEventListener("click", async () => {
    const to = F.client_email.value.trim();
    if (!to || !F.client_email.checkValidity()) { $("#ed-err").textContent = "Escribe el correo del cliente en la sección «Correo» para poder enviarle la factura."; F.client_email.focus(); return; }
    $("#ed-err").textContent = "";
    const s = await saveIfNeeded(); if (!s) return;
    const st = state.settings, brand = st.business_name || "Mitchell Visuals";
    const kind = effStatus(s);
    const subject = kind === "pagada" ? `Comprobante de pago — Factura ${s.number} — ${brand}` : kind === "anulada" ? `Factura ${s.number} anulada — ${brand}` : kind === "vencida" ? `Recordatorio de pago — Factura ${s.number} — ${brand}` : `Factura ${s.number} — ${brand}`;
    const body = clientMessage(s, "mail").join("\n");
    const btn = $("#ed-mail"), label = btn.textContent;
    if (state.mail) {
      // Envío automático desde el servidor (Resend) con el PDF adjunto
      if (!confirm(`¿Enviar la factura ${s.number} a ${to}?\n\nSe envía con el PDF adjunto y te llega una copia.`)) return;
      btn.disabled = true; btn.textContent = "Enviando…";
      try {
        const file = await invoicePDF(s);
        const buf = new Uint8Array(await file.arrayBuffer()); let bin = "";
        for (let k = 0; k < buf.length; k += 8192) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 8192));
        const r = await api("send-invoice", { method: "POST", body: { id: s.id, pdf: btoa(bin), filename: file.name } });
        if (r.invoice) { const k = state.invoices.findIndex((x) => x.id === r.invoice.id); if (k >= 0) state.invoices[k] = r.invoice; state.editing = r.invoice; F.status.value = r.invoice.status; renderAll(); }
        toast(`✉️ Factura enviada a ${r.to}`);
      } catch (err) { if (err.message !== "auth") { $("#ed-err").textContent = err.message; toast("No se pudo enviar el correo"); } }
      btn.disabled = false; btn.textContent = label;
      return;
    }
    btn.disabled = true; btn.textContent = "Creando PDF…";
    let file = null;
    try { file = await invoicePDF(s); } catch (err) { toast(err.message || "No se pudo crear el PDF"); }
    btn.disabled = false; btn.textContent = label;
    const mailto = `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const mobile = matchMedia("(pointer: coarse)").matches;
    if (file && mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
      // Celular: menú de compartir con el PDF → Gmail / Correo. El correo del cliente queda copiado.
      try { await navigator.clipboard.writeText(to); toast(`Correo copiado: ${to} — pégalo en «Para»`); } catch (e) {}
      const share = () => navigator.share({ files: [file], title: subject, text: body }).catch((e) => { if (e.name !== "AbortError") toast("No se pudo compartir: " + e.message); });
      try { await navigator.share({ files: [file], title: subject, text: body }); }
      catch (e) { if (e.name === "NotAllowedError") sharePrompt(share); else if (e.name !== "AbortError") toast("No se pudo compartir: " + e.message); }
    } else {
      // Computadora: descarga el PDF y abre el correo con destinatario, asunto y mensaje listos
      if (file) { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.parentNode.removeChild(a); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      location.href = mailto;
      if (file) toast("PDF descargado: arrástralo al correo como adjunto 📎");
    }
    if (s.status === "borrador") { await saveInvoice({ ...s, status: "enviada" }, s.id); toast("Marcada como enviada"); }
  });

  /* ---------- PDF / imprimir ---------- */
  function invoiceHTML(i) {
    const st = state.settings, cur = i.currency;
    const brand = st.business_name || "Mitchell Visuals";
    const status = effStatus(i);
    const stamp = status === "pagada" ? `<div class="iv-stamp">Pagada<small>${fmtDate(i.paid_date)}</small></div>` : status === "anulada" ? `<div class="iv-stamp void">Anulada</div>` : "";
    return `
      <div class="iv">
        <img class="iv-mark" src="../assets/goat-watermark.png" alt="" aria-hidden="true" />
        <header class="iv-head">
          <div class="iv-brand">
            <img src="../assets/logo.png" alt="" class="iv-logo" />
            <div><p class="iv-name">${esc(brand)}</p>
              <p>${[st.owner_name, st.tax_id && "Céd. " + st.tax_id].filter(Boolean).map(esc).join(" · ")}</p>
              <p>${[st.phone, st.email].filter(Boolean).map(esc).join(" · ")}</p>
              ${st.address ? `<p>${esc(st.address)}</p>` : ""}</div>
          </div>
          <div class="iv-title"><p class="iv-k">Factura proforma</p><h1>Factura</h1><p class="iv-num">${esc(i.number)}</p></div>
        </header>
        <div class="iv-bar"></div>

        <section class="iv-info">
          <div><h4>Facturar a</h4><p class="iv-client">${esc(i.client)}</p>
            ${i.client_tax_id ? `<p>Céd. ${esc(i.client_tax_id)}</p>` : ""}
            ${[i.client_phone, i.client_email].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("")}</div>
          <div class="iv-dates">
            <div><h4>Emitida</h4><p>${fmtDate(i.issue_date)}</p></div>
            ${i.due_date ? `<div><h4>Vence</h4><p>${fmtDate(i.due_date)}</p></div>` : ""}
            <div><h4>Moneda</h4><p>${cur === "CRC" ? "Colones (₡)" : "Dólares ($)"}</p></div>
          </div>
        </section>

        <table class="iv-items">
          <thead><tr><th>#</th><th>Descripción</th><th class="r">Cant.</th><th class="r">Precio</th><th class="r">Total</th></tr></thead>
          <tbody>${i.items.map((it, k) => `<tr><td class="iv-n">${String(k + 1).padStart(2, "0")}</td><td><b>${esc(it.description)}</b>${it.type && it.type !== "Otro" ? `<span class="iv-type">${esc(it.type)}</span>` : ""}</td><td class="r">${it.qty}</td><td class="r">${money(it.price, cur)}</td><td class="r">${money(it.qty * it.price, cur)}</td></tr>`).join("")}</tbody>
        </table>

        <section class="iv-bottom">
          <div class="iv-left">
            ${st.payment_info ? `<div class="iv-box"><h4>Datos de pago</h4><p>${esc(st.payment_info)}</p></div>` : ""}
            ${i.notes ? `<div class="iv-box"><h4>Notas</h4><p>${esc(i.notes)}</p></div>` : ""}
          </div>
          <div class="iv-tot">
            <div><span>Subtotal</span><span>${money(i.subtotal, cur)}</span></div>
            ${i.discount ? `<div><span>Descuento</span><span>− ${money(i.discount, cur)}</span></div>` : ""}
            <div><span>IVA ${i.tax_rate}%</span><span>${money(i.tax, cur)}</span></div>
            <div class="iv-grand"><span>Total</span><span>${money(i.total, cur)}</span></div>
          </div>
        </section>

        <div class="iv-thanks"><p>${esc(st.invoice_note || "¡Gracias por tu confianza!")}</p>${stamp}</div>

        <footer class="iv-foot">
          <div class="iv-foot-in">
            <span class="iv-slogan">Cabra solo hay una.</span>
            <span>${[st.phone, st.email, "@Mitchells_Visuals"].filter(Boolean).map(esc).join("  ·  ")}</span>
          </div>
          <p class="iv-legal">Documento proforma para control interno. No sustituye el comprobante electrónico emitido ante el Ministerio de Hacienda de Costa Rica.</p>
        </footer>
      </div>`;
  }
  const waitImgs = (root) => Promise.all([...root.querySelectorAll("img")].map((im) => im.complete ? 0 : new Promise((r) => { im.addEventListener("load", r, { once: true }); im.addEventListener("error", r, { once: true }); })));
  function printInvoice(i) {
    $("#print").innerHTML = invoiceHTML(i);
    const t = document.title; document.title = `${i.number} — ${i.client}`;
    const go = () => setTimeout(() => { window.print(); document.title = t; }, 150);
    const imgs = $$("#print img"); let left = imgs.length;
    if (!left) go(); else imgs.forEach((im) => (im.complete ? --left || go() : im.addEventListener("load", () => --left || go(), { once: true })));
  }

  /* ---------- GASTOS ---------- */
  const EF = $("#exp-form");
  let editingExp = null;
  const monthKey = (d) => d.slice(0, 7);
  const monthName = (k) => { const [y, m] = k.split("-"); return `${["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Setiembre","Octubre","Noviembre","Diciembre"][+m - 1]} ${y}`; };
  const invLabel = (id) => { const i = state.invoices.find((x) => x.id == id); return i ? `${i.number} · ${i.client}` : ""; };
  EF.date.value = today();
  $("#exp-quick").innerHTML = QUICK.map(([c, e]) => `<button type="button" data-q="${esc(c)}">${e} ${esc(c)}</button>`).join("");
  $("#exp-quick").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (!b) return; EF.category.value = b.dataset.q; EF.amount.focus(); });

  function fillExpInvoices() {
    const sel = $("#exp-invoice"), cur = sel.value;
    sel.innerHTML = `<option value="">Gasto general del negocio</option>` + state.invoices.filter((i) => i.status !== "anulada").map((i) => `<option value="${i.id}">${esc(i.number)} · ${esc(i.client)}</option>`).join("");
    sel.value = cur;
  }
  function resetExpForm() {
    const wasEditing = editingExp; editingExp = null; const d = EF.date.value; EF.reset(); EF.date.value = (!wasEditing && d) || today();
    $("#exp-mode").textContent = "Nuevo gasto"; $("#exp-save").textContent = "Agregar gasto"; $("#exp-cancel").hidden = true;
    $$("#exp-list .li.exp").forEach((r) => r.classList.remove("editing"));
  }
  $("#exp-cancel").addEventListener("click", resetExpForm);
  EF.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(EF).entries());
    body.recurring = EF.recurring.checked;
    try {
      const row = editingExp ? await api("expenses/" + editingExp, { method: "PUT", body }) : await api("expenses", { method: "POST", body });
      state.expenses = state.expenses.filter((x) => x.id !== row.id); state.expenses.push(row);
      state.expenses.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      toast(editingExp ? "Gasto actualizado" : "Gasto agregado");
      resetExpForm(); EF.category.focus();
      fillYears(); renderAll();
    } catch (err) { if (err.message !== "auth") toast(err.message); }
  });
  $("#exp-month").addEventListener("change", renderExpenses);
  $("#exp-cat-f").addEventListener("change", renderExpenses);

  function renderExpenses() {
    const all = [...new Set([...CATS, ...state.expenses.map((x) => x.category)])];
    $("#exp-cats").innerHTML = all.map((c) => `<option value="${esc(c)}">`).join("");
    fillExpInvoices();
    // filtros
    const months = [...new Set([monthKey(today()), ...state.expenses.map((x) => monthKey(x.date))])].sort().reverse();
    const mSel = $("#exp-month"), mCur = mSel.value;
    mSel.innerHTML = `<option value="">Todos los meses</option>` + months.map((k) => `<option value="${k}">${monthName(k)}</option>`).join("");
    mSel.value = months.includes(mCur) || mCur === "" ? mCur : "";
    const cSel = $("#exp-cat-f"), cCur = cSel.value;
    cSel.innerHTML = `<option value="">Todas las categorías</option>` + [...new Set(state.expenses.map((x) => x.category))].sort().map((c) => `<option>${esc(c)}</option>`).join("");
    cSel.value = cCur;
    const list = state.expenses.filter((x) => (!mSel.value || monthKey(x.date) === mSel.value) && (!cSel.value || x.category === cSel.value));

    // tarjetas
    const crcSum = (arr) => arr.filter((x) => x.currency === "CRC").reduce((s, x) => s + x.amount, 0);
    const thisM = state.expenses.filter((x) => monthKey(x.date) === monthKey(today()));
    const prevKey = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toLocaleDateString("en-CA").slice(0, 7); })();
    const prevM = crcSum(state.expenses.filter((x) => monthKey(x.date) === prevKey));
    const yearE = state.expenses.filter((x) => x.date.startsWith(today().slice(0, 4)));
    const fixed = crcSum(state.expenses.filter((x) => x.recurring && monthKey(x.date) === monthKey(today())));
    const linked = crcSum(yearE.filter((x) => x.invoice_id));
    const diff = crcSum(thisM) - prevM;
    $("#exp-cards").innerHTML = [
      ["hl", "Este mes", money(crcSum(thisM)), prevM ? `${diff >= 0 ? "▲" : "▼"} ${money(Math.abs(diff))} vs mes pasado` : `${thisM.length} gasto${thisM.length === 1 ? "" : "s"}`],
      ["", "Este año", money(crcSum(yearE)), `${yearE.length} registro${yearE.length === 1 ? "" : "s"}`],
      ["", "Gastos fijos del mes", money(fixed), "Se repiten cada mes"],
      ["", "Ligados a trabajos", money(linked), "Este año"],
    ].map(([c, k, v, sm]) => `<div class="card ${c}"><span class="mono">${k}</span><b>${v}</b><small>${sm}</small></div>`).join("");

    // gastos fijos pendientes de este mes
    const cur = monthKey(today());
    const templates = {};
    state.expenses.filter((x) => x.recurring).forEach((x) => { const k = x.category + "|" + x.description; if (!templates[k] || templates[k].date < x.date) templates[k] = x; });
    const pending = Object.values(templates).filter((t) => monthKey(t.date) < cur && !state.expenses.some((x) => x.recurring && monthKey(x.date) === cur && x.category === t.category && x.description === t.description));
    $("#recur").hidden = !pending.length;
    $("#recur").innerHTML = pending.length ? `<p>🔁 Tienes <b>${pending.length}</b> gasto${pending.length === 1 ? "" : "s"} fijo${pending.length === 1 ? "" : "s"} sin registrar este mes: ${pending.map((t) => esc(t.description || t.category)).join(", ")}.</p><button class="btn primary small" type="button" id="recur-add">Agregarlos (${money(crcSum(pending))})</button>` : "";
    const ra = $("#recur-add");
    ra && ra.addEventListener("click", async () => {
      ra.disabled = true;
      try {
        for (const t of pending) {
          const day = t.date.slice(8, 10), last = new Date(+cur.slice(0, 4), +cur.slice(5, 7), 0).getDate();
          const row = await api("expenses", { method: "POST", body: { ...t, date: `${cur}-${String(Math.min(+day, last)).padStart(2, "0")}`, invoice_id: "", recurring: true } });
          state.expenses.push(row);
        }
        state.expenses.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
        toast("Gastos fijos agregados"); fillYears(); renderAll();
      } catch (err) { if (err.message !== "auth") toast(err.message); ra.disabled = false; }
    });

    // lista agrupada por mes
    if (!list.length) {
      $("#exp-list").innerHTML = `<p class="empty">${state.expenses.length ? "No hay gastos con ese filtro." : "Aún no hay gastos. Registra gasolina, equipo, suscripciones… para ver tu ganancia real."}</p>`;
      return;
    }
    let html = "", lastM = "";
    for (const x of list) {
      const m = monthKey(x.date);
      if (m !== lastM) { lastM = m; html += `<div class="exp-month"><span>${monthName(m)}</span><span>${money(crcSum(list.filter((y) => monthKey(y.date) === m)))}</span></div>`; }
      const subs = [x.method, x.recurring ? "🔁 Mensual" : "", x.invoice_id ? `Trabajo: <b>${esc(invLabel(x.invoice_id) || "factura borrada")}</b>` : ""].filter(Boolean);
      html += `<div class="li exp click${editingExp === x.id ? " editing" : ""}" data-id="${x.id}"><span class="d">${fmtDate(x.date)}</span><span class="cl"><span class="c">${esc(x.category)}</span>${subs.length ? `<span class="sub">${subs.join(" · ")}</span>` : ""}</span><span class="d">${esc(x.description || "")}</span><span class="t">${money(x.amount, x.currency)}</span><span class="acts"><button class="icon" data-del="${x.id}" aria-label="Eliminar gasto">✕</button></span></div>`;
    }
    $("#exp-list").innerHTML = html;
  }
  $("#exp-list").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del]");
    if (b) {
      if (!confirm("¿Eliminar este gasto?")) return;
      try { await api("expenses/" + b.dataset.del, { method: "DELETE" }); state.expenses = state.expenses.filter((x) => x.id != b.dataset.del); if (editingExp == b.dataset.del) resetExpForm(); renderAll(); toast("Gasto eliminado"); }
      catch (err) { if (err.message !== "auth") toast(err.message); }
      return;
    }
    const row = e.target.closest(".li.exp"); if (!row) return;
    const x = state.expenses.find((y) => y.id == row.dataset.id); if (!x) return;
    editingExp = x.id;
    for (const k of ["date", "category", "description", "amount", "currency", "method"]) EF[k].value = x[k] ?? "";
    fillExpInvoices(); EF.invoice_id.value = x.invoice_id || ""; EF.recurring.checked = !!x.recurring;
    $("#exp-mode").textContent = "Editando gasto"; $("#exp-save").textContent = "Guardar cambios"; $("#exp-cancel").hidden = false;
    $$("#exp-list .li.exp").forEach((r) => r.classList.toggle("editing", r === row));
    EF.scrollIntoView({ behavior: "smooth", block: "center" }); EF.amount.focus();
  });

  /* ---------- AJUSTES ---------- */
  const SF = $("#settings-form");
  function fillSettings() { for (const [k, v] of Object.entries(state.settings)) if (SF[k] && k !== "catalog") SF[k].value = v; }
  SF.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { state.settings = await api("settings", { method: "PUT", body: Object.fromEntries(new FormData(SF).entries()) }); $("#settings-ok").textContent = "Guardado ✓"; setTimeout(() => ($("#settings-ok").textContent = ""), 2500); }
    catch (err) { if (err.message !== "auth") $("#settings-ok").textContent = err.message; }
  });
  function catRow(c = { type: "Fotografía", name: "", price: "" }) {
    const d = document.createElement("div"); d.className = "cat-row";
    d.innerHTML = `<select aria-label="Tipo">${typeOpts(c.type)}</select><input placeholder="Nombre del servicio" value="${esc(c.name)}" /><input type="number" min="0" step="1" inputmode="numeric" placeholder="Precio" value="${c.price || ""}" /><button class="icon" type="button" aria-label="Quitar">✕</button>`;
    $("#catalog").appendChild(d);
  }
  function fillCatalog() { $("#catalog").innerHTML = ""; catalog().forEach(catRow); }
  $("#cat-add").addEventListener("click", () => { catRow(); $("#catalog .cat-row:last-child input").focus(); });
  $("#catalog").addEventListener("click", (e) => { if (e.target.closest(".icon")) e.target.closest(".cat-row").remove(); });
  $("#catalog-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const list = $$("#catalog .cat-row").map((r) => { const [s, n, p] = $$("select, input", r); return { type: s.value, name: n.value.trim(), price: +p.value || 0 }; }).filter((x) => x.name);
    try { state.settings = await api("settings", { method: "PUT", body: { catalog: list } }); fillCatalog(); $("#catalog-ok").textContent = "Servicios guardados ✓"; setTimeout(() => ($("#catalog-ok").textContent = ""), 2500); }
    catch (err) { if (err.message !== "auth") $("#catalog-ok").textContent = err.message; }
  });

  const csv = (rows) => "\ufeff" + rows.map((r) => r.map((c) => { const s = String(c ?? ""); return /[",;\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
  const download = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $("#exp-inv").addEventListener("click", () => download(`facturas-${today()}.csv`, csv([["Número", "Cliente", "Tipos de trabajo", "Cédula", "Fecha", "Vence", "Moneda", "Subtotal", "Descuento", "IVA %", "IVA", "Total", "Estado", "Pagada el"], ...state.invoices.map((i) => [i.number, i.client, typesOf(i).join(" + "), i.client_tax_id, i.issue_date, i.due_date, i.currency, i.subtotal, i.discount, i.tax_rate, i.tax, i.total, effStatus(i), i.paid_date])])));
  $("#exp-exp").addEventListener("click", () => download(`gastos-${today()}.csv`, csv([["Fecha", "Categoría", "Descripción", "Monto", "Moneda", "Método de pago", "Mensual", "Trabajo"], ...state.expenses.map((x) => [x.date, x.category, x.description, x.amount, x.currency, x.method, x.recurring ? "Sí" : "", invLabel(x.invoice_id)])])));

  boot();
})();
