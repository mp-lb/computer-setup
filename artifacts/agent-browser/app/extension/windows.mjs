// Chromium can restore a popup at full screen width. Never place browser
// windows using the popup's reported width, even immediately after update().
export function layout(width, height) {
  const left = Math.min(240, Math.floor(width / 3));
  return {
    side: { left: 0, top: 0, width: left, height },
    content: { left, top: 0, width: width - left, height },
  };
}

// Also serialized into the running extension worker by the CLI.
export async function inventory() {
  const marker = chrome.runtime.getURL("windows.html#");
  const panel = chrome.runtime.getURL("windows.html");
  const url = t => t.pendingUrl || t.url || "";
  const tabs = await chrome.tabs.query({});
  const groups = (await chrome.tabGroups.query({})).map(g => ({
    name: g.title, windowId: g.windowId, groupId: g.id,
    tabs: tabs.filter(t => t.groupId === g.id),
  }));
  const free = tabs.filter(t => t.groupId === -1 && url(t) !== panel);
  const markers = free.filter(t => t.pinned && url(t).startsWith(marker));
  const ungrouped = [];
  for (const t of free) {
    if (markers.includes(t)) continue;
    const owners = markers.filter(m => m.windowId === t.windowId);
    if (owners.length !== 1) ungrouped.push(t);
  }
  for (const m of markers) {
    if (markers.some(other => other !== m && other.windowId === m.windowId)) continue;
    const [code, label = ""] = url(m).slice(marker.length).split("&");
    groups.push({
      name: decodeURIComponent(code), label: decodeURIComponent(label), windowId: m.windowId, markerId: m.id,
      tabs: free.filter(t => t.windowId === m.windowId && t !== m),
    });
  }
  return { groups, ungrouped, panel: tabs.find(t => url(t) === panel), marker };
}

// Called under the same Web Lock by both the CLI and the switcher.
export async function closeSessions(matches, panel) {
  const ids = matches.flatMap(g => g.tabs.map(t => t.id));
  const remove = [...ids, ...matches.map(g => g.markerId).filter(Boolean)];
  if (!remove.length) return 0;
  if (!(await chrome.tabs.query({})).some(t => !remove.includes(t.id) && t.id !== panel?.id))
    await chrome.tabs.create({ windowId: matches[0].windowId, active: false });
  for (const g of matches)
    if (g.groupId != null && g.tabs.length) await chrome.tabs.ungroup(g.tabs.map(t => t.id));
  await chrome.tabs.remove(remove);
  return ids.length;
}

export function sessions({ groups, ungrouped }) {
  const rows = [...groups];
  for (const t of ungrouped) {
    if (rows.some(g => g.windowId === t.windowId && g.unmanaged)) continue;
    rows.push({ name: "Other", unmanaged: true, windowId: t.windowId,
      tabs: ungrouped.filter(u => u.windowId === t.windowId) });
  }
  return rows;
}

export function signature(g) {
  return JSON.stringify([g.windowId, g.markerId, g.groupId, g.tabs.map(t => t.id).sort()]);
}
