import { inventory } from "./windows.mjs";

const main = document.querySelector("main");
if (location.hash) document.title = decodeURIComponent(location.hash.slice(1));
let selected, previous;
async function refresh() {
  const { groups, ungrouped } = await inventory();
  for (const t of ungrouped) {
    if (groups.some(g => g.windowId === t.windowId && g.unmanaged)) continue;
    groups.push({ name: "Other", unmanaged: true, windowId: t.windowId,
      tabs: ungrouped.filter(u => u.windowId === t.windowId) });
  }
  const front = await chrome.windows.getLastFocused();
  if (front.type === "normal") selected = front.id;
  const rows = groups.map(g => {
    const tab = g.tabs.find(t => t.active) || g.tabs.at(-1);
    return { name: g.name, id: g.windowId, tab: tab?.id, count: g.tabs.length,
      title: tab?.title || "No open tabs", current: selected === g.windowId };
  });
  const snapshot = JSON.stringify(rows);
  if (snapshot === previous) return;
  previous = snapshot;
  main.replaceChildren(...rows.map(row => {
    const button = document.createElement("button");
    button.classList.toggle("current", row.current);
    button.innerHTML = "<small></small><strong></strong><span></span>";
    button.querySelector("strong").textContent = row.name;
    button.querySelector("small").textContent = row.count === 1 ? "1 tab" : row.count + " tabs";
    button.querySelector("span").textContent = button.title = row.title;
    button.onclick = async () => {
      if (row.tab) await chrome.tabs.update(row.tab, { active: true });
      await chrome.windows.update(row.id, { focused: true });
    };
    return button;
  }));
}
function update() {
  if (!document.hidden) refresh().catch(console.error);
}
document.addEventListener("visibilitychange", update);
setInterval(update, 1000);
update();
