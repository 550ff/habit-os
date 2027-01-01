# Habit OS — Permanent Safety & Hardware Rules

- **Project path:** ALWAYS `/home/rahul/habit-os/` (never `$HOME`, because Backup Antigravity redirects `$HOME`).
- **Protected zones (NEVER touch, read, edit, or delete):**
  - `/home/rahul/.local/share/mirroros_v5`
  - `/home/rahul/.gemini/antigravity/`
  - `/home/rahul/AntigravityProfiles/`
  - `/home/rahul/.gemini-app-profile`
  - `/home/rahul/pc-opt/`
  - `/etc/udev/rules.d/51-yodrive-iqoo.rules`
  - `/etc/udev/rules.d/99-yodrive-uinput.rules`
  - Wi-Fi `mtu 1372` and any `/etc/*` optimizations.
- **Hardware / OOM safety:** Intel i5-2400S, Intel HD 2000 (no Vulkan), 4 GB DDR3 + zram, 5900 RPM HDD, `earlyoom` active. Run `npm test` and `npm run build` via `/home/rahul/.local/bin/run-bg`. Do NOT launch headless Chrome/Playwright.
- **Dependencies:** Use ONLY the installed packages (React 18, TypeScript 5.7, Vite 6, Vitest 3). Zero extra npm packages.
- **Sudo policy:** No passwordless sudo; print exact Terminal commands if an `apt` package is ever needed.
- **Performance rules:** ZERO CSS `backdrop-filter: blur()`. Animate strictly GPU-friendly `transform` and `opacity` with `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Data safety:** Versioned `localStorage` persistence (`schemaVersion = 1`) + JSON Export/Import backup so future updates never wipe habit history.
