# `~/.*`

My dotfiles for macOS and Linux. Anything specific to one machine goes in local
files that this repo sources.

## Install

```sh
git clone --recursive https://github.com/jonathanan/dotfiles ~/.dotfiles
~/.dotfiles/bootstrap.sh --packages   # --packages: Homebrew bundle (macOS) + mise install
```

`bootstrap.sh` is safe to run again. It backs up any file it replaces as
`<file>.bak.<timestamp>`.

## How local config works

Tools such as installers edit `~/.zshrc`, `~/.zshenv` and `~/.gitconfig` directly.
These files are local stubs, not symlinks, so the edits do not land in this repo:

| Local file | Loads from this repo | Local-only content |
|---|---|---|
| `~/.zshrc` | `zsh/zshrc` (which sources `~/.zshrc.local` last) | lines that installers append |
| `~/.zshenv` | `zsh/zshenv` | lines that installers append |
| `~/.gitconfig` | `git/gitconfig` (`[include]`) | `user.email`, other local settings |

herdr (TUI): `bin/herdr-config-sync` writes `~/.config/herdr/config.toml` from
`herdr/config.toml` plus an optional local `~/.config/herdr/config.local.toml`.

herdr-app (desktop): `bin/herdr-app-sync` copies custom mods from `herdr-app/mods/`
into `~/.config/herdr-app/mods/` and merges key bindings from `herdr-app/keys.json`
into the live `~/.config/herdr-app/keys.json`. Existing bindings are never removed.
Mods with no license to copy here are listed in `herdr-app/fetched-mods.tsv`: the
script fetches them at a pinned commit and checks each file's sha256. Before copying any
mod, it adds the 0px `desktop-notifications` and `helper-alerts` blocks to the `my-main`
layout, if that layout exists. `helper-alerts` posts a macOS notification when a sub-agent
is blocked, which `desktop-notifications` skips.
Backups go to `~/.local/state/herdr-app-aside/`.

Agent instructions: `agents/AGENTS.md` holds shared rules. Put local rules in
`~/.agents-local/*.md`, then run `bin/agents-sync` to write `~/.codex/AGENTS.md`,
`~/.kiro/steering/agents.md` (shared rules only) and, if it does not exist, a `~/.claude/CLAUDE.md` that imports both. It also refreshes
the herdr, hc and herdr-app skills (`<tool> --skill`) for Claude Code, kiro and Codex, and links each Claude Code
skill into `~/.agents/skills` for Codex. It skips skills that use Claude-only frontmatter or
tools; override with skill names in `~/.agents-local/codex-skip` or `codex-allow`. `zsh/zshrc`
reruns it in the background when a skill is added or removed, or herdr or hc changes.
It also turns on vim mode for the Claude Code and Codex prompts when the setting is absent.

## Project Structure

```
AGENTS.md       Notes for agents that edit this repo
agents/         Shared agent instructions for all projects (AGENTS.md)
bin/            Scripts on PATH (agents-sync, cheat-pager, claude-statusline, herdr-app-sync, herdr-config-sync)
cheat/          Cheatsheets. View with `cheat <name>`, list with `cheat -l`
git/            Shared git config and global gitignore
herdr/          Shared herdr TUI config (see herdr-config-sync)
herdr-app/      Shared herdr-app mods and key bindings (see herdr-app-sync)
lib/            Bootstrap helpers
link/           Symlinked to ~/.<name>; link/config/<app>/<file> to ~/.config/<app>/<file>
macos/          macOS only: Brewfile, WezTerm, tmux
vendor/         Git submodules (gpakosz/.tmux)
zsh/            Shared zsh config and antidote plugin list
bootstrap.sh    Link everything and write local stubs
```

Tools shared by macOS and Linux (node, python, fzf, fd, ripgrep, bat, cheat, herdr)
come from mise: `link/config/mise/config.toml`. neovim comes from mise on Linux
and from Homebrew on macOS.
