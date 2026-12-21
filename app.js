(() => {
"use strict";
const T = "planner_items";
const CATS = ["Atendimento", "Administrativo", "Estudo", "Pessoal"];
const MN = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const WD = ["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];
const $ = s => document.querySelector(s), pad = n => String(n).padStart(2, "0");
const PK = "pc27prefs"; // só preferências visuais (filtros); nunca dados clínicos
let prefs = { cat: "", st: "" };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(PK))); } catch (e) {}
const savePrefs = () => { try { localStorage.setItem(PK, JSON.stringify(prefs)); } catch (e) {} };

let sb, user = null, month = 0, week = 0, editing = null, items = [], seq = 0, timer;
if (new Date().getFullYear() === 2027) month = new Date().getMonth();

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => k === "class" ? e.className = v : k.startsWith("on") ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v));
  kids.forEach(k => e.append(k)); return e;
}
function fill(sel, opts, keep) { sel.replaceChildren(...opts.map(([v, t]) => el("option", { value: v }, t))); if (keep != null) sel.value = keep; }
function msg(t, err) { const m = $("#msg"); m.textContent = t || ""; m.className = "msg" + (err ? " err" : ""); }
const FAIL = "Falha de conexão com o servidor. Verifique a internet e tente novamente.";
function weeks(m) {
  const r = [], n = new Date(2027, m + 1, 0).getDate(); let d = 1;
  while (d <= n) { const w = new Date(2027, m, d).getDay(), l = Math.min(n - d + 1, w === 0 ? 1 : 8 - w); r.push([d, d + l - 1]); d += l; }
  return r;
}
async function run(p, ok) {
  try { const { error } = await p; if (error) throw error; if (ok) msg(ok); return true; }
  catch (e) { msg("Não foi possível concluir a operação. " + FAIL, 1); return false; }
}

async function draw() {
  const my = ++seq;
  $("#mes").textContent = MN[month]; $("#seal").textContent = pad(month + 1);
  const W = weeks(month), last = new Date(2027, month + 1, 0).getDate(); if (week > W.length) week = 0;
  fill($("#sem"), [["0", "Todas as semanas"], ...W.map((w, i) => [String(i + 1), `Semana ${i + 1} (${w[0]}–${w[1]})`])], String(week));
  const a = week ? W[week - 1][0] : 1, b = week ? W[week - 1][1] : last, ym = `2027-${pad(month + 1)}-`;
  let q = sb.from(T).select("*").gte("item_date", ym + pad(a)).lte("item_date", ym + pad(b)).order("item_date").order("created_at");
  if (prefs.cat) q = q.eq("category", prefs.cat);
  if (prefs.st) q = q.eq("status", prefs.st === "p" ? "pendente" : "concluido");
  const s = $("#q").value.trim().replace(/[,()%*\\_]/g, " ");
  if (s) q = q.or(`title.ilike.%${s}%,notes.ilike.%${s}%`);
  msg("Carregando…"); $("#list").setAttribute("aria-busy", "true");
  try {
    const { data, error } = await q; if (my !== seq) return; if (error) throw error;
    items = data; msg(""); render();
  } catch (e) { if (my !== seq) return; items = []; render(); msg("Não foi possível carregar os itens. " + FAIL, 1); }
  $("#list").removeAttribute("aria-busy");
}
function render() {
  const done = items.filter(i => i.status === "concluido").length;
  $("#sum").textContent = `${items.length} item(ns) · ${done} concluído(s) · ${items.length - done} pendente(s)`;
  const box = $("#list"); box.replaceChildren();
  if (!items.length) { box.append(el("p", { class: "empty" }, "Nenhum item neste filtro. Use + Novo item.")); return; }
  let last = "";
  items.forEach(i => {
    if (i.item_date !== last) {
      last = i.item_date; const dt = new Date(i.item_date + "T12:00:00");
      box.append(el("h3", {}, `${WD[dt.getDay()]}, ${dt.getDate()}/${pad(dt.getMonth() + 1)}`));
    }
    const ok = i.status === "concluido";
    const cb = el("input", { type: "checkbox", "aria-label": "Concluir: " + i.title, onchange: async e => {
      if (await run(sb.from(T).update({ status: e.target.checked ? "concluido" : "pendente" }).eq("id", i.id))) draw(); else e.target.checked = ok; } });
    cb.checked = ok;
    box.append(el("div", { class: "it" + (ok ? " c" : "") }, cb,
      el("div", { class: "b" }, el("div", { class: "t" }, i.title),
        el("div", { class: "m" }, el("span", { class: "tag" }, i.category)),
        i.notes ? el("div", { class: "m" }, i.notes) : ""),
      el("div", { class: "ac" },
        el("button", { "aria-label": "Editar " + i.title, onclick: () => openDlg(i) }, "Editar"),
        el("button", { class: "d", "aria-label": "Excluir " + i.title, onclick: async () => {
          if (confirm("Excluir este item?") && await run(sb.from(T).delete().eq("id", i.id))) draw(); } }, "Excluir"))));
  });
}
function openDlg(i) {
  editing = i ? i.id : null; $("#dt").textContent = i ? "Editar item" : "Novo item";
  $("#f-t").value = i ? i.title : ""; $("#f-n").value = i ? i.notes : "";
  $("#f-d").value = i ? i.item_date : `2027-${pad(month + 1)}-01`; $("#f-c").value = i ? i.category : CATS[0];
  $("#dlg").showModal(); $("#f-t").focus();
}
function download(name, text) {
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Aceita o formato do backup atual e o da versão local antiga (cat/date/done)
function toRows(arr) {
  return arr.filter(i => i && i.title && /^\d{4}-\d{2}-\d{2}$/.test(i.item_date || i.date)).map(i => ({
    user_id: user.id, title: String(i.title).slice(0, 120), item_date: i.item_date || i.date,
    category: String(i.category || i.cat || CATS[0]).slice(0, 40),
    status: (i.status === "concluido" || i.done === true) ? "concluido" : "pendente", notes: String(i.notes || "").slice(0, 500) }));
}

// ---- Autenticação ----
function showAuth(err) { $("#app").hidden = true; $("#out").hidden = true; $("#auth").hidden = false; $("#aerr").textContent = err || ""; msg(""); $("#list").replaceChildren(); items = []; }
async function showApp() {
  $("#auth").hidden = true; $("#app").hidden = false; $("#out").hidden = false;
  await migrateLocal(); draw();
}
async function migrateLocal() { // versão antiga guardava dados no localStorage: envia para a nuvem e apaga a cópia local
  let old; try { old = JSON.parse(localStorage.getItem("pc27")); } catch (e) { return; }
  if (!old || !Array.isArray(old.items) || !old.items.length) return;
  if (!confirm(`Foram encontrados ${old.items.length} item(ns) salvos neste aparelho pela versão antiga. Enviar para a nuvem e apagar a cópia local?`)) return;
  const rows = toRows(old.items);
  if (!rows.length || await run(sb.from(T).insert(rows), "Dados locais migrados.")) { try { localStorage.removeItem("pc27"); } catch (e) {} }
}
function init() {
  fill($("#f-c"), CATS.map(c => [c, c]));
  fill($("#cat"), [["", "Todas as categorias"], ...CATS.map(c => [c, c])], prefs.cat); $("#st").value = prefs.st;
  const cfgOk = typeof SUPABASE_URL !== "undefined" && !/COLE_AQUI/.test(SUPABASE_URL + SUPABASE_ANON_KEY) && window.supabase;
  if (!cfgOk) { showAuth("Configuração pendente: preencha SUPABASE_URL e SUPABASE_ANON_KEY no config.js."); $("#lb").disabled = true; return; }
  sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  sb.auth.onAuthStateChange((ev, session) => {
    const uid = session ? session.user.id : null;
    if (uid === (user && user.id)) return;
    user = session ? session.user : null;
    setTimeout(() => user ? showApp() : showAuth(), 0); // evita chamar a API dentro do callback
  });
}
$("#lf").onsubmit = async e => {
  e.preventDefault(); $("#aerr").textContent = ""; $("#lb").disabled = true; $("#lb").textContent = "Entrando…";
  try {
    const { error } = await sb.auth.signInWithPassword({ email: $("#em").value.trim(), password: $("#pw").value });
    if (error) $("#aerr").textContent = /invalid login/i.test(error.message) ? "E-mail ou senha incorretos." : /confirm/i.test(error.message) ? "Confirme seu e-mail antes de entrar." : "Não foi possível entrar: " + error.message;
    else $("#pw").value = "";
  } catch (x) { $("#aerr").textContent = "Falha de conexão. Verifique a internet e tente novamente."; }
  $("#lb").disabled = false; $("#lb").textContent = "Entrar";
};
$("#out").onclick = async () => { await sb.auth.signOut(); };

// ---- Interface ----
$("#prev").onclick = () => { month = (month + 11) % 12; week = 0; draw(); };
$("#next").onclick = () => { month = (month + 1) % 12; week = 0; draw(); };
$("#sem").onchange = e => { week = +e.target.value; draw(); };
$("#q").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(draw, 300); });
$("#cat").onchange = e => { prefs.cat = e.target.value; savePrefs(); draw(); };
$("#st").onchange = e => { prefs.st = e.target.value; savePrefs(); draw(); };
$("#add").onclick = () => openDlg();
$("#cx").onclick = () => $("#dlg").close();
$("#fm").onsubmit = async e => {
  e.preventDefault();
  const o = { title: $("#f-t").value.trim(), item_date: $("#f-d").value, category: $("#f-c").value, notes: $("#f-n").value.trim() };
  if (!o.title || !o.item_date) return;
  const p = editing ? sb.from(T).update(o).eq("id", editing) : sb.from(T).insert({ ...o, user_id: user.id });
  msg("Salvando…");
  if (await run(p)) { $("#dlg").close(); month = +o.item_date.slice(5, 7) - 1; week = 0; draw(); }
};
$("#exp").onclick = async () => {
  msg("Preparando backup…");
  try {
    const { data, error } = await sb.from(T).select("title,category,status,item_date,notes").order("item_date"); if (error) throw error;
    download("planner-clinico-2027-backup.json", JSON.stringify({ v: 2, exported_at: new Date().toISOString(), items: data }, null, 2)); msg("");
  } catch (x) { msg("Não foi possível gerar o backup. " + FAIL, 1); }
};
$("#imp").onclick = () => $("#file").click();
$("#file").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let rows; try { const r = JSON.parse(await f.text()); rows = toRows(Array.isArray(r.items) ? r.items : []); if (!rows.length) throw 0; } catch (x) { msg("Arquivo de backup inválido.", 1); return; }
  if (confirm(`Importar ${rows.length} item(ns) para a sua conta? Eles serão adicionados aos existentes.`)) { msg("Importando…"); if (await run(sb.from(T).insert(rows), "Backup importado.")) draw(); }
};
$("#prt").onclick = () => window.print();
$("#rst").onclick = async () => {
  if (prompt("Isso apaga TODOS os seus itens na nuvem. Exporte um backup antes. Digite APAGAR para confirmar:") === "APAGAR") {
    msg("Apagando…"); if (await run(sb.from(T).delete().eq("user_id", user.id), "Todos os itens foram apagados.")) draw();
  }
};
init();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
