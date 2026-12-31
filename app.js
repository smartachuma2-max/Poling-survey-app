/* ==========================================================================
   PulsePoll — Polling & Survey Application Logic (Vanilla JS)
   ========================================================================== */

const STORAGE_KEY = "pulsepoll_data_v1";
const THEME_KEY = "pulsepoll_theme_v1";

const DEFAULT_ITEMS = [
  {
    id: "poll-work-model",
    type: "poll",
    title: "Which team work cadence feels most productive?",
    description: "Quick pulse check ahead of next quarter's planning cycle.",
    category: "Team",
    createdAt: Date.now() - 86400000 * 3,
    allowMultiple: false,
    options: [
      { id: "o1", text: "Hybrid (2 days in office)", votes: 18 },
      { id: "o2", text: "Remote-first with quarterly offsites", votes: 24 },
      { id: "o3", text: "Flexible — team decides weekly", votes: 15 },
      { id: "o4", text: "In-office 4 days a week", votes: 6 }
    ],
    totalVotes: 63,
    userVote: null
  },
  {
    id: "poll-release-features",
    type: "poll",
    title: "Which features should we ship in v2.0?",
    description: "Select all that would have the biggest impact on your workflow.",
    category: "Product",
    createdAt: Date.now() - 86400000 * 2,
    allowMultiple: true,
    options: [
      { id: "o1", text: "CSV & PDF export", votes: 29 },
      { id: "o2", text: "Custom shareable themes", votes: 17 },
      { id: "o3", text: "Anonymous link verification", votes: 22 },
      { id: "o4", text: "Slack / Teams notifications", votes: 31 }
    ],
    totalVotes: 41,
    userVote: null
  },
  {
    id: "survey-onboarding",
    type: "survey",
    title: "Developer Onboarding Feedback Survey",
    description: "Help us improve docs, local setup speed, and starter templates.",
    category: "Feedback",
    createdAt: Date.now() - 86400000,
    questions: [
      {
        id: "q1",
        type: "single",
        text: "How long did it take to run your first local build?",
        required: true,
        options: [
          { id: "a", text: "Under 15 minutes", votes: 12 },
          { id: "b", text: "15–45 minutes", votes: 19 },
          { id: "c", text: "Over 45 minutes", votes: 7 }
        ]
      },
      {
        id: "q2",
        type: "multiple",
        text: "Which resources were most helpful?",
        required: false,
        options: [
          { id: "a", text: "Quickstart README", votes: 28 },
          { id: "b", text: "API reference docs", votes: 16 },
          { id: "c", text: "Video walkthrough", votes: 9 },
          { id: "d", text: "Team pairing session", votes: 21 }
        ]
      },
      {
        id: "q3",
        type: "rating",
        text: "Overall, how smooth was the onboarding experience?",
        required: true,
        ratings: [4, 5, 4, 3, 5, 4, 5, 2, 4, 4, 5, 3, 4, 5, 4]
      },
      {
        id: "q4",
        type: "text",
        text: "What one thing should we improve next?",
        required: false,
        responses: [
          "Add a troubleshooting section for environment variables.",
          "Include a one-command Docker setup for sample seed data."
        ]
      }
    ],
    totalResponses: 38,
    userSubmitted: false
  }
];

/* State */
let items = loadItems();
let activeView = "explore";
let activeFilter = "all";
let searchQuery = "";
let createMode = "poll";
let activeDetailId = null;
let detailShowResults = false;
let toastTimer = null;

/* Utility */
const uid = (prefix = "id") => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage parse failures
  }
  return structuredClone(DEFAULT_ITEMS);
}

function saveItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2400);
}

function isResponded(item) {
  return item.type === "poll" ? Boolean(item.userVote && item.userVote.length) : Boolean(item.userSubmitted);
}

function responseCount(item) {
  return item.type === "poll" ? item.totalVotes : item.totalResponses;
}

/* Theme */
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  const icon = document.getElementById("themeIcon");
  icon.innerHTML = theme === "dark"
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
}

/* View Switching */
function switchView(view) {
  activeView = view;
  document.getElementById("exploreView").hidden = view !== "explore";
  document.getElementById("createView").hidden = view !== "create";
  document.getElementById("detailView").hidden = view !== "detail";

  const tabExplore = document.getElementById("tabExplore");
  const tabCreate = document.getElementById("tabCreate");
  tabExplore.classList.toggle("is-active", view === "explore");
  tabCreate.classList.toggle("is-active", view === "create");
  tabExplore.setAttribute("aria-selected", String(view === "explore"));
  tabCreate.setAttribute("aria-selected", String(view === "create"));

  if (view === "explore") renderExplore();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* Explore View */
function renderExplore() {
  const statsEl = document.getElementById("statsStrip");
  const totalPolls = items.filter((i) => i.type === "poll").length;
  const totalSurveys = items.filter((i) => i.type === "survey").length;
  const totalParticipation = items.reduce((sum, i) => sum + responseCount(i), 0);

  statsEl.innerHTML = `
    <span><strong>${totalPolls}</strong> polls</span>
    <span><strong>${totalSurveys}</strong> surveys</span>
    <span><strong>${totalParticipation}</strong> total responses</span>
  `;

  const q = searchQuery.trim().toLowerCase();
  const filtered = items
    .filter((item) => {
      if (activeFilter === "poll" && item.type !== "poll") return false;
      if (activeFilter === "survey" && item.type !== "survey") return false;
      if (activeFilter === "voted" && !isResponded(item)) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  const grid = document.getElementById("itemsGrid");
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">No polls or surveys match your current filter. Try clearing the search or creating a new one.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((item) => {
    const responded = isResponded(item);
    const count = responseCount(item);
    const countLabel = item.type === "poll" ? `${count} vote${count === 1 ? "" : "s"}` : `${count} response${count === 1 ? "" : "s"}`;
    const subCount = item.type === "poll"
      ? `${item.options.length} options`
      : `${item.questions.length} question${item.questions.length === 1 ? "" : "s"}`;

    return `
      <article class="card item-card" tabindex="0" role="button" data-open-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.title)}">
        <div class="card-meta">
          <div class="badge-row">
            <span class="badge ${item.type === "poll" ? "badge-type-poll" : "badge-type-survey"}">${item.type === "poll" ? "Poll" : "Survey"}</span>
            <span class="badge">${escapeHtml(item.category)}</span>
            ${responded ? `<span class="badge badge-done">Responded</span>` : ""}
          </div>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p class="item-desc">${escapeHtml(item.description || "Tap to participate and view live results.")}</p>
        <div class="card-footer">
          <span>${countLabel} &middot; ${subCount}</span>
          <span class="card-cta">${responded ? "View results &rarr;" : "Participate &rarr;"}</span>
        </div>
      </article>
    `;
  }).join("");

  grid.querySelectorAll("[data-open-id]").forEach((card) => {
    const open = () => openDetail(card.dataset.openId);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
  });
}

/* Detail View */
function openDetail(id) {
  const item = items.find((x) => x.id === id);
  if (!item) return;
  activeDetailId = id;
  detailShowResults = isResponded(item);
  switchView("detail");
  renderDetail();
}

function renderDetail() {
  const item = items.find((x) => x.id === activeDetailId);
  if (!item) {
    switchView("explore");
    return;
  }

  const toggleBtn = document.getElementById("toggleResultsBtn");
  toggleBtn.textContent = detailShowResults
    ? (item.type === "poll" ? "Back to vote" : "Take survey")
    : "View results";

  const container = document.getElementById("detailContainer");
  if (item.type === "poll") {
    container.innerHTML = detailShowResults ? renderPollResults(item) : renderPollVote(item);
    bindPollDetailEvents(item);
  } else {
    container.innerHTML = detailShowResults ? renderSurveyResults(item) : renderSurveyForm(item);
    bindSurveyDetailEvents(item);
  }

  if (detailShowResults) {
    requestAnimationFrame(() => {
      container.querySelectorAll(".bar-fill[data-target-width]").forEach((bar) => {
        bar.style.width = `${bar.dataset.targetWidth}%`;
      });
    });
  }
}

function renderPollVote(poll) {
  const inputType = poll.allowMultiple ? "checkbox" : "radio";
  const picked = new Set(poll.userVote || []);
  return `
    <div class="card detail-card">
      <div class="detail-header">
        <div class="badge-row">
          <span class="badge badge-type-poll">Quick Poll</span>
          <span class="badge">${escapeHtml(poll.category)}</span>
          ${poll.allowMultiple ? `<span class="badge">Multi-select</span>` : ""}
        </div>
        <h2>${escapeHtml(poll.title)}</h2>
        ${poll.description ? `<p class="subtitle">${escapeHtml(poll.description)}</p>` : ""}
        <p class="detail-meta-note">${poll.totalVotes} vote${poll.totalVotes === 1 ? "" : "s"} recorded so far</p>
      </div>
      <form id="pollVoteForm">
        <fieldset class="vote-list">
          <legend class="sr-only">${escapeHtml(poll.title)}</legend>
          ${poll.options.map((opt) => `
            <label class="vote-option">
              <input type="${inputType}" name="pollChoice" value="${escapeHtml(opt.id)}" ${picked.has(opt.id) ? "checked" : ""} />
              <span>${escapeHtml(opt.text)}</span>
            </label>
          `).join("")}
        </fieldset>
        <p id="voteError" class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${poll.userVote ? "Update Vote" : "Submit Vote"}</button>
        </div>
      </form>
    </div>
  `;
}

function renderPollResults(poll) {
  const totalOptionVotes = poll.options.reduce((sum, o) => sum + o.votes, 0);
  const maxVotes = Math.max(...poll.options.map((o) => o.votes), 0);
  const denom = poll.allowMultiple ? (poll.totalVotes || 1) : (totalOptionVotes || 1);
  const picked = new Set(poll.userVote || []);

  return `
    <div class="card detail-card">
      <div class="detail-header">
        <div class="badge-row">
          <span class="badge badge-type-poll">Poll Results</span>
          <span class="badge">${escapeHtml(poll.category)}</span>
        </div>
        <h2>${escapeHtml(poll.title)}</h2>
        ${poll.description ? `<p class="subtitle">${escapeHtml(poll.description)}</p>` : ""}
        <p class="detail-meta-note">${poll.totalVotes} total voter${poll.totalVotes === 1 ? "" : "s"}${poll.allowMultiple ? " (multiple choices allowed)" : ""}</p>
      </div>
      <div class="results-list">
        ${poll.options.map((opt) => {
          const pct = denom > 0 ? Math.round((opt.votes / denom) * 100) : 0;
          const isLead = maxVotes > 0 && opt.votes === maxVotes;
          const isPicked = picked.has(opt.id);
          return `
            <div class="result-row">
              <div class="result-label-row">
                <span class="result-label">
                  ${escapeHtml(opt.text)}
                  ${isPicked ? `<span class="you-tag">Your vote</span>` : ""}
                </span>
                <span class="result-stats">${pct}% (${opt.votes})</span>
              </div>
              <div class="bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                <div class="bar-fill ${isLead ? "is-leading" : ""} ${isPicked ? "is-picked" : ""}" data-target-width="${pct}"></div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function bindPollDetailEvents(poll) {
  const form = document.getElementById("pollVoteForm");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const selected = [...form.querySelectorAll('input[name="pollChoice"]:checked')].map((el) => el.value);
    const errEl = document.getElementById("voteError");

    if (!selected.length) {
      errEl.textContent = "Please select at least one option before submitting.";
      errEl.hidden = false;
      return;
    }

    // Undo previous vote if updating
    if (poll.userVote && poll.userVote.length) {
      poll.userVote.forEach((optId) => {
        const prev = poll.options.find((o) => o.id === optId);
        if (prev && prev.votes > 0) prev.votes -= 1;
      });
    } else {
      poll.totalVotes += 1;
    }

    selected.forEach((optId) => {
      const opt = poll.options.find((o) => o.id === optId);
      if (opt) opt.votes += 1;
    });

    poll.userVote = selected;
    saveItems();
    detailShowResults = true;
    renderDetail();
    showToast("Vote recorded!");
  });
}

function renderSurveyForm(survey) {
  return `
    <div class="card detail-card">
      <div class="detail-header">
        <div class="badge-row">
          <span class="badge badge-type-survey">Survey</span>
          <span class="badge">${escapeHtml(survey.category)}</span>
        </div>
        <h2>${escapeHtml(survey.title)}</h2>
        ${survey.description ? `<p class="subtitle">${escapeHtml(survey.description)}</p>` : ""}
      </div>

      <div class="progress-wrap">
        <div class="progress-meta">
          <span>Completion progress</span>
          <span id="surveyProgressText">0 / ${survey.questions.length} answered</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="surveyProgressFill" style="width: 0%"></div>
        </div>
      </div>

      <form id="surveyResponseForm" novalidate>
        ${survey.questions.map((q, idx) => renderSurveyQuestionInput(q, idx)).join("")}
        <p id="surveyError" class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">Submit Survey</button>
        </div>
      </form>
    </div>
  `;
}

function renderSurveyQuestionInput(q, idx) {
  const req = q.required ? `<span class="req-star" aria-hidden="true">*</span>` : "";
  let body = "";

  if (q.type === "single" || q.type === "multiple") {
    const inputType = q.type === "single" ? "radio" : "checkbox";
    body = `
      <div class="vote-list">
        ${q.options.map((opt) => `
          <label class="vote-option">
            <input type="${inputType}" name="sq_${escapeHtml(q.id)}" value="${escapeHtml(opt.id)}" />
            <span>${escapeHtml(opt.text)}</span>
          </label>
        `).join("")}
      </div>
    `;
  } else if (q.type === "rating") {
    body = `
      <div class="rating-group" role="group" aria-label="${escapeHtml(q.text)}" data-rating-group="${escapeHtml(q.id)}">
        <input type="hidden" name="sq_${escapeHtml(q.id)}" value="" />
        ${[1, 2, 3, 4, 5].map((n) => `
          <button type="button" class="rating-btn" data-rating-val="${n}" aria-pressed="false">${n}</button>
        `).join("")}
      </div>
    `;
  } else {
    body = `<textarea name="sq_${escapeHtml(q.id)}" rows="3" maxlength="500" placeholder="Write your response..."></textarea>`;
  }

  return `
    <div class="survey-q-block" data-q-id="${escapeHtml(q.id)}">
      <p class="survey-q-title">${idx + 1}. ${escapeHtml(q.text)}${req}</p>
      ${body}
    </div>
  `;
}

function bindSurveyDetailEvents(survey) {
  const form = document.getElementById("surveyResponseForm");
  if (!form) return;
  const errEl = document.getElementById("surveyError");

  const updateProgress = () => {
    errEl.hidden = true;
    let answered = 0;
    survey.questions.forEach((q) => {
      if (q.type === "single" || q.type === "multiple") {
        if (form.querySelectorAll(`input[name="sq_${q.id}"]:checked`).length) answered++;
      } else {
        const el = form.querySelector(`[name="sq_${q.id}"]`);
        if (el && el.value.trim()) answered++;
      }
    });
    const pct = Math.round((answered / survey.questions.length) * 100);
    document.getElementById("surveyProgressText").textContent = `${answered} / ${survey.questions.length} answered`;
    document.getElementById("surveyProgressFill").style.width = `${pct}%`;
  };

  form.querySelectorAll("[data-rating-group]").forEach((group) => {
    const hidden = group.querySelector('input[type="hidden"]');
    const btns = group.querySelectorAll(".rating-btn");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        hidden.value = btn.dataset.ratingVal;
        btns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", String(active));
        });
        updateProgress();
      });
    });
  });

  form.addEventListener("input", updateProgress);
  form.addEventListener("change", updateProgress);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    for (const q of survey.questions) {
      if (!q.required) continue;
      if (q.type === "single" || q.type === "multiple") {
        if (!form.querySelectorAll(`input[name="sq_${q.id}"]:checked`).length) {
          errEl.textContent = `Please answer the required question: "${q.text}"`;
          errEl.hidden = false;
          return;
        }
      } else {
        const val = form.querySelector(`[name="sq_${q.id}"]`)?.value.trim();
        if (!val) {
          errEl.textContent = `Please answer the required question: "${q.text}"`;
          errEl.hidden = false;
          return;
        }
      }
    }

    survey.questions.forEach((q) => {
      if (q.type === "single" || q.type === "multiple") {
        const chosen = [...form.querySelectorAll(`input[name="sq_${q.id}"]:checked`)].map((el) => el.value);
        chosen.forEach((optId) => {
          const opt = q.options.find((o) => o.id === optId);
          if (opt) opt.votes += 1;
        });
      } else if (q.type === "rating") {
        const val = Number(form.querySelector(`[name="sq_${q.id}"]`).value);
        if (val >= 1 && val <= 5) q.ratings.push(val);
      } else {
        const text = form.querySelector(`[name="sq_${q.id}"]`).value.trim();
        if (text) q.responses.unshift(text);
      }
    });

    survey.totalResponses += 1;
    survey.userSubmitted = true;
    saveItems();
    detailShowResults = true;
    renderDetail();
    showToast("Survey response saved!");
  });
}

function renderSurveyResults(survey) {
  return `
    <div class="card detail-card">
      <div class="detail-header">
        <div class="badge-row">
          <span class="badge badge-type-survey">Survey Results</span>
          <span class="badge">${escapeHtml(survey.category)}</span>
        </div>
        <h2>${escapeHtml(survey.title)}</h2>
        ${survey.description ? `<p class="subtitle">${escapeHtml(survey.description)}</p>` : ""}
        <p class="detail-meta-note">${survey.totalResponses} total response${survey.totalResponses === 1 ? "" : "s"}</p>
      </div>

      ${survey.questions.map((q, idx) => {
        let body = "";
        if (q.type === "single" || q.type === "multiple") {
          const totalOptVotes = q.options.reduce((s, o) => s + o.votes, 0);
          const denom = q.type === "multiple" ? (survey.totalResponses || 1) : (totalOptVotes || 1);
          const maxV = Math.max(...q.options.map((o) => o.votes), 0);
          body = `
            <div class="results-list">
              ${q.options.map((o) => {
                const pct = denom > 0 ? Math.min(100, Math.round((o.votes / denom) * 100)) : 0;
                return `
                  <div class="result-row">
                    <div class="result-label-row">
                      <span class="result-label">${escapeHtml(o.text)}</span>
                      <span class="result-stats">${pct}% (${o.votes})</span>
                    </div>
                    <div class="bar-track">
                      <div class="bar-fill ${maxV > 0 && o.votes === maxV ? "is-leading" : ""}" data-target-width="${pct}"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `;
        } else if (q.type === "rating") {
          const count = q.ratings.length;
          const avg = count ? (q.ratings.reduce((a, b) => a + b, 0) / count).toFixed(1) : "—";
          body = `
            <div class="rating-summary">
              <span class="rating-avg">${avg}</span>
              <span class="muted">out of 5 (${count} rating${count === 1 ? "" : "s"})</span>
            </div>
            <div class="results-list">
              ${[5, 4, 3, 2, 1].map((star) => {
                const hits = q.ratings.filter((r) => r === star).length;
                const pct = count ? Math.round((hits / count) * 100) : 0;
                return `
                  <div class="result-row">
                    <div class="result-label-row">
                      <span class="result-label">${star} star${star === 1 ? "" : "s"}</span>
                      <span class="result-stats">${pct}% (${hits})</span>
                    </div>
                    <div class="bar-track">
                      <div class="bar-fill is-leading" data-target-width="${pct}"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `;
        } else {
          body = q.responses.length
            ? `<div class="text-answers">${q.responses.map((r) => `<p class="text-answer-item">${escapeHtml(r)}</p>`).join("")}</div>`
            : `<p class="muted">No text responses yet.</p>`;
        }

        return `
          <div class="survey-q-block">
            <p class="survey-q-title">${idx + 1}. ${escapeHtml(q.text)}</p>
            ${body}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/* Builder */
function setCreateMode(mode) {
  createMode = mode;
  document.getElementById("modePollBtn").classList.toggle("is-active", mode === "poll");
  document.getElementById("modeSurveyBtn").classList.toggle("is-active", mode === "survey");
  document.getElementById("modePollBtn").setAttribute("aria-pressed", String(mode === "poll"));
  document.getElementById("modeSurveyBtn").setAttribute("aria-pressed", String(mode === "survey"));

  document.getElementById("pollFields").hidden = mode !== "poll";
  document.getElementById("surveyFields").hidden = mode !== "survey";
  document.getElementById("itemTitleLabel").textContent = mode === "poll" ? "Poll Question *" : "Survey Title *";
  document.getElementById("itemTitle").placeholder = mode === "poll"
    ? "e.g., Which meeting slot works best for everyone?"
    : "e.g., Event Feedback Survey";
  document.getElementById("publishBtn").textContent = mode === "poll" ? "Publish Poll" : "Publish Survey";
  document.getElementById("formError").hidden = true;
}

function addPollOptionInput(value = "") {
  const list = document.getElementById("pollOptionsList");
  const row = document.createElement("div");
  row.className = "option-row";
  row.innerHTML = `
    <input type="text" class="poll-option-input" placeholder="Option ${list.children.length + 1}" value="${escapeHtml(value)}" maxlength="100" />
    <button type="button" class="icon-btn" aria-label="Remove option">&times;</button>
  `;
  row.querySelector("button").addEventListener("click", () => {
    if (list.children.length > 2) row.remove();
    else showToast("A poll needs at least 2 options.");
  });
  list.appendChild(row);
}

function addSurveyQuestionEditor() {
  const list = document.getElementById("surveyQuestionsList");
  const card = document.createElement("div");
  card.className = "q-editor";
  card.innerHTML = `
    <div class="q-editor-head">
      <span class="q-num">Question ${list.children.length + 1}</span>
      <div class="q-controls">
        <select class="q-type-select" aria-label="Question type">
          <option value="single">Single Choice</option>
          <option value="multiple">Multiple Choice</option>
          <option value="rating">Rating (1–5)</option>
          <option value="text">Short Text</option>
        </select>
        <label class="checkbox-label">
          <input type="checkbox" class="q-required-check" checked /> Required
        </label>
        <button type="button" class="btn btn-ghost btn-sm q-remove-btn">Remove</button>
      </div>
    </div>
    <input type="text" class="q-text-input" placeholder="Enter your question..." maxlength="160" />
    <div class="q-options-wrap">
      <input type="text" class="q-options-input" placeholder="Options separated by commas (e.g., Yes, No, Maybe)" />
    </div>
  `;

  const typeSelect = card.querySelector(".q-type-select");
  const optionsWrap = card.querySelector(".q-options-wrap");
  typeSelect.addEventListener("change", () => {
    optionsWrap.hidden = typeSelect.value === "rating" || typeSelect.value === "text";
  });

  card.querySelector(".q-remove-btn").addEventListener("click", () => {
    if (list.children.length > 1) {
      card.remove();
      [...list.querySelectorAll(".q-num")].forEach((el, i) => {
        el.textContent = `Question ${i + 1}`;
      });
    } else {
      showToast("A survey needs at least 1 question.");
    }
  });

  list.appendChild(card);
}

function resetCreateForm() {
  document.getElementById("createForm").reset();
  document.getElementById("formError").hidden = true;
  document.getElementById("pollOptionsList").innerHTML = "";
  addPollOptionInput();
  addPollOptionInput();
  addPollOptionInput();

  document.getElementById("surveyQuestionsList").innerHTML = "";
  addSurveyQuestionEditor();
}

function handlePublish(e) {
  e.preventDefault();
  const errEl = document.getElementById("formError");
  const title = document.getElementById("itemTitle").value.trim();
  const description = document.getElementById("itemDescription").value.trim();
  const category = document.getElementById("itemCategory").value;

  if (!title) {
    errEl.textContent = createMode === "poll" ? "Please enter a poll question." : "Please enter a survey title.";
    errEl.hidden = false;
    return;
  }

  if (createMode === "poll") {
    const rawOpts = [...document.querySelectorAll(".poll-option-input")]
      .map((el) => el.value.trim())
      .filter(Boolean);

    if (rawOpts.length < 2) {
      errEl.textContent = "Please provide at least 2 answer options.";
      errEl.hidden = false;
      return;
    }

    const newPoll = {
      id: uid("poll"),
      type: "poll",
      title,
      description,
      category,
      createdAt: Date.now(),
      allowMultiple: document.getElementById("pollAllowMultiple").checked,
      options: rawOpts.map((text) => ({ id: uid("opt"), text, votes: 0 })),
      totalVotes: 0,
      userVote: null
    };
    items.unshift(newPoll);
    saveItems();
    resetCreateForm();
    showToast("Poll published!");
    openDetail(newPoll.id);
    return;
  }

  // Survey mode
  const editors = [...document.querySelectorAll(".q-editor")];
  const questions = [];

  for (const ed of editors) {
    const qText = ed.querySelector(".q-text-input").value.trim();
    const qType = ed.querySelector(".q-type-select").value;
    const required = ed.querySelector(".q-required-check").checked;

    if (!qText) {
      errEl.textContent = "Every survey question needs text.";
      errEl.hidden = false;
      return;
    }

    if (qType === "single" || qType === "multiple") {
      const opts = ed.querySelector(".q-options-input").value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (opts.length < 2) {
        errEl.textContent = `Question "${qText}" needs at least 2 comma-separated options.`;
        errEl.hidden = false;
        return;
      }
      questions.push({
        id: uid("q"),
        type: qType,
        text: qText,
        required,
        options: opts.map((text) => ({ id: uid("opt"), text, votes: 0 }))
      });
    } else if (qType === "rating") {
      questions.push({ id: uid("q"), type: "rating", text: qText, required, ratings: [] });
    } else {
      questions.push({ id: uid("q"), type: "text", text: qText, required, responses: [] });
    }
  }

  const newSurvey = {
    id: uid("survey"),
    type: "survey",
    title,
    description,
    category,
    createdAt: Date.now(),
    questions,
    totalResponses: 0,
    userSubmitted: false
  };
  items.unshift(newSurvey);
  saveItems();
  resetCreateForm();
  showToast("Survey published!");
  openDetail(newSurvey.id);
}

/* Summary Copy */
function buildSummaryText(item) {
  if (item.type === "poll") {
    const lines = [
      `POLL: ${item.title} (${item.totalVotes} voters)`,
      ...item.options.map((o) => `- ${o.text}: ${o.votes}`)
    ];
    return lines.join("\n");
  }
  const lines = [`SURVEY: ${item.title} (${item.totalResponses} responses)`];
  item.questions.forEach((q, i) => {
    lines.push(`\n${i + 1}. ${q.text}`);
    if (q.type === "single" || q.type === "multiple") {
      q.options.forEach((o) => lines.push(`  - ${o.text}: ${o.votes}`));
    } else if (q.type === "rating") {
      const avg = q.ratings.length ? (q.ratings.reduce((a, b) => a + b, 0) / q.ratings.length).toFixed(1) : "N/A";
      lines.push(`  Average rating: ${avg}/5 (${q.ratings.length} ratings)`);
    } else {
      lines.push(`  Text responses: ${q.responses.length}`);
    }
  });
  return lines.join("\n");
}

/* Bootstrap */
function init() {
  initTheme();
  resetCreateForm();
  renderExplore();

  document.getElementById("themeToggle").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  document.getElementById("brandHome").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("explore");
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeFilter = chip.dataset.filter;
      document.querySelectorAll(".chip").forEach((c) => {
        const active = c === chip;
        c.classList.toggle("is-active", active);
        c.setAttribute("aria-pressed", String(active));
      });
      renderExplore();
    });
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderExplore();
  });

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    items = structuredClone(DEFAULT_ITEMS);
    saveItems();
    renderExplore();
    showToast("Demo polls & surveys restored.");
  });

  document.getElementById("modePollBtn").addEventListener("click", () => setCreateMode("poll"));
  document.getElementById("modeSurveyBtn").addEventListener("click", () => setCreateMode("survey"));
  document.getElementById("addPollOptionBtn").addEventListener("click", () => addPollOptionInput());
  document.getElementById("addSurveyQuestionBtn").addEventListener("click", () => addSurveyQuestionEditor());
  document.getElementById("cancelCreateBtn").addEventListener("click", () => switchView("explore"));
  document.getElementById("createForm").addEventListener("submit", handlePublish);

  document.getElementById("backToExploreBtn").addEventListener("click", () => switchView("explore"));
  document.getElementById("toggleResultsBtn").addEventListener("click", () => {
    detailShowResults = !detailShowResults;
    renderDetail();
  });

  document.getElementById("copySummaryBtn").addEventListener("click", async () => {
    const item = items.find((x) => x.id === activeDetailId);
    if (!item) return;
    try {
      await navigator.clipboard.writeText(buildSummaryText(item));
      showToast("Summary copied to clipboard!");
    } catch {
      showToast("Clipboard unavailable in this browser.");
    }
  });

  document.getElementById("deleteItemBtn").addEventListener("click", () => {
    const idx = items.findIndex((x) => x.id === activeDetailId);
    if (idx === -1) return;
    const removed = items[idx].title;
    items.splice(idx, 1);
    saveItems();
    switchView("explore");
    showToast(`Deleted "${removed}"`);
  });
}

init();
