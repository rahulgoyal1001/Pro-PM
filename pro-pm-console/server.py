#!/usr/bin/env python3
"""
Pro PM Console — local server.
Serves UI, writes context/, config, and Pro PM-powered chat via Anthropic API.
Does not modify harness skills or router logic.
"""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

PORT = 3847
ROOT = Path(__file__).resolve().parent
PRO_PM = ROOT.parent / "pro-pm"
CONTEXT = PRO_PM / "context"
CONFIG_PATH = ROOT / ".pro-pm-console.json"
AUTHOR = "Rahul Goyal"
DEFAULT_REPO_URL = os.environ.get(
    "PRO_PM_REPO_URL",
    "https://github.com/rahulgoyal1001/Pro-PM.git",
)

PRO_PM_BLOCK = """## Pro PM
This workspace includes Pro PM at `pro-pm/`.
- Follow `pro-pm/system-prompt.md` and `pro-pm/router.md` for all product management work.
- Use `pro-pm/context/_defaults.md` when context files are empty.
- Deliver complete drafts first; at most one clarifying question."""


def load_config() -> dict:
    if CONFIG_PATH.is_file():
        try:
            return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return {
        "harness": "claude-code",
        "ide_connected": False,
        "api_key_set": False,
        "setup_complete": False,
    }


def save_config(cfg: dict) -> None:
    # Never persist full API key in responses; store key separately
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def _read_text(path: Path, max_chars: int = 0) -> str:
    if not path.is_file():
        return ""
    text = path.read_text(encoding="utf-8")
    if max_chars and len(text) > max_chars:
        return text[:max_chars] + "\n\n[…truncated for API context…]"
    return text


def _write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def parse_profile_md(text: str) -> dict:
    role = domain = name = ""
    m = re.search(r"\*\*Role & Title:\*\*\s*(.+)", text)
    if m and not m.group(1).strip().startswith("<!--"):
        role = m.group(1).strip()
    m = re.search(r"\*\*Domain:\*\*\s*(.+)", text)
    if m and not m.group(1).strip().startswith("<!--"):
        domain = m.group(1).strip()
    m = re.search(r"## Name\s*\n+([^#\n].+)", text)
    if m:
        name = m.group(1).strip()
    return {"name": name, "role": role, "domain": domain}


def build_profile_md(name: str, role: str, domain: str) -> str:
    return f"""# My Profile

<!-- Pro PM Console — {AUTHOR} -->

## Minimum

**Role & Title:** {role or "<!-- Senior Product Manager -->"}
**Domain:** {domain or "<!-- B2B SaaS -->"}

---

## Name

{name}

## Role & Title

{role}

## Domain

{domain}
"""


def parse_company_md(text: str) -> dict:
    name = stage = mission = ""
    for field, pat in [
        ("name", r"\*\*Company Name:\*\*\s*(.+)"),
        ("stage", r"\*\*Stage:\*\*\s*(.+)"),
    ]:
        m = re.search(pat, text)
        if m:
            v = m.group(1).strip()
            if not v.startswith("<!--"):
                locals()[field] = v
    m = re.search(r"\*\*Company Name:\*\*\s*(.+)", text)
    if m:
        name = m.group(1).strip()
        if name.startswith("<!--"):
            name = ""
    m = re.search(r"\*\*Stage:\*\*\s*(.+)", text)
    if m:
        stage = m.group(1).strip()
        if stage.startswith("<!--"):
            stage = ""
    m = re.search(r"## Mission\s*\n+([^#\n].+)", text)
    if m:
        mission = m.group(1).strip()
    return {"name": name, "stage": stage, "mission": mission}


def build_company_md(name: str, stage: str, mission: str) -> str:
    return f"""# Company Overview

<!-- Pro PM Console -->

## Minimum

**Company Name:** {name or "<!-- Acme -->"}
**Stage:** {stage or "<!-- growth -->"}

---

## Company Name

{name}

## Stage

{stage}

## Mission

{mission}
"""


def harness_stats() -> dict:
    if not PRO_PM.is_dir():
        return {"skills": 0, "agents": 0, "playbooks": 0, "frameworks": 0, "personas": 0}
    skills_dir = PRO_PM / "skills"
    skills = len(list(skills_dir.rglob("*.md"))) if skills_dir.is_dir() else 0
    agents = len(list((PRO_PM / "agents").glob("*.md"))) if (PRO_PM / "agents").is_dir() else 0
    playbooks = len(list((PRO_PM / "playbooks").glob("*.md"))) if (PRO_PM / "playbooks").is_dir() else 0
    frameworks = len(list((PRO_PM / "frameworks").rglob("*.md"))) if (PRO_PM / "frameworks").is_dir() else 0
    personas = len(list((PRO_PM / "personas").rglob("*.md"))) if (PRO_PM / "personas").is_dir() else 0
    return {
        "skills": skills,
        "agents": agents,
        "playbooks": playbooks,
        "frameworks": frameworks,
        "personas": personas,
    }


def parse_playbook_file(path: Path) -> dict:
    text = _read_text(path)
    slug = path.stem
    title = slug.replace("-", " ").title()
    m = re.search(r"^#\s+(.+)\s*$", text, re.M)
    if m:
        title = m.group(1).strip()
    summary = ""
    m = re.search(r"## Overview\s*\n+([\s\S]*?)(?=\n## )", text)
    if m:
        summary = m.group(1).strip().split("\n\n")[0].replace("\n", " ")
        if len(summary) > 320:
            summary = summary[:317] + "…"
    phase_titles = [
        t.strip() for t in re.findall(r"^### Phase \d+:\s*(.+)$", text, re.M)
    ]
    deliverables = [
        d.strip() for d in re.findall(r"\*\*Output:\*\*\s*(.+)$", text, re.M)
    ]
    phases = len(phase_titles)
    chat_prompt = (
        f'Run the "{title}" playbook using pro-pm/playbooks/{slug}.md.\n\n'
        "Walk me through every phase in order. For each phase:\n"
        "- State the objective and key activities\n"
        "- Flag any human checkpoint and what you need from me\n"
        "- Produce the deliverables listed in that phase\n\n"
        "Start with Phase 1. Use the playbook file as the source of truth."
    )
    return {
        "title": title,
        "summary": summary,
        "phases": phases,
        "phase_titles": phase_titles,
        "deliverables": deliverables[:4],
        "chat_prompt": chat_prompt,
    }


def install_guide(cfg: dict) -> dict:
    repo = cfg.get("repo_url") or DEFAULT_REPO_URL
    folder = (cfg.get("clone_folder") or "Pro-PM").strip() or "Pro-PM"
    return {
        "repo_url": repo,
        "clone_folder": folder,
        "intro": (
            "Follow the six steps below in order. Each step tells you what you are doing, "
            "why it matters, and what to do if you get stuck — no prior Terminal experience required."
        ),
        "before_start": [
            "A Mac or Windows computer with ~500 MB free disk space.",
            "An AI editor: Cursor (easiest), Claude Code, Codex, or Windsurf — install one first.",
            "Optional: GitHub account to clone; you can also download a ZIP (step 1).",
            "Optional: Anthropic API key only if you want chat in this browser (step 6). IDE chat uses your editor's AI.",
        ],
        "glossary": [
            {"term": "Repository / repo", "def": "The project folder. Yours must contain pro-pm/ and pro-pm-console/."},
            {"term": "Repo root", "def": "The top folder you open in your IDE — not the pro-pm folder inside it."},
            {"term": "Terminal", "def": "Mac: Terminal.app or iTerm. Windows: PowerShell or Windows Terminal. Paste commands here."},
            {"term": "Harness", "def": "Your AI tool (Cursor, Claude Code, etc.) after Pro PM instructions are wired in."},
        ],
        "step_overview": [
            {
                "n": 1,
                "title": "Get Pro PM on your computer",
                "goal": "Download the project so pro-pm/ exists on disk.",
                "done_when": "You see folders pro-pm and pro-pm-console on your machine.",
            },
            {
                "n": 2,
                "title": "Start this web console",
                "goal": "Run the small local server that powers this page.",
                "done_when": "This site stays open at http://localhost:3847 without errors.",
            },
            {
                "n": 3,
                "title": "Open the project in your IDE",
                "goal": "Point your AI editor at the repo root folder.",
                "done_when": "Your editor file tree shows pro-pm/ as a subfolder.",
            },
            {
                "n": 4,
                "title": "Pick your IDE type",
                "goal": "Tell the guide which tool you use so commands match.",
                "done_when": "One harness card is selected (Claude Code, Cursor, etc.).",
            },
            {
                "n": 5,
                "title": "Wire Pro PM into the IDE",
                "goal": "Copy-paste commands so your IDE loads Pro PM rules.",
                "done_when": "Commands ran and Pro PM block is pasted in the right file.",
            },
            {
                "n": 6,
                "title": "Verify and go live",
                "goal": "Test one prompt in IDE; optionally enable browser chat.",
                "done_when": "IDE returns a full draft; you can open Command center.",
            },
        ],
        "path_zip": {
            "title": "No Git? Download ZIP instead",
            "cmd": None,
            "note": (
                f"On GitHub: Code → Download ZIP → extract → rename folder to {folder}. "
                f"Skip git clone; continue at step 2 from inside that folder."
            ),
        },
        "terminal_help": {
            "mac": "Open Terminal (Spotlight: type Terminal). Paste a command, press Enter.",
            "windows": "Open PowerShell (Start menu). Paste a command, press Enter.",
        },
        "faq": [
            {
                "q": "I don't see pro-pm/ after cloning",
                "a": "You may have opened the wrong folder. The repo root must list both pro-pm and pro-pm-console. Re-download or clone again.",
            },
            {
                "q": "localhost:3847 won't load",
                "a": "The server is not running. In Terminal, cd into the cloned repo, then run: cd pro-pm-console && python3 server.py. Keep that window open.",
            },
            {
                "q": "python3: command not found",
                "a": "Install Python 3 from python.org (check 'Add to PATH' on Windows). Then retry the server command.",
            },
            {
                "q": "I opened pro-pm/ instead of the repo root",
                "a": "Close the IDE and use File → Open Folder on the parent folder that contains pro-pm/ (one level up).",
            },
            {
                "q": "AI asks me to fill 10 context files first",
                "a": "Pro PM is not wired. Redo step 5: copy system-prompt + paste the Pro PM block. Restart the IDE chat.",
            },
            {
                "q": "cp: No such file or directory",
                "a": "Terminal is not in the repo root. Run cd path/to/your/Pro-PM first, then ls — you must see pro-pm listed.",
            },
            {
                "q": "Can I use Pro PM without this website?",
                "a": "Yes. Steps 1, 3, 4, 5 are enough for IDE-only. This console adds forms + browser chat (step 2 + optional API key).",
            },
            {
                "q": "Where is my API key stored?",
                "a": "Locally in pro-pm-console/.pro-pm-console.json on your machine — not uploaded to GitHub.",
            },
        ],
        "clone": [
            {
                "title": "Clone from GitHub",
                "cmd": f"git clone {repo} {folder}\ncd {folder}",
                "note": "Run in Terminal. Or download ZIP from GitHub and extract.",
            },
            {
                "title": "Verify harness folders exist",
                "cmd": f"ls pro-pm pro-pm-console",
                "note": "Repo root must contain pro-pm/ (harness) and pro-pm-console/ (this UI).",
            },
        ],
        "server": {
            "title": "Start the Pro PM Console (this UI)",
            "cmd": "cd pro-pm-console && python3 server.py",
            "note": "Then open http://localhost:3847 — keep this terminal running.",
        },
        "open_ide": {
            "title": "Open the repo root in your IDE",
            "cmd": None,
            "note": (
                "Cursor / VS Code: File → Open Folder → select the folder that contains "
                "pro-pm/ (not pro-pm/ itself). Claude Code: run claude from that same root."
            ),
        },
        "copy_into_project": {
            "title": "Already have a project? Copy harness only",
            "cmd": f"cp -r /path/to/{folder}/pro-pm ./pro-pm",
            "note": "Use your real path. Keep the folder name pro-pm/ so docs stay valid.",
        },
    }


def harness_instructions(harness: str) -> dict:
    base = {
        "block": PRO_PM_BLOCK,
        "harness": harness,
        "verify": [
            "Write a PRD for bulk export for enterprise admins",
            "Guide me through quarterly planning",
            "Draft a weekly product update for leadership",
        ],
        "verify_note": (
            "Paste one prompt in your IDE. You should get a full draft — not a request to "
            "fill ten context files. If not, re-attach pro-pm/system-prompt.md and router.md."
        ),
    }
    if harness == "cursor":
        base["steps"] = [
            {
                "title": "Wire system prompt",
                "cmd": "cp pro-pm/system-prompt.md .cursorrules",
                "note": "From repo root. Merges with existing .cursorrules if you already have one.",
            },
            {
                "title": "Link Pro PM rules (recommended)",
                "cmd": 'mkdir -p .cursor/rules && ln -sf "$(pwd)/pro-pm/rules/"*.md .cursor/rules/',
                "note": "Loads zero-friction and framework rules automatically.",
            },
            {
                "title": "Add Pro PM instruction block",
                "cmd": None,
                "note": "Paste the block below into .cursorrules or Cursor Settings → Rules.",
            },
            {
                "title": "Using Codex inside Cursor?",
                "cmd": None,
                "note": "Also paste the block into repo root AGENTS.md — see pro-pm/platform-adapters/codex.md",
            },
        ]
    elif harness == "codex":
        base["steps"] = [
            {
                "title": "Create or edit root AGENTS.md",
                "cmd": None,
                "note": "Paste the Pro PM block at the top of AGENTS.md in your repo root.",
            },
            {
                "title": "Optional: copy portable brief",
                "cmd": "cp pro-pm/AGENTS.md ./AGENTS.md",
                "note": "Only if you do not already have AGENTS.md — merge manually if you do.",
            },
            {
                "title": "First Codex task",
                "cmd": None,
                "note": "Ask: Read pro-pm/system-prompt.md and pro-pm/router.md, then write a PRD for …",
            },
        ]
    elif harness == "windsurf":
        base["steps"] = [
            {
                "title": "Wire Windsurf rules",
                "cmd": "cp pro-pm/system-prompt.md .windsurfrules",
                "note": "Or paste into Windsurf global rules.",
            },
            {
                "title": "Copy rules folder",
                "cmd": "mkdir -p .windsurf/rules && cp pro-pm/rules/*.md .windsurf/rules/",
                "note": "From repo root.",
            },
            {
                "title": "Add Pro PM block",
                "cmd": None,
                "note": "Paste the block below into .windsurfrules.",
            },
        ]
    else:
        base["steps"] = [
            {
                "title": "Create CLAUDE.md",
                "cmd": "cp pro-pm/system-prompt.md CLAUDE.md",
                "note": "Merge with existing CLAUDE.md if needed — keep Pro PM block at top.",
            },
            {
                "title": "Add Pro PM instruction block",
                "cmd": None,
                "note": "Paste the block below at the top of CLAUDE.md.",
            },
            {
                "title": "Start Claude Code from repo root",
                "cmd": "claude",
                "note": "Your terminal cwd must be the folder that contains pro-pm/.",
            },
        ]
    return base


def build_chat_system_prompt() -> str:
    parts = [
        _read_text(PRO_PM / "system-prompt.md", 12000),
        "\n---\n# Router (follow for every request)\n",
        _read_text(PRO_PM / "router.md", 8000),
        "\n---\n# Defaults\n",
        _read_text(PRO_PM / "context" / "_defaults.md", 4000),
        "\n---\n# User context\n",
        _read_text(CONTEXT / "me" / "profile.md", 2000),
        _read_text(CONTEXT / "company" / "overview.md", 2000),
        f"\nYou are Pro PM Console, crafted by {AUTHOR}. Same behavior as IDE harness. "
        "Deliver complete artifacts. Label assumptions. One clarifying question max.",
    ]
    return "\n".join(p for p in parts if p)


def get_api_key(cfg: dict) -> str:
    return os.environ.get("ANTHROPIC_API_KEY", "") or cfg.get("anthropic_api_key", "")


def call_anthropic(api_key: str, user_message: str, history: list) -> str:
    system = build_chat_system_prompt()
    messages = []
    for h in history[-10:]:
        if h.get("role") in ("user", "assistant"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": user_message})

    payload = {
        "model": "claude-sonnet-4-20250514",
        "max_tokens": 4096,
        "system": system,
        "messages": messages,
    }
    req = urllib.request.Request(
        "https://api.anthropic.com/v1/messages",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    blocks = data.get("content", [])
    text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
    return text or "(No response text)"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        print(f"[Console] {args[0]}")

    def _json(self, data: dict, status: int = 200):
        safe = json.loads(json.dumps(data))
        if "anthropic_api_key" in safe:
            safe["anthropic_api_key"] = "***" if safe["anthropic_api_key"] else ""
        body = json.dumps(safe).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_body(self) -> dict:
        length = int(self.headers.get("Content-Length", 0))
        if length == 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        cfg = load_config()

        if path == "/api/health":
            key = get_api_key(cfg)
            return self._json({
                "ok": True,
                "author": AUTHOR,
                "pro_pm_found": PRO_PM.is_dir(),
                "pro_pm_path": str(PRO_PM),
                "chat_ready": bool(key) and PRO_PM.is_dir(),
                "ide_connected": cfg.get("ide_connected", False),
                "setup_complete": cfg.get("setup_complete", False),
                "harness": cfg.get("harness", "claude-code"),
            })

        if path == "/api/config":
            out = {**cfg, "api_key_set": bool(get_api_key(cfg))}
            out.pop("anthropic_api_key", None)
            return self._json(out)

        if path == "/api/stats":
            return self._json(harness_stats())

        if path == "/api/setup/install":
            return self._json(install_guide(cfg))

        if path == "/api/setup/instructions":
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            h = (qs.get("harness") or [None])[0] or cfg.get("harness", "claude-code")
            return self._json(harness_instructions(h))

        if path == "/api/context/profile":
            return self._json(parse_profile_md(_read_text(CONTEXT / "me" / "profile.md")))

        if path == "/api/context/company":
            return self._json(parse_company_md(_read_text(CONTEXT / "company" / "overview.md")))

        if path == "/api/playbooks":
            items = []
            if (PRO_PM / "playbooks").is_dir():
                for f in sorted((PRO_PM / "playbooks").glob("*.md")):
                    meta = parse_playbook_file(f)
                    items.append({"id": f.stem, **meta})
            return self._json({"playbooks": items})

        if path.startswith("/api/playbooks/"):
            slug = path.rsplit("/", 1)[-1]
            f = PRO_PM / "playbooks" / f"{slug}.md"
            if not f.is_file():
                return self._json({"error": "not found"}, 404)
            meta = parse_playbook_file(f)
            return self._json({"id": slug, "content": _read_text(f), **meta})

        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        body = self._read_body()
        cfg = load_config()

        if path == "/api/config":
            if "harness" in body:
                cfg["harness"] = body["harness"]
            if "ide_connected" in body:
                cfg["ide_connected"] = bool(body["ide_connected"])
            if "setup_complete" in body:
                cfg["setup_complete"] = bool(body["setup_complete"])
            if body.get("anthropic_api_key"):
                cfg["anthropic_api_key"] = body["anthropic_api_key"].strip()
                cfg["api_key_set"] = True
            if "repo_url" in body:
                cfg["repo_url"] = body["repo_url"].strip()
            if "clone_folder" in body:
                cfg["clone_folder"] = body["clone_folder"].strip()
            save_config(cfg)
            return self._json({"ok": True, "chat_ready": bool(get_api_key(cfg))})

        if path == "/api/context/profile":
            if not PRO_PM.is_dir():
                return self._json({"error": "pro-pm not found"}, 404)
            _write_text(
                CONTEXT / "me" / "profile.md",
                build_profile_md(
                    body.get("name", ""),
                    body.get("role", ""),
                    body.get("domain", ""),
                ),
            )
            return self._json({"ok": True})

        if path == "/api/context/company":
            if not PRO_PM.is_dir():
                return self._json({"error": "pro-pm not found"}, 404)
            _write_text(
                CONTEXT / "company" / "overview.md",
                build_company_md(
                    body.get("name", ""),
                    body.get("stage", ""),
                    body.get("mission", ""),
                ),
            )
            return self._json({"ok": True})

        if path == "/api/chat":
            msg = body.get("message", "").strip()
            history = body.get("history", [])
            key = get_api_key(cfg)
            if not PRO_PM.is_dir():
                return self._json({
                    "reply": "Pro PM harness not found. Clone the repo so `pro-pm/` exists next to this console.",
                    "mode": "error",
                })
            if not key:
                return self._json({
                    "reply": (
                        "Connect **Console AI** in Setup → add your Anthropic API key. "
                        "That powers chat here with the full Pro PM brain. "
                        "Your IDE uses the same `pro-pm/` files once wired."
                    ),
                    "mode": "setup_required",
                })
            try:
                reply = call_anthropic(key, msg, history)
                return self._json({"reply": reply, "mode": "pro-pm"})
            except urllib.error.HTTPError as e:
                err = e.read().decode("utf-8", errors="replace")[:500]
                return self._json({"reply": f"API error: {err}", "mode": "error"}, 502)
            except Exception as e:
                return self._json({"reply": str(e), "mode": "error"}, 500)

        return self._json({"error": "not found"}, 404)


def main():
    os.chdir(ROOT)
    print(f"\n  ◈ Pro PM Console — http://localhost:{PORT}")
    print(f"    Crafted by {AUTHOR}")
    print(f"    Harness: {PRO_PM}\n")
    HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
