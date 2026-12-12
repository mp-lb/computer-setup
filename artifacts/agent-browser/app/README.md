# agent-browser

One Chromium that agents share, running on its own invisible screen, so it
never opens a window on the desktop. The user opens a window onto it when they
want to watch or step in, for example to approve a 1Password login or type a
one-time code. When and how agents should use it is in the `web-browsing` skill
(`mp-lb/skills::web-browsing.md`).

```sh
agent-browser start            # start the browser if needed; prints its debug port
agent-browser status           # whether it's running, its port and tab groups
agent-browser view [GROUP]     # open a window onto it, on GROUP's tab if given (the "Agent browser" app does this)
agent-browser stop             # stop the browser and its screen
agent-browser new-group        # print a new random tab group name for this session
agent-browser open GROUP URL   # open URL in a new tab in tab group GROUP; prints the tab's CDP target id
agent-browser close GROUP      # close every tab in tab group GROUP
agent-browser tabs [--json]    # list tab groups and their tabs
```

A link `agent-browser://GROUP` (in a chat's notes, say) does the same as
`agent-browser view GROUP`: the "Agent browser" app handles the link type.

## Driving a tab

Connect over the Chrome DevTools Protocol on the debug port, and find the tab
by the target id `open` printed. With Playwright:

```js
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
const context = browser.contexts()[0];
async function tabById(id) {
  for (const page of context.pages()) {
    const session = await context.newCDPSession(page);
    const { targetInfo } = await session.send("Target.getTargetInfo");
    await session.detach();
    if (targetInfo.targetId === id) return page;
  }
}
// ...
await browser.close(); // only disconnects; the browser keeps running
```

## How it works

- `Xvnc` (TigerVNC) provides the screen, 1600x900 by default
  (`AGENT_BROWSER_SIZE`). Its VNC stream is only on a private Unix socket in
  `$XDG_RUNTIME_DIR/agent-browser/`, never a network port. `view` opens
  TigerVNC's `vncviewer` on that socket; the clipboard is shared.
- Chromium (Fedora's `chromium-browser`) uses a persistent profile in
  `~/.local/share/agent-browser/profile`, so extensions and logins stay between
  runs. computer-setup's Chromium policy installs the 1Password extension. Apps
  register their browser connection (native messaging) for Chromium's default
  profile only, so `start` links those into this profile; that's how the
  extension reaches the 1Password app.
- Tab groups aren't part of CDP, so a small extension (`extension/`, loaded on
  every start) exposes Chrome's tabs and tabGroups APIs; the CLI calls them in
  its service worker over CDP. Each group gets a color from its name.
- Closing a group never closes the browser: if those were the window's last
  tabs, a blank tab is left.
- Chromium saves every tab group, so it starts with `--restore-last-session`:
  after a restart (or a crash or reboot) the open groups come back as they
  were. Otherwise each would stay behind as a closed saved group, and the next
  `open` would make a second group of the same name.
- Chromium starts with `--disable-blink-features=AutomationControlled`, so
  pages don't see `navigator.webdriver = true` (which remote debugging would
  otherwise set) and bot checks like Cloudflare Turnstile let it through.
- Background tabs aren't throttled, since agents work in them while another tab
  is in front.

It's installed by computer-setup's `agent-browser` layers: this folder goes to
`~/.local/lib/agent-browser`, the command to `~/.local/bin`, and the "Agent
browser" app to `~/.local/share/applications`.
