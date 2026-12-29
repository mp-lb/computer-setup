# computer-setup

Computer setup for Fedora, built on
[Fitout](https://github.com/mp-lb/fitout). Every change is reversible back to
vanilla Fedora; Fitout's [spec](https://github.com/mp-lb/fitout/blob/main/docs/spec.md)
has the rules ("The layer contract", "What down removes").

```bash
./setup.sh                 # install Fitout and choose what to set up
./setup.sh --dry-run       # the plan only
fitout uninstall -f fitout.yaml --only forum
fitout status -f fitout.yaml
bin/snapshot <name>        # record machine state, to diff before and after
bin/prove docker keyd      # round-trip steps one at a time and save the diffs
```

Download only the apps you want into `~/Downloads`. You can do this ahead
of time or let Fitout prompt you for missing files after you choose apps.
Deselect any apps you want to skip. Fitout remembers your choices.

- [1Password](https://1password.com/downloads/linux) and [Sublime Text](https://www.sublimetext.com/download) use Fedora RPMs.
- [VeraCrypt](https://veracrypt.io/en/Downloads.html) and [ComfyUI](https://www.comfy.org/download) use Linux AppImages. Verify VeraCrypt’s PGP signature.
- [Unreal Engine](https://www.unrealengine.com/en-US/linux) is off by default.
  Sign in to Epic and download `Linux_Unreal_Engine_5.9.0.zip` if you select it.
  Allow about 123 GiB for the ZIP and extracted editor together.

| Part | What |
|---|---|
| `fitout.yaml` | Every layer: apps (Flatpak, rpm, AppImage), mise runtimes and CLIs, npm CLIs, cloud CLIs, coding agents with skills and plugins, Docker, zsh, GNOME settings, wallpaper, dock pins, the Firefox policy, git over SSH |
| `kinds/` | Recipes specific to this setup: `pia`, `docker`, `github-ssh`, `zsh`, `gnome-apps`, `system-tuning`, `keyd`, `claude-code`, `global-instructions`, `fonts`, `blender-mcp`, `blender-extension`, `comfyui-node`, `comfyui-models`. Generic kinds (package, file, gsettings, mise, npm, rpm, ...) come from Fitout's kind registry |
| `artifacts/` | Files layers copy or read: wallpaper, AWS profiles, Firefox policy, zsh config, the GNOME app allowlist, Chromium launcher |
| `artifacts/work-bin/` | Our own scripts, on PATH as `~/Work/_bin` (a link to this folder). `inspect-repo <slug>` prints a repo's details, Simplkode entry, product manifest and Forum folder as YAML; `inspect-product <slug>` prints a product's manifest and the same for each of its repos; `mounts` mounts this computer's own drives (the `/mnt/*` entries its layers add) and shows them |
| `bin/snapshot` | Machine state in the places setups usually change (packages, `/etc`, services, GNOME settings, home's app folders) |
| `bin/related` | A wider snapshot: every path named like a step, anywhere, plus a deep listing of where setups write |
| `bin/prove` | Round-trips steps with both snapshots and saves the diffs in `tmp/prove/` |

Setup prompts you to sign in to Tailscale (`sudo tailscale up`), Forum
(`fm auth login`) and GitHub (`gh auth login`) after the unattended steps.
On Linux, Tailscale starts at boot. Setup skips its prompt if Tailscale is
already running and signed in. Other logins (`aws sso login`, `gcloud auth
login`, Codex) are yours to run.

To accept SSH connections over Tailscale, select **Allow incoming Tailscale
SSH** or run `fitout install -f fitout.yaml --only tailscale-ssh`. This uses
the built-in Tailscale SSH server and leaves OpenSSH and firewall settings
alone. Review the [tailnet policy](https://login.tailscale.com/admin/acls)
for who can reach port 22 and which local accounts they can use.

To add Singapore, Thailand, New Zealand, Australia (Sydney) and United States
(West) to GNOME, run

```bash
fitout install -f fitout.yaml --only pia-singapore,pia-thailand,pia-new-zealand,pia-australia,pia-united-states
```

For one location, use its layer ID, such as `--only pia-singapore`.
In Settings → Network → VPN, open each new profile’s Identity tab,
enter your PIA username and password and save the password for your user.
Connect manually when needed. Fitout leaves an existing matching profile
and its login in place, including on uninstall.

## Tests

`tests/vm/` runs the whole setup on a fresh Fedora Workstation VM, so changes
can be tried without touching this computer. It needs CPU virtualization
(`/dev/kvm`) and a Fedora Workstation ISO.

```bash
tests/vm/make-base ~/isos/Fedora-Workstation-Live-45-1.4.x86_64.iso  # once: install by hand in Boxes
tests/vm/make-base --finish   # once: ssh key, passwordless sudo, cache mount
tests/vm/run                  # install, restart, check; --keep to look around
tests/vm/run --uninstall      # then uninstall everything and do it all again
tests/vm/ssh                  # a shell in a kept VM
tests/vm/clean                # remove a kept VM; --all also the base and the cache
```

Each run boots a throwaway copy of the base VM, copies in the repo as checked
out (uncommitted changes too), Fitout and `~/Downloads`, and runs every layer
unattended, except Flatpaks and login layers (listed
in `tests/vm/run`). Downloads (Fitout's, dnf's, mise's and npm's) are kept in a
cache shared by every VM, so most files are downloaded once. Everything lives in
`~/.local/share/computer-setup-tests/`; logs go to `tmp/vm-tests/`.
`FITOUT_BIN=path` tests a local Fitout build.

`setup.sh` installs the latest Fitout release. To try unreleased Fitout
changes, run a local build instead: `~/Work/fitout/bin/fitout install -f
fitout.yaml`. Kinds come from the registry on GitHub;
`FITOUT_KINDS=~/Work/fitout/kinds` tests local changes to them.

## MAP Lab RPMs

Use Fitout 1.14.0 or later. Forum, Simplkode and Simplvoice verify both the
GitHub asset checksum and the package signature with a pinned key in a
temporary keyring. Fitout leaves system trust unchanged. For in-app RPM
updates, follow [Linux installation and RPM verification](https://mplb.dev/linux.html)
to decide whether to trust the publisher system-wide.
