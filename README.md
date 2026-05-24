# Pro PM — Simple setup guide

**Pro PM** helps you do real PM work (PRDs, roadmaps, launch plans, exec updates) inside the AI tool you already use — **Cursor**, **Claude Code**, or **Codex** — instead of starting from a blank chat every time.

**Built by [Rahul Goyal](https://www.linkedin.com/in/rahul-goyal25/)**

**Get Pro PM on GitHub:** [github.com/rahulgoyal1001/Pro-PM](https://github.com/rahulgoyal1001/Pro-PM)

### How setup works (read this first)

| Path | Required? |
|------|-----------|
| **Download Pro PM → open in your AI app → paste one setup block** | **Yes** — this is the full install |
| **Pro PM Console** (local webpage at `localhost:3847`) | **No** — optional helper if Terminal/IDE steps feel hard |

**Day to day:** you only need your AI app (Cursor, Claude Code, Codex, etc.). You do **not** need to open the webpage or run Python unless you want that extra help.

**Time:** about 20–30 minutes the first time.

---

## What you will have when you finish

1. A **`pro-pm`** folder on your computer (skills, playbooks, templates).  
2. Your **AI app** pointed at that folder so it follows Pro PM’s rules.  

**You are done when:** you ask in Cursor or Claude Code — *“Write a PRD for…”* — and get a **full draft**, not “please fill ten forms first.”

You do **not** need the optional webpage to reach that.

---

## Words we use (quick glossary)

| Word | Plain English |
|------|----------------|
| **GitHub** | Where this project is hosted. You can download a ZIP — no account required. |
| **Project folder** | The folder you open in Cursor/Claude Code — the one that **contains** `pro-pm` inside it. |
| **Terminal** | A “type a command” window (Mac: Terminal, Windows: PowerShell). Used for **optional** Git download, not required if you use ZIP. |
| **IDE / AI app** | Where you chat about work: **Cursor**, **Claude Code**, **Codex**, or Windsurf. |
| **Pro PM block** | A short text you paste once into your app’s rules so it knows to use `pro-pm/`. Copy it below. |
| **Pro PM Console** | Optional local webpage — install guide with buttons. **Skip entirely** if you follow this README. |

---

## What you need before you start

- [ ] Mac or Windows laptop (~500 MB free space)  
- [ ] **One AI app** installed: [Cursor](https://cursor.com), Claude Code, Codex, or Windsurf  
- [ ] About 20–30 minutes  

You do **not** need Python or a browser for the main install.  
You do **not** need the `pro-pm-console` folder for daily work (it is only the optional webpage).

---

# Required setup (IDE + files only)

Follow these steps in order. The optional webpage is at the [end](#optional-pro-pm-console-helper-website) if you want it later.

---

## Step 1 — Download Pro PM onto your computer

**Why:** Pro PM is files on disk. Your AI app reads them to know how to do PM work.

**How (easiest — ZIP, no Git):**

1. Open: **[github.com/rahulgoyal1001/Pro-PM](https://github.com/rahulgoyal1001/Pro-PM)**  
2. Click green **Code** → **Download ZIP**.  
3. Unzip the file (double-click the ZIP in Downloads).  
4. Rename the folder to **`Pro-PM`** if needed (ZIP may be named `Pro-PM-main`), and put it in **Documents**.

**Check it worked:** open that folder. You must see a folder named **`pro-pm`**.  
*(You may also see `pro-pm-console` — that is only for the optional webpage; you can ignore it.)*

**Optional — download with Git (Terminal):**

```text
git clone https://github.com/rahulgoyal1001/Pro-PM.git
```

This creates a folder named **`Pro-PM`** on your computer.

---

## Step 2 — Open the project in your AI app

**Why:** The AI must see the whole project, especially the `pro-pm` folder.

**How:**

| App | What to do |
|-----|------------|
| **Cursor** | **File → Open Folder…** → choose **`Pro-PM`** (the folder that contains `pro-pm`). |
| **Claude Code** | In Terminal: `cd` to that folder, then run `claude`. |
| **Codex** | Open the same folder as your workspace in your Codex setup. |

**Common mistake:** opening the `pro-pm` folder by itself. Open the **parent** folder that contains `pro-pm`.

In the sidebar you should see **`pro-pm`** listed.

---

## Step 3 — Wire Pro PM into your AI app (one-time)

**Why:** This tells your AI to use Pro PM’s system prompt, router, and playbooks — like onboarding a senior PM.

**Copy this block** (you will paste it in the next step):

```markdown
## Pro PM
This workspace includes Pro PM at `pro-pm/`.
- Follow `pro-pm/system-prompt.md` and `pro-pm/router.md` for all product management work.
- Use `pro-pm/context/_defaults.md` when context files are empty.
- Deliver complete drafts first; at most one clarifying question.
```

### If you use **Cursor**

1. In your **project folder** (repo root), open Terminal and run once:

   ```text
   cp pro-pm/system-prompt.md .cursorrules
   ```

   *(Or paste the Pro PM block into **Cursor Settings → Rules**.)*

2. Paste the **Pro PM block** above into Cursor rules if it is not already there. Save.

3. More detail: [`pro-pm/platform-adapters/cursor.md`](pro-pm/platform-adapters/cursor.md)

### If you use **Claude Code**

1. In your project folder:

   ```text
   cp pro-pm/system-prompt.md CLAUDE.md
   ```

2. Open `CLAUDE.md` and make sure the **Pro PM block** above is included. Save.

3. More detail: [`pro-pm/platform-adapters/claude-code.md`](pro-pm/platform-adapters/claude-code.md)

### If you use **Codex**

1. Create or edit **`AGENTS.md`** in your **project folder** (repo root).  
2. Paste the **Pro PM block** above into that file. Save.

3. More detail: [`pro-pm/platform-adapters/codex.md`](pro-pm/platform-adapters/codex.md)

### If you use **Windsurf**

1. `cp pro-pm/system-prompt.md .windsurfrules`  
2. Or paste the Pro PM block into Windsurf rules.

3. More detail: [`pro-pm/platform-adapters/windsurf.md`](pro-pm/platform-adapters/windsurf.md)

**All platforms (reference):** [`pro-pm/INSTALL.md`](pro-pm/INSTALL.md)

---

## Step 4 — Test that it works

**Why:** Confirms Pro PM is active before you rely on it for real work.

**How:** In your AI app chat, type:

*Write a one-page PRD outline for a feature that lets users export their data.*

**Good:** A full draft with clear sections and labeled assumptions.  
**Bad:** “Fill out 10 context files first” or generic advice with no structure → redo Step 3, restart the app, try again.

---

## Step 5 — Personalize (optional, whenever you want)

**Why:** Better answers when the AI knows your role and company. **Not required** to start.

| What | Where |
|------|--------|
| Your name and role | Edit `pro-pm/context/me/profile.md` |
| Company | Edit `pro-pm/context/company/overview.md` |
| Guide | [`pro-pm/context/START-HERE.md`](pro-pm/context/START-HERE.md) |

Or use the optional webpage’s **Context** forms — same files, no markdown editing.

---

# Using Pro PM every day

**You only need your AI app.** Open the same project folder and ask in plain English, for example:

- *Write a PRD for bulk export for enterprise admins*  
- *Guide me through quarterly planning*  
- *Draft a weekly product update for leadership*  
- *Run the product launch playbook*

You do **not** need to run Terminal, Python, or the webpage for normal work.

| Task | Where |
|------|--------|
| PRDs, specs, updates, decisions | Cursor / Claude Code / Codex |
| Long workflows (launch, planning) | Ask in chat, or say *“use pro-pm/playbooks/…”* |
| Update your profile/company | Edit files in `pro-pm/context/` (or optional webpage forms) |

---

# Optional: Pro PM Console (helper website)

**Use this only if** the steps above feel too technical, or you want a visual install guide with copy buttons and troubleshooting on one page.

**You can skip it completely** and still have full Pro PM in your IDE.

### What it is

A small website that runs **only on your computer** (`http://localhost:3847`). It mirrors the install steps, shows playbooks with summaries, and has optional browser chat.

### What it is not

- Not required to install Pro PM  
- Not required for daily PM work  
- Not a replacement for Cursor / Claude Code / Codex  

### How to run it (if you want it)

1. Install **Python 3** from [python.org](https://www.python.org/downloads/) (Windows: check “Add to PATH”).  
2. Open Terminal or PowerShell.  
3. Run:

   ```text
   cd path/to/Pro-PM/pro-pm-console
   python3 server.py
   ```

4. Open **`http://localhost:3847`** in Chrome/Safari/Edge. Keep Terminal open while you use the site.  
5. Follow the on-page install guide — same outcome as Steps 1–4 above.

Details: [`pro-pm-console/README.md`](pro-pm-console/README.md)

---

## Questions you might have

### Do I need the webpage?

**No.** Install with Steps 1–4 above. Use Cursor/Claude Code/Codex every day. The webpage is optional.

### Do I need to know how to code?

**No.** You download a folder, open it in an AI app, paste one block of text, and maybe run one `cp` command (copy file). That is the whole required setup.

### Do I need Python?

**Only** if you choose the optional webpage. Not needed for IDE-only use.

### Do I need an API key?

**No** for Cursor / Claude Code / Codex (they use your normal AI subscription).  
**Only** if you use optional **browser chat** on the webpage.

### Which AI app should I pick?

- **Cursor** — popular with PMs, visual, easy “Open Folder.”  
- **Claude Code** — great if you already use Anthropic in the terminal.  
- **Codex** — if your team uses OpenAI’s coding agent.  

All work the same with Pro PM once wired.

### The AI still acts like a generic chatbot

Redo **Step 3**: paste the Pro PM block, save, **quit and reopen** your AI app, run the **Step 4** test again.

### I opened the wrong folder

Open the **parent** folder that contains `pro-pm`, not `pro-pm` alone.

### What is `pro-pm-console`?

The optional helper website folder. **Ignore it** unless you want that webpage.

### Can I copy only `pro-pm` into another project?

Yes:

```text
cp -r path/to/pro-pm /path/to/your-workspace/pro-pm
```

Open **your** workspace in the IDE and do **Step 3** there.

### I updated from GitHub

Re-download or `git pull`, then check Step 3 still has the Pro PM block. No webpage required.

### Who can help?

1. [`pro-pm/INSTALL.md`](pro-pm/INSTALL.md) troubleshooting table  
2. GitHub issues on this repo  
3. [Rahul Goyal on LinkedIn](https://www.linkedin.com/in/rahul-goyal25/)  
4. Optional webpage → **Troubleshooting** section at the bottom of Home  

---

## Quick checklist (required path only)

- [ ] Downloaded project; I see the **`pro-pm`** folder  
- [ ] Opened the **parent** project folder in Cursor / Claude Code / Codex  
- [ ] Pasted the **Pro PM block** (and/or ran the `cp` command for my app)  
- [ ] Test prompt returned a **real PRD draft**  
- [ ] I know I can use **only my AI app** day to day — webpage is optional  

---

## More documentation

| Document | When to read it |
|----------|-----------------|
| [`pro-pm/INSTALL.md`](pro-pm/INSTALL.md) | Step-by-step for every IDE (technical detail) |
| [`pro-pm/README.md`](pro-pm/README.md) | What’s inside Pro PM (skills, playbooks, agents) |
| [`STRUCTURE.md`](STRUCTURE.md) | Folder map |
| [`pro-pm-console/README.md`](pro-pm-console/README.md) | Optional webpage only |

**License:** [`pro-pm/LICENSE`](pro-pm/LICENSE)
