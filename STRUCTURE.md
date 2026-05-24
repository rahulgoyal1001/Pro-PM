# Repository structure

**New to setup?** **[`README.md`](README.md)** — install via your IDE (required). The webpage in `pro-pm-console/` is optional.

This repo has **two top-level folders**. Only **`pro-pm/`** is required.

```
Pro-PM/                            ← repo root (open this in your IDE) · https://github.com/rahulgoyal1001/Pro-PM
├── README.md                      ← start here: clone, install, daily use
├── STRUCTURE.md                   ← this file
│
├── pro-pm/                        ← Pro PM harness (markdown “product OS”)
│   ├── README.md                  ← what Pro PM is, capabilities
│   ├── INSTALL.md                 ← wire Pro PM into Cursor, Claude Code, etc.
│   ├── HARNESS.md                 ← how router, skills, agents connect
│   ├── system-prompt.md           ← PM identity (loaded by your IDE)
│   ├── router.md                  ← auto-routes asks to skills/playbooks
│   ├── AGENTS.md                  ← optional repo-root pointer for Codex
│   ├── skills/                    ← 328+ PM skills (discover → measure)
│   ├── agents/                    ← 20 specialist agent definitions
│   ├── playbooks/                 ← 23 phased workflows (launch, planning, …)
│   ├── templates/                 ← PRD, roadmap, exec update scaffolds
│   ├── frameworks/                ← RICE, JTBD, etc. reference
│   ├── rules/                     ← behavior rules (zero-friction, security)
│   ├── context/                   ← your profile, company, products (you fill in)
│   │   ├── me/
│   │   ├── company/
│   │   ├── products/
│   │   └── integrations/
│   └── platform-adapters/         ← Cursor, Claude Code, Codex, Windsurf guides
│
└── pro-pm-console/                ← optional helper website (not required)
    ├── README.md                  ← run server, use Home / Console / Playbooks
    ├── server.py                  ← local API on port 3847
    ├── index.html                 ← marketing home + install guide + app shell
    ├── assets/
    │   ├── css/style.css
    │   ├── js/app.js              ← routing, install wizard, playbooks, chat
    │   ├── js/fallback-data.js    ← offline FAQ / install fallbacks
    │   └── data/playbooks-meta.json
    └── .pro-pm-console.json       ← created locally (API key, harness choice; gitignored)
```

## What lives where

| Path | Purpose |
|------|---------|
| `pro-pm/` | The harness your AI reads. **Do not rename** — paths in docs assume `pro-pm/`. |
| `pro-pm-console/` | Browser UI for setup, context forms, playbooks, and optional chat. **Does not change** harness logic except saving `pro-pm/context/` when you use forms. |
| Repo root | Open **this** folder in Cursor / Claude Code — not `pro-pm/` alone. |

## Two ways to work

1. **IDE (required)** — Download repo → open project in Cursor / Claude Code / Codex → wire Pro PM → work in chat every day. See [`README.md`](README.md).
2. **Console (optional)** — Run `pro-pm-console/server.py` for a helper webpage only if you want visual install steps or forms. Not needed for install or daily use.

Both use the same `pro-pm/` files when you use the console.
