# Tool paths for bash, which ~/.bashrc loads from ~/.bashrc.d. Graphical
# sessions also get these from environment.d; text logins and scripts don't.
for d in "$HOME/.local/share/mise/shims" "$HOME/.local/share/npm-global/bin" "$HOME/Work/_bin"; do
  case ":$PATH:" in
    *":$d:"*) ;;
    *) [ -d "$d" ] && PATH="$d:$PATH" ;;
  esac
done
export PATH
