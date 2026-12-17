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
    groups.push({
      name: decodeURIComponent(url(m).slice(marker.length)), windowId: m.windowId, markerId: m.id,
      tabs: free.filter(t => t.windowId === m.windowId && t !== m),
    });
  }
  return { groups, ungrouped, panel: tabs.find(t => url(t) === panel), marker };
}
