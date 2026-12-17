# agent-browser

One Chromium that agents share, running on its own invisible screen, so it
never opens a window on the desktop. The user opens a window onto it when they
want to watch or step in, for example to approve a 1Password login or type a
one-time code. When and how agents should use it is in the `browse-web` skill
(`mplb/skills::browse-web.md`).

```sh
agent-browser start            # start the browser if needed; prints its debug port
agent-browser status           # whether it's running, its port and tab groups
agent-browser view [GROUP]     # open a window onto it, on GROUP's window if given (the "Agent browser" app does this; agents don't)
agent-browser stop             # stop the browser and its screen
agent-browser new-group        # print this Simplkode session’s window code (random outside Simplkode)
agent-browser open GROUP URL "Chat name"  # open URL in a new tab in tab group GROUP; prints the tab's id
agent-browser run GROUP [TAB]  # run JavaScript from stdin against GROUP's newest tab (or tab id TAB); prints what it returns
agent-browser screenshot GROUP [TAB] [--out FILE]  # screenshot GROUP's newest tab (or TAB); prints the file's path
agent-browser close GROUP      # close every tab in tab group GROUP
agent-browser tabs [GROUP] [--json]  # list tab groups and their tabs, with tab ids
```

A link `agent-browser://GROUP` (in a chat's notes, say) does the same as
`agent-browser view GROUP`: the "Agent browser" app handles the link type.

## Driving a tab

`run` reads a script from stdin, so there's no file to write. It runs with
Playwright's `page` (the tab), `context` and `browser` in scope, plus
`screenshot(file?)`, which saves a screenshot and returns its path. Whatever
the script returns is printed, as JSON unless it's a string. Each run connects,
acts and disconnects; the tab and its page stay as they are between runs.

```sh
agent-browser run k7q2 <<'EOF'
await page.getByLabel("Email").fill("someone@example.com");
await page.getByRole("button", { name: "Continue" }).click();
return { url: page.url(), shot: await screenshot() };
EOF
```

Actions time out after 15 seconds. Playwright's real mouse and keyboard input
(`page.mouse`, `page.keyboard`) works where a site ignores programmatic fills.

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
- GROUP is a window code. Keep using the code in the chat notes. In Simplkode
  `new-group` reserves a stable four-character code for the thread. Outside Simplkode
  save its random output for reuse.
- Pass the Simplkode chat name as the final argument to `open`. It updates
  the pinned tab and sidebar label. Omitting it preserves the existing label.
  Existing longer codes and links still work.
- The sidebar orders sessions by tab access and window focus. The × closes
  one entry. Clean up all closes all open tabs, including Other. Both ask
  first. Closed sessions disappear, but codes stay reserved for reuse.
  Run `agent-browser refresh` to reload the sidebar after an update.
- A pinned extension tab identifies each window across session restores. Leave
  it pinned. Selecting it shows the window list. All ordinary ungrouped tabs
  in that window belong to the session, including manually opened tabs.
  `close GROUP` removes them and the pinned tab. A blank tab keeps Chromium
  running when the last session closes.
- The CLI serializes window creation and cleanup in the extension worker.
  Existing open Chromium groups remain accessible by name. New sessions
  create no saved Chromium groups.
- `view` reserves space on the left of the VNC screen for a window list.
  Select a code or page title to raise that window. Reopen the viewer to
  restore the list if closed. Chromium restores open windows on startup.
- Chromium starts with `--disable-blink-features=AutomationControlled`, so
  pages don't see `navigator.webdriver = true` (which remote debugging would
  otherwise set) and bot checks like Cloudflare Turnstile let it through.
- Each session gets its own window. Chromium
  only draws a window's front tab, so `run` and `screenshot` bring their tab to
  the front of its group's window, which switches no one else's tab. Windows
  behind others still draw, and a new window opens behind the one in front, so
  agents never change what the user is watching. `view GROUP` raises GROUP's
  window.
- Background tabs aren't throttled, so a page keeps running while another tab
  of its group is in front.
- `run` and `screenshot` use `playwright-core`, installed globally by
  computer-setup's `agent-browser-playwright` layer.

It's installed by computer-setup's `agent-browser` layers: this folder goes to
`~/.local/lib/agent-browser`, the command to `~/.local/bin`, and the "Agent
browser" app to `~/.local/share/applications`.
