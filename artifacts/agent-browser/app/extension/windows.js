import { layout, inventory, closeSessions, sessions, signature } from "./windows.mjs";

const main = document.querySelector("main");
const dialog = document.querySelector("dialog");
const cleanup = document.querySelector("#cleanup");
const message = document.querySelector("output");
const visited = new Map();
let selected, previous;

function report(error) {
  message.textContent = error.message;
}

function confirmClose(rows, all = false) {
  message.textContent = "";
  const count = rows.reduce((n, g) => n + g.tabs.length, 0);
  dialog.querySelector("h2").textContent = all ? "Close all windows?" : "Close " + (rows[0].label || rows[0].name) + "?";
  dialog.querySelector("p").textContent =
    `This closes ${count} ${count === 1 ? "tab" : "tabs"}${all ? " across all sessions, including Other" : ""}. Running work may stop and unsaved changes may be lost. Logins stay saved.`;
  dialog.querySelector('[value="close"]').textContent = all ? "Close all" : "Close";
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue !== "close") return;
    navigator.locks.request("agent-windows", async () => {
      const state = await inventory();
      const live = sessions(state);
      const signatures = new Set(rows.map(signature));
      const matches = live.filter(g => signatures.has(signature(g)));
      if (matches.length !== rows.length || (all && live.length !== rows.length))
        throw new Error("Tabs changed. Review the list and try again.");
      await closeSessions(matches, state.panel);
    }).then(update).catch(report);
  };
  dialog.showModal();
}

function row(g) {
  const tab = g.tabs.find(t => t.active) || g.tabs.at(-1);
  const item = document.createElement("article");
  item.classList.toggle("current", selected === g.windowId);
  item.innerHTML = '<button class="open"><strong></strong><small></small><b></b><span></span></button><button class="close">×</button>';
  const open = item.querySelector(".open");
  open.querySelector("strong").textContent = g.name;
  open.querySelector("small").textContent = g.tabs.length === 1 ? "1 tab" : g.tabs.length + " tabs";
  open.querySelector("b").textContent = g.label || "";
  open.querySelector("span").textContent = open.title = tab?.title || "No open tabs";
  open.onclick = async () => {
    try {
      const { side, content } = layout(screen.width, screen.height);
      const { panel } = await inventory();
      if (panel) {
        await chrome.windows.update(panel.windowId, side);
        await chrome.windows.update(g.windowId, content);
      }
      if (tab) await chrome.tabs.update(tab.id, { active: true });
      else if (g.markerId) await chrome.tabs.create({ windowId: g.windowId, active: true });
      await chrome.windows.update(g.windowId, { focused: true });
      visit(g.windowId);
    } catch (error) { report(error); }
  };
  const close = item.querySelector(".close");
  close.title = "Close " + (g.label || g.name);
  close.setAttribute("aria-label", close.title);
  close.onclick = () => confirmClose([g]);
  return item;
}

function visit(id) {
  selected = id;
  visited.set(id, Date.now());
  update();
}

async function refresh() {
  const rows = sessions(await inventory());
  const recent = g => Math.max(visited.get(g.windowId) || 0, ...g.tabs.map(t => t.lastAccessed || 0));
  rows.sort((a, b) => recent(b) - recent(a) || b.windowId - a.windowId);
  const snapshot = JSON.stringify([selected, rows.map(g => [signature(g), g.name, g.label,
    g.tabs.map(t => [t.active, t.title])])]);
  if (snapshot === previous) return;
  previous = snapshot;
  cleanup.disabled = !rows.length;
  cleanup.onclick = () => confirmClose(rows, true);
  main.replaceChildren(...rows.map(row));
}

function update() {
  if (!document.hidden) refresh().catch(report);
}
function title() {
  const [code, label] = location.hash.slice(1).split("&");
  document.title = decodeURIComponent(label || code) || "Agent windows";
}
title();
window.addEventListener("hashchange", title);
document.addEventListener("visibilitychange", update);
chrome.windows.onFocusChanged.addListener(async id => {
  if (document.hidden || id === chrome.windows.WINDOW_ID_NONE) return;
  const win = await chrome.windows.get(id).catch(() => null);
  if (win?.type === "normal") visit(id);
});
selected = (await chrome.windows.getLastFocused({ windowTypes: ["normal"] }).catch(() => null))?.id;
setInterval(update, 1000);
update();
