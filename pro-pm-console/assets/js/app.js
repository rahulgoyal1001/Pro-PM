/**
 * Pro PM Console — Rahul Goyal
 */

const API = "";
const SERVER_CMD = "cd pro-pm-console && python3 server.py";
const TOTAL_STEPS = 6;
const STEP_LABELS = [
  "Step 1 of 6 · Clone the repository",
  "Step 2 of 6 · Start the console server",
  "Step 3 of 6 · Open repo in your IDE",
  "Step 4 of 6 · Choose IDE harness",
  "Step 5 of 6 · Wire your IDE",
  "Step 6 of 6 · Verify & launch",
];

const PROMPTS = [
  "Write a PRD for bulk export for enterprise admins",
  "Guide me through quarterly planning",
  "Draft a weekly product update for leadership",
];

const PRO_PM_BLOCK = `## Pro PM
This workspace includes Pro PM at \`pro-pm/\`.
- Follow \`pro-pm/system-prompt.md\` and \`pro-pm/router.md\` for all product management work.
- Use \`pro-pm/context/_defaults.md\` when context files are empty.
- Deliver complete drafts first; at most one clarifying question.`;

let state = {
  harness: "claude-code",
  step: 0,
  chatHistory: [],
  health: null,
  install: null,
  view: "home",
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

async function api(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...opts.headers },
    ...opts,
  });
  return res.json();
}

function toast(msg) {
  const root = $("#toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function formatReply(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => toast("Copied"));
}

/** Actionable error/success banner */
function renderAlert(container, { type = "err", title, body, actions = [] }) {
  if (!container) return;
  const actionHtml = actions
    .map(
      (a) =>
        `<button type="button" class="btn ${a.primary ? "btn-primary" : "btn-secondary"}" data-alert-action="${escapeHtml(a.id)}">${escapeHtml(a.label)}</button>`
    )
    .join("");
  container.innerHTML = `
    <div class="alert ${type}">
      ${title ? `<p class="alert-title">${escapeHtml(title)}</p>` : ""}
      ${body ? `<p class="alert-body">${body}</p>` : ""}
      ${actions.length ? `<div class="alert-actions">${actionHtml}</div>` : ""}
    </div>`;
  actions.forEach((a) => {
    container.querySelector(`[data-alert-action="${a.id}"]`)?.addEventListener("click", a.onClick);
  });
}

function clearAlert(container) {
  if (container) container.innerHTML = "";
}

// Navigation — hash routes: #home | #install | #install-faq | #console
function setActiveRoute(route) {
  $$("[data-route]").forEach((el) => {
    if (el.dataset.view) return;
    el.classList.toggle("active", el.dataset.route === route);
  });
}

function showHomeShell() {
  $("#home-page")?.classList.remove("hidden");
  $("#app-shell")?.classList.add("hidden");
  state.view = "home";
}

function showConsoleShell() {
  $("#home-page")?.classList.add("hidden");
  $("#app-shell")?.classList.remove("hidden");
  state.view = "console";
  localStorage.setItem("propm-visited-console", "1");
  refreshHealth();
  loadContextForms();
  loadStats();
  initChat();
  loadPlaybooks(true);
}

function goHome(scrollTop = true) {
  showHomeShell();
  setActiveRoute("home");
  if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
  if (location.hash !== "#home" && !location.hash.startsWith("#install")) {
    history.replaceState(null, "", "#home");
  }
}

function goInstall(target = "install") {
  showHomeShell();
  setActiveRoute("install");
  const id = target === "faq" ? "install-faq" : "install";
  history.replaceState(null, "", target === "faq" ? "#install-faq" : "#install");
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function goConsole() {
  showConsoleShell();
  setActiveRoute("console");
  history.replaceState(null, "", "#console");
}

function applyRouteFromHash() {
  const raw = (location.hash || "#home").slice(1) || "home";
  if (raw === "console") {
    goConsole();
    return;
  }
  if (raw === "install-faq") {
    goInstall("faq");
    return;
  }
  const stepMatch = raw.match(/^install-step-(\d)$/);
  if (raw === "install" || stepMatch) {
    goInstall("install");
    if (stepMatch) setTimeout(() => scrollToInstallStep(Number(stepMatch[1])), 150);
    return;
  }
  goHome(false);
  if (!location.hash || location.hash === "#") {
    history.replaceState(null, "", "#home");
  }
}

function initNavigation() {
  document.body.addEventListener("click", (e) => {
    const routeEl = e.target.closest("[data-route]");
    if (routeEl) {
      e.preventDefault();
      const r = routeEl.dataset.route;
      if (r === "home") goHome();
      else if (r === "install") goInstall();
      else if (r === "console") goConsole();
      return;
    }
    const roadmapBtn = e.target.closest("[data-roadmap-step]");
    if (roadmapBtn) {
      e.preventDefault();
      const n = Number(roadmapBtn.dataset.roadmapStep);
      goInstall("install");
      setTimeout(() => scrollToInstallStep(n), 100);
    }
  });

  window.addEventListener("hashchange", applyRouteFromHash);
  applyRouteFromHash();
}

function renderCmdList(container, items) {
  if (!container || !items?.length) return;
  container.innerHTML = items
    .map((item, i) => {
      const cmd = item.cmd ? `<pre>${escapeHtml(item.cmd)}</pre>` : "";
      const copyBtn = item.cmd
        ? `<button type="button" class="btn btn-ghost btn-sm" data-copy-cmd="${i}">Copy</button>`
        : "";
      const note = item.note ? `<p class="cmd-item-note">${escapeHtml(item.note)}</p>` : "";
      return `<article class="cmd-item">
        <div class="cmd-item-head"><strong>${escapeHtml(item.title)}</strong>${copyBtn}</div>
        ${cmd}${note}
      </article>`;
    })
    .join("");
  container.querySelectorAll("[data-copy-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.copyCmd);
      if (items[idx]?.cmd) copyText(items[idx].cmd);
    });
  });
}

function renderSingleCmd(container, item) {
  if (container && item) renderCmdList(container, [item]);
}

function scrollToInstallStep(n) {
  state.step = n;
  document.getElementById(`install-step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  $$(".step-tab").forEach((t) => {
    const href = t.getAttribute("href") || "";
    t.classList.toggle("active", href === `#install-step-${n}`);
  });
  $$("[data-roadmap-step]").forEach((r) =>
    r.classList.toggle("current", Number(r.dataset.roadmapStep) === n)
  );
  if (n === 1) scanHarness();
  if (n === 4) loadWireSteps();
}

function showStep(n) {
  scrollToInstallStep(n);
}

function installFallback() {
  return window.PRO_PM_FALLBACK?.install || {};
}

function renderFaqList(items) {
  const faq = $("#faq-list");
  if (!faq || !items?.length) return;
  faq.innerHTML = items
    .map(
      (item) => `
      <details class="faq-item">
        <summary>${escapeHtml(item.q)}</summary>
        <p>${escapeHtml(item.a)}</p>
      </details>`
    )
    .join("");
}

function renderInstallExtras(data) {
  const before = $("#install-before");
  if (before && data.before_start) {
    before.innerHTML = `
      <h3>Before you start</h3>
      <ul class="checklist">${data.before_start.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>`;
  }
  const roadmap = $("#install-roadmap");
  if (roadmap && data.step_overview) {
    roadmap.innerHTML = `
      <h3>All 6 steps at a glance</h3>
      <p class="fine">Click any step to jump there. Complete them in order if this is your first time.</p>
      <ol class="roadmap-list">
        ${data.step_overview
          .map(
            (s) => `
          <li class="roadmap-item" data-roadmap-step="${s.n - 1}">
            <button type="button" class="roadmap-btn">
              <span class="roadmap-num">${String(s.n).padStart(2, "0")}</span>
              <span class="roadmap-body">
                <strong>${escapeHtml(s.title)}</strong>
                <span>${escapeHtml(s.goal)}</span>
                <em>Done when: ${escapeHtml(s.done_when)}</em>
              </span>
            </button>
          </li>`
          )
          .join("")}
      </ol>`;
  }
  if (data.path_zip) renderSingleCmd($("#install-zip-path"), data.path_zip);
  const term = $("#install-terminal-help");
  if (term && data.terminal_help) {
    term.innerHTML = `<p><strong>Mac:</strong> ${escapeHtml(data.terminal_help.mac)}</p>
      <p><strong>Windows:</strong> ${escapeHtml(data.terminal_help.windows)}</p>`;
  }
  if (data.faq?.length) renderFaqList(data.faq);
  const gloss = $("#glossary-list");
  if (gloss && data.glossary) {
    gloss.innerHTML = `
      <h4>Terms</h4>
      <dl>${data.glossary.map((g) => `<dt>${escapeHtml(g.term)}</dt><dd>${escapeHtml(g.def)}</dd>`).join("")}</dl>`;
  }
}

async function loadInstallGuide() {
  const errBox = $("#install-clone-error");
  const fallback = installFallback();
  renderInstallExtras(fallback);
  try {
    const data = { ...fallback, ...(await api("/api/setup/install")) };
    state.install = data;
    clearAlert(errBox);
    if (data.intro) {
      const intro = $("#install-intro");
      if (intro) intro.textContent = data.intro;
    }
    if (data.repo_url && $("#repo-url")) $("#repo-url").value = data.repo_url;
    if (data.clone_folder && $("#clone-folder")) $("#clone-folder").value = data.clone_folder;
    renderCmdList($("#install-clone-steps"), data.clone);
    if (data.copy_into_project) renderCmdList($("#install-copy-only"), [data.copy_into_project]);
    renderSingleCmd($("#install-server-step"), data.server);
    renderSingleCmd($("#install-ide-open"), data.open_ide);
    renderInstallExtras(data);
  } catch {
    renderInstallExtras(fallback);
    renderAlert(errBox, {
      type: "err",
      title: "Live clone commands need the server",
      body: "Troubleshooting below still works. Start the console server to load personalized clone commands.",
      actions: [
        {
          id: "copy-server",
          label: "Copy start command",
          primary: true,
          onClick: () => copyText(SERVER_CMD),
        },
        { id: "step2", label: "Go to step 2", onClick: () => { goInstall("install"); scrollToInstallStep(1); } },
        { id: "retry", label: "Retry", onClick: () => loadInstallGuide() },
      ],
    });
  }
}

$("#save-repo-settings")?.addEventListener("click", async () => {
  try {
    await api("/api/config", {
      method: "POST",
      body: JSON.stringify({
        repo_url: $("#repo-url")?.value.trim(),
        clone_folder: $("#clone-folder")?.value.trim(),
      }),
    });
    await loadInstallGuide();
    toast("Clone commands updated");
  } catch {
    renderAlert($("#install-clone-error"), {
      type: "err",
      title: "Could not save settings",
      body: "Start the server first, then try again.",
      actions: [
        { id: "srv", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "step2", label: "Go to step 2", onClick: () => { goInstall("install"); showStep(1); } },
      ],
    });
  }
});

async function scanHarness() {
  const card = $("#harness-status");
  if (!card) return;
  renderAlert(card, { type: "scanning", title: "Checking harness…", body: "Looking for pro-pm/ on this machine." });
  try {
    const h = await api("/api/health");
    state.health = h;
    if (h.pro_pm_found) {
      renderAlert(card, {
        type: "ok",
        title: "Harness detected",
        body: escapeHtml(h.pro_pm_path),
        actions: [
          { id: "next", label: "Continue setup", primary: true, onClick: () => showStep(2) },
          { id: "console", label: "Open console", onClick: () => goConsole() },
        ],
      });
    } else {
      renderAlert(card, {
        type: "err",
        title: "pro-pm/ not found",
        body: "Clone the repo (step 1) and run commands from the repository root, then check again.",
        actions: [
          { id: "step1", label: "Go to clone step", primary: true, onClick: () => { goInstall("install"); showStep(0); } },
          {
            id: "clone",
            label: "Copy clone command",
            onClick: () => {
              const cmd = state.install?.clone?.[0]?.cmd;
              copyText(cmd || "git clone https://github.com/rahulgoyal1001/Pro-PM.git");
            },
          },
          { id: "retry", label: "Check again", onClick: () => scanHarness() },
        ],
      });
    }
  } catch {
    renderAlert(card, {
      type: "err",
      title: "Server not running",
      body: "This page needs the Pro PM Console server to read your harness and save context.",
      actions: [
        { id: "copy", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "retry", label: "I started it — retry", onClick: () => scanHarness() },
      ],
    });
  }
}

function initHarnessPicker() {
  $$(".harness-opt").forEach((card) => {
    card.addEventListener("click", async () => {
      $$(".harness-opt").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      state.harness = card.dataset.harness;
      try {
        await api("/api/config", {
          method: "POST",
          body: JSON.stringify({ harness: state.harness }),
        });
      } catch (_) {}
      loadWireSteps();
      loadIdeInstructions();
    });
  });
}

async function loadWireSteps() {
  const data = await api(
    `/api/setup/instructions?harness=${encodeURIComponent(state.harness)}`
  ).catch(() => null);
  if (!data) return;
  renderCmdList($("#wire-steps"), data.steps);
  const preview = $("#block-preview");
  if (preview) preview.textContent = data.block || PRO_PM_BLOCK;
  const note = $("#verify-note");
  if (note) note.textContent = data.verify_note || "";
  const list = $("#verify-prompts");
  if (list && data.verify) {
    list.innerHTML = data.verify
      .map((p) => `<li data-prompt="${escapeHtml(p)}">${escapeHtml(p)}</li>`)
      .join("");
    list.querySelectorAll("li").forEach((li) => {
      li.addEventListener("click", () => copyText(li.dataset.prompt));
    });
  }
}

async function loadIdeInstructions() {
  const cfg = await api("/api/config").catch(() => ({}));
  if (cfg.harness) state.harness = cfg.harness;
  $$(".harness-opt").forEach((c) => {
    c.classList.toggle("selected", c.dataset.harness === state.harness);
  });
  const data = await api(
    `/api/setup/instructions?harness=${encodeURIComponent(state.harness)}`
  ).catch(() => null);
  if (!data) return;
  renderCmdList($("#config-instructions"), data.steps);
  const preview = $("#block-preview");
  if (preview) preview.textContent = data.block || PRO_PM_BLOCK;
  const name =
    { cursor: "Cursor", codex: "Codex", windsurf: "Windsurf" }[state.harness] || "Claude Code";
  $$(".harness-name").forEach((el) => (el.textContent = name));
  const label = $("#config-harness-label");
  if (label) label.textContent = name;
}

function initInstallScrollSpy() {
  const steps = $$(".install-step-card");
  if (!steps.length || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const n = Number(visible.target.dataset.step);
      if (Number.isNaN(n)) return;
      state.step = n;
      $$(".step-tab").forEach((t) => {
        const href = t.getAttribute("href") || "";
        t.classList.toggle("active", href === `#install-step-${n}`);
      });
      $$("[data-roadmap-step]").forEach((r) =>
        r.classList.toggle("current", Number(r.dataset.roadmapStep) === n)
      );
      if (n === 1) scanHarness();
      if (n === 4) loadWireSteps();
    },
    { rootMargin: "-20% 0px -55% 0px", threshold: [0.15, 0.4, 0.7] }
  );
  steps.forEach((el) => observer.observe(el));
}

let playbooksCache = [];
let modalPlaybook = null;

function playbookPrompt(pb) {
  if (pb.chat_prompt) return pb.chat_prompt;
  return (
    `Run the "${pb.title}" playbook using pro-pm/playbooks/${pb.id}.md.\n\n` +
    "Walk me through every phase in order. For each phase:\n" +
    "- State the objective and key activities\n" +
    "- Flag any human checkpoint and what you need from me\n" +
    "- Produce the deliverables listed in that phase\n\n" +
    "Start with Phase 1. Use the playbook file as the source of truth."
  );
}

async function fetchPlaybookMeta() {
  try {
    const res = await fetch("assets/data/playbooks-meta.json");
    if (!res.ok) throw new Error("missing");
    const data = await res.json();
    return data.playbooks || [];
  } catch {
    return [];
  }
}

function mergePlaybooks(apiList, fallbackList) {
  const byId = new Map((fallbackList || []).map((p) => [p.id, { ...p }]));
  (apiList || []).forEach((p) => {
    const prev = byId.get(p.id) || {};
    byId.set(p.id, { ...prev, ...p, id: p.id });
  });
  return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title));
}

function openPlaybookModal(pb) {
  modalPlaybook = pb;
  const modal = $("#playbook-modal");
  if (!modal) return;
  $("#playbook-modal-title").textContent = pb.title;
  $("#playbook-modal-summary").textContent = pb.summary || "";
  const phases = $("#playbook-modal-phases");
  if (phases) {
    const titles = pb.phase_titles || [];
    phases.innerHTML = titles.length
      ? `<h4>Phases (${pb.phases || titles.length})</h4><ol>${titles.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ol>`
      : "";
  }
  const outs = $("#playbook-modal-deliverables");
  if (outs) {
    const items = pb.deliverables || [];
    outs.innerHTML = items.length
      ? `<h4>Key deliverables</h4><ul>${items.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ul>`
      : "";
  }
  modal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closePlaybookModal() {
  $("#playbook-modal")?.classList.add("hidden");
  document.body.classList.remove("modal-open");
  modalPlaybook = null;
}

function initPlaybookModal() {
  $$("[data-close-modal]").forEach((el) => el.addEventListener("click", closePlaybookModal));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalPlaybook) closePlaybookModal();
  });
  $("#playbook-modal-start")?.addEventListener("click", () => {
    if (!modalPlaybook) return;
    const prompt = playbookPrompt(modalPlaybook);
    closePlaybookModal();
    goToChat(prompt);
  });
  $("#playbook-modal-copy")?.addEventListener("click", () => {
    if (modalPlaybook) copyText(playbookPrompt(modalPlaybook));
  });
}

$("#copy-block-wizard")?.addEventListener("click", () =>
  copyText($("#block-preview")?.textContent || PRO_PM_BLOCK)
);
$("#config-copy-block")?.addEventListener("click", () => copyText(PRO_PM_BLOCK));

async function saveApiKey(inputEl, errContainer) {
  const key = inputEl?.value.trim();
  if (!key) {
    renderAlert(errContainer, {
      type: "err",
      title: "API key required",
      body: "Paste your Anthropic key, or set ANTHROPIC_API_KEY before starting the server.",
      actions: [
        { id: "docs", label: "Get a key →", primary: true, onClick: () => window.open("https://console.anthropic.com/settings/keys", "_blank") },
      ],
    });
    return;
  }
  clearAlert(errContainer);
  try {
    await api("/api/config", {
      method: "POST",
      body: JSON.stringify({ anthropic_api_key: key }),
    });
    const h = await api("/api/health");
    state.health = h;
    updateStatus(h);
    if (h.chat_ready) {
      renderAlert(errContainer, {
        type: "ok",
        title: "Console AI connected",
        body: "You can chat in the command center with the full Pro PM brain.",
        actions: [{ id: "go", label: "Open console", primary: true, onClick: () => goConsole() }],
      });
      toast("Console AI live");
    } else {
      renderAlert(errContainer, {
        type: "warn",
        title: "Key saved",
        body: "Harness path not found — finish install steps first.",
        actions: [{ id: "install", label: "Back to install", primary: true, onClick: () => goInstall("install") }],
      });
    }
  } catch {
    renderAlert(errContainer, {
      type: "err",
      title: "Could not save key",
      body: "The local server is not responding.",
      actions: [
        { id: "srv", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "retry", label: "Retry", onClick: () => saveApiKey(inputEl, errContainer) },
      ],
    });
  }
}

$("#save-api-key")?.addEventListener("click", () =>
  saveApiKey($("#api-key-input"), $("#api-key-error"))
);
$("#config-save-api")?.addEventListener("click", () =>
  saveApiKey($("#config-api-key"), $("#config-api-error"))
);

$("#save-context-wizard")?.addEventListener("click", () =>
  saveAllContext($("#context-wizard-error"))
);

async function saveAllContext(errContainer) {
  try {
    await api("/api/context/profile", {
      method: "POST",
      body: JSON.stringify({
        name: $("#w-name")?.value || $("#c-name")?.value,
        role: $("#w-role")?.value || $("#c-role")?.value,
        domain: $("#w-domain")?.value || $("#c-domain")?.value,
      }),
    });
    await api("/api/context/company", {
      method: "POST",
      body: JSON.stringify({
        name: $("#w-co-name")?.value || $("#c-co-name")?.value,
        stage: $("#w-co-stage")?.value || $("#c-co-stage")?.value,
        mission: $("#w-co-mission")?.value || $("#c-co-mission")?.value,
      }),
    });
    renderAlert(errContainer, {
      type: "ok",
      title: "Context saved",
      body: "Written to pro-pm/context/ — shared with your IDE.",
      actions: [{ id: "console", label: "Open console", primary: true, onClick: () => goConsole() }],
    });
    toast("Context saved");
  } catch {
    renderAlert(errContainer, {
      type: "err",
      title: "Save failed",
      body: "Server offline or pro-pm/ not found.",
      actions: [
        { id: "srv", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "install", label: "Installation guide", onClick: () => goInstall("install") },
      ],
    });
  }
}

$("#finish-setup")?.addEventListener("click", async () => {
  await api("/api/config", {
    method: "POST",
    body: JSON.stringify({ setup_complete: true, harness: state.harness }),
  }).catch(() => {});
  goConsole();
});

$$(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    $$(".view").forEach((v) => v.classList.remove("active"));
    $(`#view-${btn.dataset.view}`)?.classList.add("active");
    if (btn.dataset.view === "playbooks") loadPlaybooks(true);
    if (btn.dataset.view === "configure") loadIdeInstructions();
  });
});

function updateStatus(h) {
  const ide = $("#pill-ide");
  const chat = $("#pill-chat");
  if (ide) {
    ide.className = h.ide_connected ? "status-line live" : "status-line";
    ide.textContent = h.ide_connected
      ? `IDE connected · ${h.harness || "ok"}`
      : "IDE not connected";
  }
  if (chat) {
    chat.className = h.chat_ready ? "status-line live" : "status-line";
    chat.textContent = h.chat_ready ? "Console AI live" : "Console AI off";
  }
}

async function refreshHealth() {
  try {
    state.health = await api("/api/health");
    updateStatus(state.health);
  } catch (_) {}
}

async function loadStats() {
  try {
    const s = await api("/api/stats");
    $$("[data-stat]").forEach((el) => {
      if (s[el.dataset.stat] != null) el.textContent = s[el.dataset.stat];
    });
    const sidebar = $("#sidebar-stats");
    if (sidebar && !sidebar.dataset.loaded) {
      sidebar.innerHTML = `
        <div class="mini-stat"><strong>${s.skills}</strong>Skills</div>
        <div class="mini-stat"><strong>${s.agents}</strong>Agents</div>
        <div class="mini-stat"><strong>${s.playbooks}</strong>Play</div>
        <div class="mini-stat"><strong>${s.frameworks}</strong>Frame</div>`;
      sidebar.dataset.loaded = "1";
    }
  } catch (_) {}
}

function addMessage(role, text, extraClass = "") {
  const thread = $("#chat-messages");
  if (!thread) return null;
  const el = document.createElement("div");
  el.className = `msg ${role} ${extraClass}`.trim();
  el.innerHTML = role === "assistant" ? formatReply(text) : escapeHtml(text);
  thread.appendChild(el);
  thread.scrollTop = thread.scrollHeight;
  return el;
}

function showChatError() {
  renderAlert($("#chat-global-error"), {
    type: "err",
    title: "Cannot reach Pro PM server",
    body: "Console chat needs server.py running locally.",
    actions: [
      { id: "copy", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
      { id: "install", label: "Installation guide", onClick: () => goInstall("install") },
      { id: "retry", label: "Retry last message", onClick: () => $("#chat-form")?.requestSubmit() },
    ],
  });
}

function initChat() {
  const thread = $("#chat-messages");
  if (!thread || thread.dataset.init) return;
  thread.dataset.init = "1";
  thread.innerHTML = "";
  clearAlert($("#chat-global-error"));
  addMessage("system", "Pro PM · Rahul Goyal");
  if (state.health?.chat_ready) {
    addMessage("assistant", "Ask for any PM deliverable — same routing as your IDE.");
  } else {
    addMessage("assistant", "Console AI is off.");
    renderAlert($("#chat-global-error"), {
      type: "warn",
      title: "Console AI not connected",
      body: "Add an Anthropic API key in Setup, or wire your IDE and chat there.",
      actions: [
        { id: "install", label: "Installation guide", primary: true, onClick: () => goInstall("install") },
        { id: "setup", label: "Setup tab", onClick: () => {
          $$(".nav-item").forEach((b) => b.classList.remove("active"));
          $(`.nav-item[data-view="configure"]`)?.classList.add("active");
          $$(".view").forEach((v) => v.classList.remove("active"));
          $("#view-configure")?.classList.add("active");
        }},
      ],
    });
  }
  const chips = $("#prompt-chips");
  if (chips) {
    chips.innerHTML = "";
    PROMPTS.forEach((p) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = p;
      chip.addEventListener("click", () => {
        const input = $("#chat-input");
        if (input) {
          input.value = p;
          input.focus();
        }
      });
      chips.appendChild(chip);
    });
  }
  $("#chat-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      $("#chat-form")?.requestSubmit();
    }
  });
}

$("#chat-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#chat-input");
  const msg = input?.value.trim();
  if (!msg) return;
  input.value = "";
  addMessage("user", msg);
  state.chatHistory.push({ role: "user", content: msg });
  const typing = addMessage("assistant", "Working", "typing");
  try {
    const data = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: msg, history: state.chatHistory }),
    });
    typing?.remove();
    if (data.mode === "setup_required") {
      addMessage("assistant", data.reply);
      renderAlert($("#chat-global-error"), {
        type: "warn",
        title: "API key needed for console chat",
        body: "Your IDE can still use Pro PM without this key.",
        actions: [
          { id: "install", label: "Add key in install guide", primary: true, onClick: () => goInstall("install") },
          { id: "configure", label: "Open Setup", onClick: () => {
            $$(".nav-item").forEach((b) => b.classList.remove("active"));
            $(`.nav-item[data-view="configure"]`)?.classList.add("active");
            $$(".view").forEach((v) => v.classList.remove("active"));
            $("#view-configure")?.classList.add("active");
          }},
        ],
      });
      return;
    }
    if (data.mode === "error") {
      addMessage("assistant", data.reply);
      showChatError();
      return;
    }
    clearAlert($("#chat-global-error"));
    addMessage("assistant", data.reply);
    if (data.mode === "pro-pm") {
      state.chatHistory.push({ role: "assistant", content: data.reply });
    }
  } catch {
    typing?.remove();
    addMessage("assistant", "Connection failed.");
    showChatError();
  }
});

$("#clear-chat")?.addEventListener("click", () => {
  const thread = $("#chat-messages");
  if (thread) {
    thread.innerHTML = "";
    thread.dataset.init = "";
    state.chatHistory = [];
    initChat();
    toast("Chat cleared");
  }
});

async function loadContextForms() {
  try {
    const [p, c] = await Promise.all([
      api("/api/context/profile"),
      api("/api/context/company"),
    ]);
    [
      ["c-name", "w-name", p.name],
      ["c-role", "w-role", p.role],
      ["c-domain", "w-domain", p.domain],
      ["c-co-name", "w-co-name", c.name],
      ["c-co-stage", "w-co-stage", c.stage],
      ["c-co-mission", "w-co-mission", c.mission],
    ].forEach(([a, b, val]) => {
      if (val) {
        const el = $(`#${a}`) || $(`#${b}`);
        if (el) el.value = val;
      }
    });
  } catch (_) {}
}

$("#save-profile")?.addEventListener("click", async () => {
  const err = $("#profile-error");
  try {
    await api("/api/context/profile", {
      method: "POST",
      body: JSON.stringify({
        name: $("#c-name").value,
        role: $("#c-role").value,
        domain: $("#c-domain").value,
      }),
    });
    clearAlert(err);
    toast("Profile saved");
  } catch {
    renderAlert(err, {
      type: "err",
      title: "Profile not saved",
      body: "Server offline or harness missing.",
      actions: [
        { id: "srv", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "install", label: "Installation guide", onClick: () => goInstall("install") },
      ],
    });
  }
});

$("#save-company")?.addEventListener("click", async () => {
  const err = $("#company-error");
  try {
    await api("/api/context/company", {
      method: "POST",
      body: JSON.stringify({
        name: $("#c-co-name").value,
        stage: $("#c-co-stage").value,
        mission: $("#c-co-mission").value,
      }),
    });
    clearAlert(err);
    toast("Company saved");
  } catch {
    renderAlert(err, {
      type: "err",
      title: "Company not saved",
      body: "Server offline or harness missing.",
      actions: [
        { id: "srv", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
        { id: "install", label: "Installation guide", onClick: () => goInstall("install") },
      ],
    });
  }
});

$("#config-ide-connected")?.addEventListener("change", async (e) => {
  await api("/api/config", {
    method: "POST",
    body: JSON.stringify({ ide_connected: e.target.checked, harness: state.harness }),
  }).catch(() => {});
  refreshHealth();
});

async function loadPlaybooks(force = false) {
  const grid = $("#playbook-grid");
  const err = $("#playbook-error");
  if (!grid || (grid.dataset.loaded && !force)) return;
  const fallback = await fetchPlaybookMeta();
  let apiList = [];
  try {
    const res = await api("/api/playbooks");
    apiList = res.playbooks || [];
    clearAlert(err);
  } catch {
    if (!fallback.length) {
      renderAlert(err, {
        type: "err",
        title: "Playbooks unavailable",
        body: "Start the local server, or hard-refresh — playbook summaries are bundled in assets/data/playbooks-meta.json.",
        actions: [
          { id: "copy", label: "Copy start command", primary: true, onClick: () => copyText(SERVER_CMD) },
          { id: "install", label: "Install guide", onClick: () => goInstall("install") },
          {
            id: "retry",
            label: "Retry",
            onClick: () => {
              grid.dataset.loaded = "";
              loadPlaybooks(true);
            },
          },
        ],
      });
      return;
    }
    clearAlert(err);
  }
  playbooksCache = mergePlaybooks(apiList, fallback);
  grid.innerHTML = "";
  playbooksCache.forEach((pb) => {
    const card = document.createElement("article");
    card.className = "playbook-card";
    const summary = pb.summary || "Phased PM workflow with checkpoints and deliverables.";
    const phaseCount = pb.phases || (pb.phase_titles?.length ?? 0);
    const phaseLabel = phaseCount ? `${phaseCount} phases` : "Multi-phase";
    const chips =
      (pb.phase_titles || []).slice(0, 4).map((t) => `<span class="phase-chip">${escapeHtml(t)}</span>`).join("") +
      (pb.phase_titles?.length > 4 ? `<span class="phase-chip muted">+${pb.phase_titles.length - 4} more</span>` : "");
    const deliverables = (pb.deliverables || [])
      .slice(0, 2)
      .map((d) => `<li>${escapeHtml(d)}</li>`)
      .join("");
    card.innerHTML = `
      <h3 class="playbook-title">${escapeHtml(pb.title)}</h3>
      <p class="playbook-meta">${escapeHtml(phaseLabel)}</p>
      <p class="playbook-summary">${escapeHtml(summary)}</p>
      ${chips ? `<div class="playbook-chips">${chips}</div>` : ""}
      ${deliverables ? `<ul class="playbook-outcomes">${deliverables}</ul>` : ""}
      <div class="playbook-actions">
        <button type="button" class="btn btn-primary btn-sm" data-run-playbook>Start in chat</button>
        <button type="button" class="btn btn-secondary btn-sm" data-view-playbook>View phases</button>
      </div>`;
    card.querySelector("[data-run-playbook]")?.addEventListener("click", () => goToChat(playbookPrompt(pb)));
    card.querySelector("[data-view-playbook]")?.addEventListener("click", () => openPlaybookModal(pb));
    grid.appendChild(card);
  });
  grid.dataset.loaded = "1";
}

function goToChat(prompt) {
  if (state.view !== "console") goConsole();
  $$(".nav-item").forEach((b) => b.classList.remove("active"));
  $(`.nav-item[data-view="command"]`)?.classList.add("active");
  $$(".view").forEach((v) => v.classList.remove("active"));
  $("#view-command")?.classList.add("active");
  const input = $("#chat-input");
  if (input) {
    input.value = prompt;
    input.focus();
  }
}

async function boot() {
  initNavigation();
  initHarnessPicker();
  initInstallScrollSpy();
  initPlaybookModal();
  renderInstallExtras(installFallback());
  const preview = $("#block-preview");
  if (preview) preview.textContent = PRO_PM_BLOCK;
  await loadInstallGuide();
  loadWireSteps();
  loadStats();

  try {
    const cfg = await api("/api/config");
    state.harness = cfg.harness || state.harness;
    if (cfg.repo_url && $("#repo-url")) $("#repo-url").value = cfg.repo_url;
    if (cfg.clone_folder && $("#clone-folder")) $("#clone-folder").value = cfg.clone_folder;
    if (cfg.ide_connected && $("#ide-connected-check")) $("#ide-connected-check").checked = true;
  } catch (_) {}
}

boot();
