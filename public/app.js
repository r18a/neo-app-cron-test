const state = {
  runs: [],
  selectedId: null,
  page: 1,
  pageSize: 6,
  lastRefreshAt: null
};

const elements = {
  body: document.querySelector("#runs-body"),
  empty: document.querySelector("#empty-state"),
  successCount: document.querySelector("#success-count"),
  countDetail: document.querySelector("#run-count-detail"),
  lastRun: document.querySelector("#last-run"),
  lastRunDetail: document.querySelector("#last-run-detail"),
  monitorState: document.querySelector("#monitor-state"),
  refreshStatus: document.querySelector("#refresh-status"),
  payload: document.querySelector("#payload-view"),
  selectionLabel: document.querySelector("#selection-label"),
  endpoint: document.querySelector("#endpoint-value"),
  toast: document.querySelector("#toast"),
  pagination: document.querySelector("#pagination"),
  paginationSummary: document.querySelector("#pagination-summary"),
  paginationPage: document.querySelector("#pagination-page"),
  previousPage: document.querySelector("#previous-page"),
  nextPage: document.querySelector("#next-page")
};

function formatTime(value) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function relativeTime(value) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.floor(seconds / 60)}m ago`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  const totalPages = Math.max(1, Math.ceil(state.runs.length / state.pageSize));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const startIndex = (state.page - 1) * state.pageSize;
  const visibleRuns = state.runs.slice(startIndex, startIndex + state.pageSize);

  elements.empty.hidden = state.runs.length > 0;
  elements.body.innerHTML = visibleRuns.map((run) => `
    <tr data-run-id="${escapeHtml(run.id)}" class="${run.id === state.selectedId ? "is-selected" : ""}" tabindex="0">
      <td><span class="run-id">#${run.sequence} · ${escapeHtml(run.id.slice(0, 8))}</span><small class="subtext">${escapeHtml(run.method)}</small></td>
      <td>${escapeHtml(formatTime(run.receivedAt))}<small class="subtext">${escapeHtml(relativeTime(run.receivedAt))}</small></td>
      <td>${escapeHtml(run.source)}</td>
      <td>${run.durationMs} ms</td>
      <td><span class="status">${escapeHtml(run.status)}</span></td>
      <td><button class="row-action" type="button" data-view-run="${escapeHtml(run.id)}" aria-label="View run ${run.sequence} payload">View</button></td>
    </tr>
  `).join("");

  elements.successCount.textContent = String(state.runs.filter((run) => run.status === "success").length);
  elements.countDetail.textContent = `${state.runs.length} callback${state.runs.length === 1 ? "" : "s"} retained`;
  elements.pagination.hidden = state.runs.length <= state.pageSize;
  elements.paginationSummary.textContent = state.runs.length
    ? `Showing ${startIndex + 1}–${Math.min(startIndex + state.pageSize, state.runs.length)} of ${state.runs.length}`
    : "Showing 0–0 of 0";
  elements.paginationPage.textContent = `Page ${state.page} of ${totalPages}`;
  elements.previousPage.disabled = state.page === 1;
  elements.nextPage.disabled = state.page === totalPages;

  if (state.runs[0]) {
    elements.lastRun.textContent = formatTime(state.runs[0].receivedAt);
    elements.lastRunDetail.textContent = `${state.runs[0].source} · ${state.runs[0].durationMs} ms`;
  }

  const selected = state.runs.find((run) => run.id === state.selectedId);
  if (selected) {
    elements.selectionLabel.textContent = `#${selected.sequence} · ${selected.id}`;
    elements.payload.textContent = JSON.stringify(selected, null, 2);
  }
}

function selectRun(id, scrollToPayload = false) {
  state.selectedId = id;
  render();
  if (scrollToPayload) {
    document.querySelector(".payload-panel").scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start"
    });
    document.querySelector("#payload-view").focus({ preventScroll: true });
  }
}

async function loadRuns() {
  const refreshButton = document.querySelector("#refresh-button");
  const buttonLabel = refreshButton.querySelector("span");
  refreshButton.disabled = true;
  buttonLabel.textContent = "Refreshing…";
  try {
    const response = await fetch(`/api/runs?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = await response.json();
    state.runs = result.runs;
    const totalPages = Math.max(1, Math.ceil(state.runs.length / state.pageSize));
    state.page = Math.min(state.page, totalPages);
    if (state.selectedId && !state.runs.some((run) => run.id === state.selectedId)) state.selectedId = null;
    if (!state.selectedId && state.runs[0]) state.selectedId = state.runs[0].id;
    state.lastRefreshAt = new Date();
    elements.monitorState.textContent = state.runs.length ? "Receiving" : "Waiting";
    elements.refreshStatus.textContent = `Refreshed at ${state.lastRefreshAt.toLocaleTimeString("en-GB", { hour12: false })}`;
    render();
    showToast(`Refreshed · ${state.runs.length} run${state.runs.length === 1 ? "" : "s"}`);
  } catch (error) {
    elements.monitorState.textContent = "Connection error";
    elements.refreshStatus.textContent = error.message;
    showToast("Refresh failed");
  } finally {
    refreshButton.disabled = false;
    buttonLabel.textContent = "Refresh";
  }
}

function connectEvents() {
  const events = new EventSource("/api/events");
  events.addEventListener("run", (event) => {
    const run = JSON.parse(event.data);
    state.runs = [run, ...state.runs.filter((item) => item.id !== run.id)].slice(0, 100);
    state.selectedId = run.id;
    state.page = 1;
    elements.monitorState.textContent = "Receiving";
    elements.refreshStatus.textContent = "Updated live";
    render();
  });
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.setTimeout(() => elements.toast.classList.remove("is-visible"), 1800);
}

elements.endpoint.textContent = `${window.location.origin}/api/cron`;
document.querySelector("#refresh-button").addEventListener("click", loadRuns);
document.querySelector("#copy-button").addEventListener("click", async () => {
  await navigator.clipboard.writeText(elements.endpoint.textContent);
  showToast("Endpoint copied");
});
elements.previousPage.addEventListener("click", () => {
  if (state.page > 1) {
    state.page -= 1;
    render();
  }
});
elements.nextPage.addEventListener("click", () => {
  const totalPages = Math.max(1, Math.ceil(state.runs.length / state.pageSize));
  if (state.page < totalPages) {
    state.page += 1;
    render();
  }
});
elements.body.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view-run]");
  if (viewButton) {
    event.stopPropagation();
    selectRun(viewButton.dataset.viewRun, true);
    return;
  }
  const row = event.target.closest("[data-run-id]");
  if (row) selectRun(row.dataset.runId);
});
elements.body.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    const row = event.target.closest("[data-run-id]");
    if (row) selectRun(row.dataset.runId);
  }
});

loadRuns().then(() => {
  connectEvents();
});
window.setInterval(() => {
  if (state.runs.length) render();
}, 1000);
