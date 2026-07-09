// TechForge — frontend app logic.
// Vanilla JS (ES6+), Fetch API for the backend, Chart.js for progress.

const API_BASE = "https://techforge-backend-z32x.onrender.com/api";

// Currently selected role slug (null = nothing picked yet).
let selectedSlug = null;

// Tracks the active role while walking the 7-day loop.
let activeRole = null;

// Demo Controller state: which rating to backfill skipped days with.
let demoFillRating = "on_track";

// Chart.js instance for the confidence-trend chart (destroyed/recreated per render).
let progressChart = null;

// Thin fetch wrapper around the FastAPI backend.
async function api(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`API ${path} -> ${res.status}`);
  return res.json();
}

// POST helper for the daily-task engine.
async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API ${path} -> ${res.status}`);
  return res.json();
}

// Escape user/data-driven strings before injecting into innerHTML.
function esc(str) {
  return String(str).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
}

// One stack chip. Sorted callers pass the hottest tech first.
function chipHtml(item) {
  const trend = ["hot", "rising"].includes(item.trend) ? item.trend : "steady";
  const flame = trend === "hot" ? '<span class="flame">🔥</span>' : "";
  return `
    <span class="chip ${trend}" title="Market demand ${item.demand}/100">
      <span class="dot"></span>${esc(item.name)}${flame}
    </span>`;
}

// Render a role's full stack as chips, hottest / highest-demand first.
function stackChipsHtml(stack) {
  const rank = { hot: 0, rising: 1, steady: 2 };
  const sorted = [...(stack || [])].sort(
    (a, b) => rank[a.trend] - rank[b.trend] || b.demand - a.demand,
  );
  return sorted.map(chipHtml).join("");
}

// A single selectable role card. The tech stack is intentionally NOT shown
// here — it's revealed inside the simulation once the user commits to a role.
function cardHtml(role) {
  return `
    <article class="card" data-slug="${esc(role.slug)}"
             style="--accent: ${esc(role.accent)}"
             role="button" tabindex="0" aria-pressed="false">
      <div class="card-head">
        <div class="card-icon">${esc(role.icon)}</div>
        <h3 class="card-title">${esc(role.name)}</h3>
      </div>
      <p class="card-tagline">${esc(role.tagline)}</p>
      <p class="card-summary">${esc(role.summary)}</p>
      <span class="card-cta">Step into this role →</span>
    </article>`;
}

// Highlight the chosen card and reveal the "start" bar.
function selectRole(slug, name) {
  selectedSlug = slug;
  document.querySelectorAll(".card").forEach((el) => {
    const on = el.dataset.slug === slug;
    el.classList.toggle("selected", on);
    el.setAttribute("aria-pressed", String(on));
  });

  const bar = document.getElementById("selection-bar");
  const label = document.getElementById("selection-label");
  label.textContent = `You're about to live a week as a ${name}.`;
  bar.hidden = false;
}

// Wire click / keyboard selection on the role list.
function attachSelectionHandlers(roles) {
  const list = document.getElementById("role-list");
  const bySlug = new Map(roles.map((r) => [r.slug, r]));

  const pick = (card) => {
    const role = bySlug.get(card.dataset.slug);
    if (role) selectRole(role.slug, role.name);
  };

  list.addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (card) pick(card);
  });

  list.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".card");
    if (card) {
      e.preventDefault();
      pick(card);
    }
  });

  document.getElementById("start-btn").addEventListener("click", () => {
    if (selectedSlug) {
      const role = bySlug.get(selectedSlug);
      if (role) startWeek(role);
    }
  });
}

// --- Daily task view ---

const RATINGS = [
  { key: "struggled", label: "I struggled" },
  { key: "on_track", label: "On track" },
  { key: "aced", label: "Aced it" },
];

function showView(id) {
  document.querySelectorAll(".view").forEach((v) => {
    v.hidden = v.id !== id;
  });
}

// Kick off the week: stash the selected role (including its full stack, which
// is now surfaced inside the simulation) and render Day 1.
async function startWeek(role) {
  activeRole = {
    slug: role.slug,
    name: role.name,
    accent: role.accent,
    stack: role.stack || [],
  };
  showView("daily-view");
  showDemoController();
  await loadDay(1, null);
}

// Fetch the task for `day`, reporting the previous day's rating (or null).
async function loadDay(day, previousRating) {
  const view = document.getElementById("daily-view");
  view.innerHTML = `<p class="state">Generating your Day ${day} task…</p>`;
  try {
    const data = await apiPost("/daily-task", {
      role_slug: activeRole.slug,
      day,
      previous_rating: previousRating,
    });
    renderDailyTask(data);
  } catch (err) {
    view.innerHTML = `<p class="state">Could not generate the task. Is the backend running?</p>`;
    console.error(err);
  }
}

// 7 progress dots: completed (< current) filled, current highlighted.
function dayTrackHtml(currentDay, completed) {
  let dots = "";
  for (let d = 1; d <= 7; d++) {
    const cls =
      d === currentDay ? "current" : d <= completed ? "done" : "";
    dots += `<span class="day-dot ${cls}" title="Day ${d}"></span>`;
  }
  return `<div class="day-track">${dots}</div>`;
}

function listSection(label, items) {
  if (!items || !items.length) return "";
  const lis = items.map((i) => `<li>${esc(i)}</li>`).join("");
  return `<div class="task-section"><h3>${esc(label)}</h3><ul>${lis}</ul></div>`;
}

// The active role's live trending stack — now shown inside the simulation
// (rather than on the selection cards) once a role is chosen.
function roleStackSectionHtml() {
  const stack = activeRole && activeRole.stack;
  if (!stack || !stack.length) return "";
  return `
    <section class="role-stack-section">
      <div class="role-stack-heading">
        <h3>Live trending stack</h3>
        <span class="live-badge"><span class="live-dot"></span>Ranked by market demand</span>
      </div>
      <div class="chips">${stackChipsHtml(stack)}</div>
    </section>`;
}

const TIER_LABELS = { basic: "Basic", intermediate: "Intermediate", advanced: "Advanced" };
const TIER_ICONS = { basic: "🌱", intermediate: "🛠️", advanced: "🚀" };
const TIER_ORDER = ["basic", "intermediate", "advanced"];

// One ladder rung. Once the week is finished, tiers carry a Claude-generated
// title/description (and a personalized rationale); before that they're locked
// placeholders prompting the user to finish the week.
function ladderTierHtml(tierKey, data) {
  const unlocked = !!data;
  const state = unlocked ? "unlocked" : "locked";
  const icon = unlocked ? TIER_ICONS[tierKey] : "🔒";
  const body = unlocked
    ? `<h4 class="tier-title">${esc(data.title)}</h4>
       <p class="tier-desc">${esc(data.description)}</p>
       ${data.rationale ? `<p class="tier-why">🎯 ${esc(data.rationale)}</p>` : ""}`
    : `<h4 class="tier-title">???</h4>
       <p class="tier-lock-note">Unlocks when you complete all 7 days.</p>`;

  return `
    <div class="ladder-tier ${state}">
      <div class="tier-icon">${icon}</div>
      <div class="tier-body">
        <div class="tier-label">
          <span class="badge">${esc(TIER_LABELS[tierKey])}</span>
        </div>
        ${body}
      </div>
    </div>`;
}

// `ladder` is { generated: bool, tiers: [{tier,title,description,rationale}] }.
function ladderSectionHtml(ladder, completedDays) {
  const generated = !!(ladder && ladder.generated);
  const byTier = {};
  if (generated) (ladder.tiers || []).forEach((t) => (byTier[t.tier] = t));

  const tiers = TIER_ORDER.map((k) => ladderTierHtml(k, byTier[k])).join("");
  const sub = generated
    ? "Personalized from how your week actually went"
    : `${esc(completedDays)}/7 days completed · finish the week to unlock`;

  return `
    <section class="ladder-section">
      <div class="ladder-heading">
        <h3>Your Project Ladder</h3>
        <p class="view-sub">${sub}</p>
      </div>
      <div class="ladder-list">${tiers}</div>
    </section>`;
}

// --- Confidence trend chart (Chart.js) ---

// Ordinal mapping for the y-axis: rating -> score -> axis label. A single
// series, so no legend — the chart title names it (dataviz skill).
const RATING_SCORE = { struggled: 1, on_track: 2, aced: 3 };
const RATING_TICK_LABEL = { 1: "Struggled", 2: "On track", 3: "Aced" };
const RATING_DISPLAY = { struggled: "Struggled", on_track: "On track", aced: "Aced it" };

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function chartSectionHtml() {
  return `
    <section class="chart-section">
      <div class="chart-heading">
        <h3>Confidence Trend</h3>
        <p class="view-sub">How your performance has moved across the week</p>
      </div>
      <div class="chart-canvas-wrap">
        <canvas id="progress-chart"></canvas>
      </div>
    </section>`;
}

// `history` is the 7-entry Day 1-7 timeline from the API (day/difficulty/rating,
// null for days not yet reached).
function renderProgressChart(history) {
  const canvas = document.getElementById("progress-chart");
  if (!canvas || typeof Chart === "undefined" || !history) return;

  if (progressChart) {
    progressChart.destroy();
  }

  const seriesColor = cssVar("--chart-series", "#3987e5");
  const mutedColor = cssVar("--muted", "#9aa0b0");
  const surfaceColor = cssVar("--surface", "#1a1d27");
  const gridColor = cssVar("--line", "#262a36");

  progressChart = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: history.map((h) => `Day ${h.day}`),
      datasets: [
        {
          data: history.map((h) => (h.rating ? RATING_SCORE[h.rating] : null)),
          borderColor: seriesColor,
          backgroundColor: hexToRgba(seriesColor, 0.1),
          fill: true,
          tension: 0.3,
          borderWidth: 2,
          borderCapStyle: "round",
          borderJoinStyle: "round",
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: seriesColor,
          pointBorderColor: surfaceColor,
          pointBorderWidth: 2,
          spanGaps: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => `Day ${history[items[0].dataIndex].day}`,
            label: (item) => {
              const h = history[item.dataIndex];
              if (!h.rating) return "Not yet completed";
              return `${RATING_DISPLAY[h.rating]} · ${h.difficulty || "—"} task`;
            },
          },
        },
      },
      scales: {
        y: {
          min: 0.5,
          max: 3.5,
          // Force exact ticks at 1/2/3 — with min/max padding, Chart.js's
          // auto tick generator lands on 0.5/1.5/2.5/3.5 instead, which
          // don't match RATING_TICK_LABEL and render as blank labels.
          afterBuildTicks: (axis) => {
            axis.ticks = [1, 2, 3].map((value) => ({ value }));
          },
          ticks: {
            color: mutedColor,
            callback: (value) => RATING_TICK_LABEL[value] || "",
          },
          grid: { color: gridColor, drawTicks: false },
        },
        x: {
          ticks: { color: mutedColor },
          grid: { display: false },
        },
      },
    },
  });
}

// --- Demo Controller (presenter fast-forward panel) ---

function showDemoController() {
  document.getElementById("demo-controller").hidden = false;
  document.body.classList.add("has-demo-controller");
}

function hideDemoController() {
  document.getElementById("demo-controller").hidden = true;
  document.body.classList.remove("has-demo-controller");
}

// Reflect current progress onto the day buttons: done (green), current (accent).
function updateDemoController(progress, displayedDay) {
  document.querySelectorAll(".demo-day-btn").forEach((btn) => {
    const d = parseInt(btn.dataset.day, 10);
    btn.classList.toggle("done", d <= progress.completed_days);
    btn.classList.toggle("current", d === displayedDay);
  });
}

// Wipe this role's progress and restart at a fresh, live-generated Day 1.
async function demoReset() {
  if (!activeRole) return;
  const view = document.getElementById("daily-view");
  view.innerHTML = `<p class="state">Resetting…</p>`;
  try {
    await apiPost(`/roles/${activeRole.slug}/reset`, {});
  } catch (err) {
    console.error(err);
  }
  await loadDay(1, null);
}

// Fast-forward straight to `day`, backfilling any skipped days with the
// selected fill rating. The target day is always generated live.
async function demoJumpToDay(day) {
  const view = document.getElementById("daily-view");
  view.innerHTML = `<p class="state">Jumping to Day ${day}…</p>`;
  try {
    const data = await apiPost(`/roles/${activeRole.slug}/jump`, {
      target_day: day,
      fill_rating: demoFillRating,
    });
    renderDailyTask(data);
  } catch (err) {
    view.innerHTML = `<p class="state">Could not jump to that day.</p>`;
    console.error(err);
  }
}

// Build the day buttons once and wire delegated click handlers. Called once
// at bootstrap — button states are updated in place afterward.
function initDemoController() {
  const daysWrap = document.getElementById("demo-days");
  let html = "";
  for (let d = 1; d <= 7; d++) {
    html += `<button class="demo-day-btn" data-day="${d}" type="button">${d}</button>`;
  }
  daysWrap.innerHTML = html;

  daysWrap.addEventListener("click", (e) => {
    const btn = e.target.closest(".demo-day-btn");
    if (!btn || !activeRole) return;
    const day = parseInt(btn.dataset.day, 10);
    if (day === 1) {
      demoReset();
    } else {
      demoJumpToDay(day);
    }
  });

  document.getElementById("demo-fill-ratings").addEventListener("click", (e) => {
    const chip = e.target.closest(".demo-chip");
    if (!chip) return;
    demoFillRating = chip.dataset.fill;
    document
      .querySelectorAll("#demo-fill-ratings .demo-chip")
      .forEach((c) => c.classList.toggle("active", c === chip));
  });

  document.getElementById("demo-reset").addEventListener("click", demoReset);
}

function renderDailyTask(data) {
  const { day, task, progress, ladder, history } = data;
  const view = document.getElementById("daily-view");
  const chips = (task.stack_focus || [])
    .map((s) => `<span class="chip"><span class="dot"></span>${esc(s)}</span>`)
    .join("");

  view.innerHTML = `
    <div class="daily-head">
      <div>
        <h2 style="margin:0">${esc(activeRole.name)} — Week Simulation</h2>
        <p class="view-sub">Day ${day} of 7 · ${progress.completed_days} completed</p>
      </div>
      <button class="back-link" id="back-link" type="button">← Back to roles</button>
    </div>

    ${dayTrackHtml(day, progress.completed_days)}

    ${roleStackSectionHtml()}

    <article class="task-card">
      <div class="task-topline">
        <span class="badge ${esc(task.difficulty)}">${esc(task.difficulty)}</span>
        <span class="badge time">~${esc(task.estimated_minutes)} min</span>
      </div>
      <h2>${esc(task.title)}</h2>

      <div class="adaptation">
        <span class="spark">🎯</span>
        <span>${esc(task.adaptation_note)}</span>
      </div>

      <p class="task-brief">${esc(task.brief)}</p>

      ${listSection("Objectives", task.objectives)}
      <div class="task-section">
        <h3>Stack focus</h3>
        <div class="chips">${chips}</div>
      </div>
      ${listSection("Acceptance criteria", task.acceptance_criteria)}

      <div class="rate-bar">
        <p class="rate-prompt">How did this task go? Your answer shapes tomorrow.</p>
        <div class="rate-buttons">
          ${RATINGS.map(
            (r) =>
              `<button class="rate-btn ${r.key}" data-rating="${r.key}" type="button">${r.label}</button>`,
          ).join("")}
        </div>
      </div>

      <p class="gen-tag">Task generated by: ${esc(task.generated_by)}</p>
    </article>

    ${chartSectionHtml()}
    ${ladderSectionHtml(ladder, progress.completed_days)}`;

  renderProgressChart(history);
  updateDemoController(progress, day);

  document.getElementById("back-link").addEventListener("click", () => {
    showView("role-selection");
    hideDemoController();
  });

  view.querySelectorAll(".rate-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rating = btn.dataset.rating;
      if (day >= 7) {
        finishWeek(rating);
      } else {
        loadDay(day + 1, rating);
      }
    });
  });
}

// Rate Day 7 itself (there's no Day 8 to piggyback the rating on), then show
// the completed week + fully-updated ladder.
async function finishWeek(finalRating) {
  const view = document.getElementById("daily-view");
  view.innerHTML = `<p class="state">Wrapping up your week…</p>`;
  try {
    const data = await apiPost("/rate-day", {
      role_slug: activeRole.slug,
      day: 7,
      rating: finalRating,
    });
    renderWeekComplete(data);
  } catch (err) {
    view.innerHTML = `<p class="state">Could not save your final rating.</p>`;
    console.error(err);
  }
}

function renderWeekComplete(data) {
  const { progress, ladder, history } = data;
  const view = document.getElementById("daily-view");
  view.innerHTML = `
    <div class="task-card week-done">
      <h2>Week complete 🎉</h2>
      <p class="view-sub">
        You finished all 7 days as a ${esc(activeRole.name)} —
        ${esc(progress.completed_days)} tasks passed.
      </p>
      <button class="start-btn" id="restart" type="button">Try another role</button>
    </div>
    ${chartSectionHtml()}
    ${ladderSectionHtml(ladder, progress.completed_days)}`;

  renderProgressChart(history);
  updateDemoController(progress, 7);

  document.getElementById("restart").addEventListener("click", () => {
    showView("role-selection");
    hideDemoController();
  });
}

// --- Views ---
async function renderRoleSelection() {
  const container = document.getElementById("role-list");
  try {
    const { roles } = await api("/roles");
    if (!roles.length) {
      container.innerHTML = `<p class="state">No roles configured yet.</p>`;
      return;
    }
    container.innerHTML = roles.map(cardHtml).join("");
    attachSelectionHandlers(roles);
  } catch (err) {
    container.innerHTML = `<p class="state">Could not reach the API. Is the backend running on port 8000?</p>`;
    console.error(err);
  }
}

// --- Bootstrap ---
document.addEventListener("DOMContentLoaded", () => {
  renderRoleSelection();
  initDemoController();
});
