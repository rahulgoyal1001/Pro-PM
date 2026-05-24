/** Embedded fallbacks when the local server is stale or offline */
window.PRO_PM_FALLBACK = {
  install: {
    intro:
      "Follow the six steps below in order. Each step tells you what you are doing, why it matters, and what to do if you get stuck.",
    before_start: [
      "A Mac or Windows computer with ~500 MB free disk space.",
      "An AI editor: Cursor (easiest), Claude Code, Codex, or Windsurf — install one first.",
      "Optional: GitHub account to clone; you can also download a ZIP (step 1).",
      "Optional: Anthropic API key only if you want chat in this browser (step 6). IDE chat uses your editor's AI.",
    ],
    glossary: [
      { term: "Repository / repo", def: "The project folder. Yours must contain pro-pm/ and pro-pm-console/." },
      { term: "Repo root", def: "The top folder you open in your IDE — not the pro-pm folder inside it." },
      { term: "Terminal", def: "Mac: Terminal.app or iTerm. Windows: PowerShell or Windows Terminal. Paste commands here." },
      { term: "Harness", def: "Your AI tool (Cursor, Claude Code, etc.) after Pro PM instructions are wired in." },
    ],
    step_overview: [
      { n: 1, title: "Get Pro PM on your computer", goal: "Download the project so pro-pm/ exists on disk.", done_when: "You see folders pro-pm and pro-pm-console on your machine." },
      { n: 2, title: "Start this web console", goal: "Run the small local server that powers this page.", done_when: "This site stays open at http://localhost:3847 without errors." },
      { n: 3, title: "Open the project in your IDE", goal: "Point your AI editor at the repo root folder.", done_when: "Your editor file tree shows pro-pm/ as a subfolder." },
      { n: 4, title: "Pick your IDE type", goal: "Tell the guide which tool you use so commands match.", done_when: "One harness card is selected (Claude Code, Cursor, etc.)." },
      { n: 5, title: "Wire Pro PM into the IDE", goal: "Copy-paste commands so your IDE loads Pro PM rules.", done_when: "Commands ran and Pro PM block is pasted in the right file." },
      { n: 6, title: "Verify and go live", goal: "Test one prompt in IDE; optionally enable browser chat.", done_when: "IDE returns a full draft; you can open Command center." },
    ],
    terminal_help: {
      mac: "Open Terminal (Spotlight: type Terminal). Paste a command, press Enter.",
      windows: "Open PowerShell (Start menu). Paste a command, press Enter.",
    },
    faq: [
      { q: "I don't see pro-pm/ after cloning", a: "You may have opened the wrong folder. The repo root must list both pro-pm and pro-pm-console. Re-download or clone again." },
      { q: "localhost:3847 won't load", a: "The server is not running. In Terminal, cd into the cloned repo, then run: cd pro-pm-console && python3 server.py. Keep that window open." },
      { q: "python3: command not found", a: "Install Python 3 from python.org (check 'Add to PATH' on Windows). Then retry the server command." },
      { q: "I opened pro-pm/ instead of the repo root", a: "Close the IDE and use File → Open Folder on the parent folder that contains pro-pm/ (one level up)." },
      { q: "AI asks me to fill 10 context files first", a: "Pro PM is not wired. Redo step 5: copy system-prompt + paste the Pro PM block. Restart the IDE chat." },
      { q: "cp: No such file or directory", a: "Terminal is not in the repo root. Run cd path/to/your/Pro-PM first, then ls — you must see pro-pm listed." },
      { q: "Can I use Pro PM without this website?", a: "Yes. Steps 1, 3, 4, 5 are enough for IDE-only. This console adds forms + browser chat (step 2 + optional API key)." },
      { q: "Where is my API key stored?", a: "Locally in pro-pm-console/.pro-pm-console.json on your machine — not uploaded to GitHub." },
    ],
    path_zip: {
      title: "No Git? Download ZIP instead",
      cmd: null,
      note: "On GitHub: Code → Download ZIP → extract → rename folder. Skip git clone; continue at step 2 from inside that folder.",
    },
  },
};
