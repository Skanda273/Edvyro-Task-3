(() => {
  "use strict";

  const STORAGE_KEYS = {
    saved: "internboard_capstone_saved_v1",
    receipts: "internboard_capstone_receipts_v1",
  };

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_PATTERN = /^[+\d\s()-]{7,20}$/;

  const state = {
    view: "browse", // "browse" | "saved" | "applications"
    internships: [],
    meta: { page: 1, limit: 6, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
    search: "",
    domain: "",
    workMode: "",
    sort: "featured",
    page: 1,
    loading: true,
    error: null,
    simulateFailure: false,
    savedIds: loadStoredArray(STORAGE_KEYS.saved, (arr) => new Set(arr)),
    receipts: loadStoredArray(STORAGE_KEYS.receipts, (arr) => arr),
    activeRole: null,
    lastFocusedEl: null,
  };

  let searchDebounce = null;

  const els = {
    healthPill: document.getElementById("health-pill"),
    totalRolesCount: document.getElementById("total-roles-count"),
    savedCount: document.getElementById("saved-count"),
    appliedCount: document.getElementById("applied-count"),
    tabSavedCount: document.getElementById("tab-saved-count"),
    tabAppliedCount: document.getElementById("tab-applied-count"),
    viewTabs: document.querySelector(".view-tabs"),
    listingsView: document.getElementById("listings-view"),
    applicationsView: document.getElementById("applications-view"),
    listingsHeading: document.getElementById("listings-heading"),
    searchInput: document.getElementById("search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    domainFilter: document.getElementById("domain-filter"),
    modeFilter: document.getElementById("mode-filter"),
    sortSelect: document.getElementById("sort-select"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    domainChips: document.getElementById("domain-chips"),
    resultsStatus: document.getElementById("results-status"),
    loadingState: document.getElementById("loading-state"),
    errorState: document.getElementById("error-state"),
    errorMessage: document.getElementById("error-message"),
    retryLoadBtn: document.getElementById("retry-load-btn"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyMessage: document.getElementById("empty-message"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    internshipGrid: document.getElementById("internship-grid"),
    paginationNav: document.getElementById("pagination-nav"),
    prevPageBtn: document.getElementById("prev-page-btn"),
    nextPageBtn: document.getElementById("next-page-btn"),
    pageIndicator: document.getElementById("page-indicator"),
    applicationsEmpty: document.getElementById("applications-empty"),
    applicationsList: document.getElementById("applications-list"),
    goBrowseBtn: document.getElementById("go-browse-btn"),
    simulateErrorBtn: document.getElementById("simulate-error-btn"),
    roleModal: document.getElementById("role-modal"),
    modalBadge: document.getElementById("modal-badge"),
    modalTitle: document.getElementById("modal-title"),
    modalSubtitle: document.getElementById("modal-subtitle"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    modalOverviewPanel: document.getElementById("modal-overview-panel"),
    modalMeta: document.getElementById("modal-meta"),
    modalSummary: document.getElementById("modal-summary"),
    modalResponsibilities: document.getElementById("modal-responsibilities"),
    modalRequirements: document.getElementById("modal-requirements"),
    modalSkills: document.getElementById("modal-skills"),
    modalSaveBtn: document.getElementById("modal-save-btn"),
    modalStartApplyBtn: document.getElementById("modal-start-apply-btn"),
    modalApplyPanel: document.getElementById("modal-apply-panel"),
    backToOverviewBtn: document.getElementById("back-to-overview-btn"),
    formAlert: document.getElementById("form-alert"),
    formSuccess: document.getElementById("form-success"),
    successMessage: document.getElementById("success-message"),
    applicationForm: document.getElementById("application-form"),
    internshipIdInput: document.getElementById("internship-id-input"),
    applicantName: document.getElementById("applicant-name"),
    applicantEmail: document.getElementById("applicant-email"),
    applicantPhone: document.getElementById("applicant-phone"),
    portfolioUrl: document.getElementById("portfolio-url"),
    coverNote: document.getElementById("cover-note"),
    coverNoteCounter: document.getElementById("cover-note-counter"),
    consentCheckbox: document.getElementById("consent-checkbox"),
    submitApplyBtn: document.getElementById("submit-apply-btn"),
  };

  const fieldElements = {
    applicantName: els.applicantName,
    applicantEmail: els.applicantEmail,
    phone: els.applicantPhone,
    portfolioUrl: els.portfolioUrl,
    coverNote: els.coverNote,
    consentAccepted: els.consentCheckbox,
  };

  function loadStoredArray(key, transform) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return transform([]);
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? transform(parsed) : transform([]);
    } catch {
      return transform([]);
    }
  }

  function saveToStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore private browsing or quota errors.
    }
  }

  function isAppliedId(id) {
    return state.receipts.some((r) => r.internshipId === id);
  }

  function formatStipend(amount) {
    return `\u20B9${Number(amount).toLocaleString("en-IN")} / mo`;
  }

  function formatDate(iso) {
    const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function isSafeHttpUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  function createMetaItem(label, value) {
    const wrapper = document.createElement("div");
    wrapper.className = "card-meta-item";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    wrapper.append(dt, dd);
    return wrapper;
  }

  function populateList(container, items) {
    const frag = document.createDocumentFragment();
    items.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      frag.appendChild(li);
    });
    container.replaceChildren(frag);
  }

  function syncDomainControls(domain) {
    state.domain = domain;
    els.domainFilter.value = domain;
    els.domainChips.querySelectorAll(".chip-btn").forEach((btn) => {
      const active = btn.dataset.domain === domain;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function updateCounters() {
    const savedSize = state.savedIds.size;
    const appliedSize = state.receipts.length;
    els.totalRolesCount.textContent = String(state.meta.total || 0);
    els.savedCount.textContent = String(savedSize);
    els.tabSavedCount.textContent = String(savedSize);
    els.appliedCount.textContent = String(appliedSize);
    els.tabAppliedCount.textContent = String(appliedSize);
  }

  function buildCard(item) {
    const isSaved = state.savedIds.has(item.id);
    const isClosed = item.status !== "open";
    const isApplied = isAppliedId(item.id);

    const article = document.createElement("article");
    article.className = "internship-card";

    const top = document.createElement("div");
    top.className = "card-top";

    const badges = document.createElement("div");
    badges.className = "badge-group";

    const domainBadge = document.createElement("span");
    domainBadge.className = "badge";
    domainBadge.textContent = item.domain;
    badges.appendChild(domainBadge);

    if (item.featured && !isClosed) {
      const feat = document.createElement("span");
      feat.className = "badge badge--featured";
      feat.textContent = "Featured";
      badges.appendChild(feat);
    }

    if (isClosed) {
      const closed = document.createElement("span");
      closed.className = "badge badge--closed";
      closed.textContent = "Closed";
      badges.appendChild(closed);
    } else if (isApplied) {
      const applied = document.createElement("span");
      applied.className = "badge badge--applied";
      applied.textContent = "Applied";
      badges.appendChild(applied);
    }

    const modeTag = document.createElement("span");
    modeTag.className = "mode-tag";
    modeTag.textContent = item.workMode;

    top.append(badges, modeTag);

    const head = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = item.title;
    const company = document.createElement("p");
    company.className = "card-company";
    company.textContent = `${item.company} \u2022 ${item.location}`;
    head.append(title, company);

    const meta = document.createElement("dl");
    meta.className = "card-meta";
    meta.append(
      createMetaItem("Stipend", formatStipend(item.stipend)),
      createMetaItem("Duration", `${item.durationMonths} months`),
      createMetaItem("Deadline", formatDate(item.deadline)),
      createMetaItem("Status", isClosed ? "Closed" : "Open")
    );

    const summary = document.createElement("p");
    summary.className = "card-summary";
    summary.textContent = item.summary;

    const skills = document.createElement("ul");
    skills.className = "skills-list";
    (item.skills || []).forEach((skill) => {
      const li = document.createElement("li");
      li.className = "skill-pill";
      li.textContent = skill;
      skills.appendChild(li);
    });

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.className = "btn btn-secondary btn-details";
    detailsBtn.textContent = isClosed ? "View role" : isApplied ? "View receipt" : "Details & Apply";
    detailsBtn.addEventListener("click", (event) => {
      openRoleModal(item, event.currentTarget);
    });

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn-toggle";
    saveBtn.setAttribute("aria-pressed", String(isSaved));
    saveBtn.textContent = isSaved ? "Saved" : "Save";
    saveBtn.addEventListener("click", () => toggleSave(item.id));

    actions.append(detailsBtn, saveBtn);
    article.append(top, head, meta, summary, skills, actions);
    return article;
  }

  function renderApplicationsView() {
    if (state.receipts.length === 0) {
      els.applicationsEmpty.hidden = false;
      els.applicationsList.replaceChildren();
      return;
    }

    els.applicationsEmpty.hidden = true;
    const frag = document.createDocumentFragment();
    state.receipts.forEach((r) => {
      const card = document.createElement("article");
      card.className = "receipt-card";

      const header = document.createElement("div");
      header.className = "receipt-header";
      const h3 = document.createElement("h3");
      h3.className = "receipt-title";
      h3.textContent = `${r.roleTitle} \u2014 ${r.company}`;
      const badge = document.createElement("span");
      badge.className = "badge badge--applied";
      badge.textContent = `Receipt #${r.applicationId}`;
      header.append(h3, badge);

      const meta = document.createElement("p");
      meta.className = "receipt-meta";
      meta.textContent = `Submitted on ${formatDate(r.submittedAt)}`;

      card.append(header, meta);
      frag.appendChild(card);
    });
    els.applicationsList.replaceChildren(frag);
  }

  function render() {
    updateCounters();
    els.clearSearchBtn.hidden = state.search.length === 0;

    els.viewTabs.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (state.view === "applications") {
      els.listingsView.hidden = true;
      els.applicationsView.hidden = false;
      renderApplicationsView();
      return;
    }

    els.listingsView.hidden = false;
    els.applicationsView.hidden = true;
    els.listingsHeading.textContent =
      state.view === "saved" ? "Saved Internships" : "Available Internships";

    if (state.loading) {
      els.loadingState.hidden = false;
      els.errorState.hidden = true;
      els.emptyState.hidden = true;
      els.paginationNav.hidden = true;
      els.internshipGrid.hidden = true;
      els.resultsStatus.textContent = "Loading internships\u2026";
      return;
    }

    els.loadingState.hidden = true;

    if (state.error) {
      els.errorState.hidden = false;
      els.errorMessage.textContent = state.error;
      els.emptyState.hidden = true;
      els.paginationNav.hidden = true;
      els.internshipGrid.hidden = true;
      els.resultsStatus.textContent = "Failed to load internships.";
      return;
    }

    els.errorState.hidden = true;

    const displayed =
      state.view === "saved"
        ? state.internships.filter((item) => state.savedIds.has(item.id))
        : state.internships;

    if (displayed.length === 0) {
      els.emptyState.hidden = false;
      els.paginationNav.hidden = true;
      els.internshipGrid.hidden = true;
      els.emptyTitle.textContent =
        state.view === "saved"
          ? "No saved internships on this page"
          : "No matching internships found";
      els.emptyMessage.textContent =
        state.view === "saved"
          ? "Save roles from Browse Roles to compare them here."
          : "Try clearing filters or searching another skill.";
      els.resultsStatus.textContent = "Showing 0 internships";
      return;
    }

    els.emptyState.hidden = true;
    els.internshipGrid.hidden = false;

    const frag = document.createDocumentFragment();
    displayed.forEach((item) => frag.appendChild(buildCard(item)));
    els.internshipGrid.replaceChildren(frag);

    if (state.view === "saved") {
      els.resultsStatus.textContent = `Showing ${displayed.length} saved internship(s)`;
      els.paginationNav.hidden = true;
    } else {
      els.resultsStatus.textContent = `Showing ${displayed.length} of ${state.meta.total} internships (Page ${state.meta.page} of ${Math.max(1, state.meta.totalPages)})`;
      if (state.meta.totalPages > 1) {
        els.paginationNav.hidden = false;
        els.pageIndicator.textContent = `Page ${state.meta.page} of ${state.meta.totalPages}`;
        els.prevPageBtn.disabled = !state.meta.hasPrevPage;
        els.nextPageBtn.disabled = !state.meta.hasNextPage;
      } else {
        els.paginationNav.hidden = true;
      }
    }
  }

  function toggleSave(id) {
    if (state.savedIds.has(id)) {
      state.savedIds.delete(id);
    } else {
      state.savedIds.add(id);
    }
    saveToStorage(STORAGE_KEYS.saved, Array.from(state.savedIds));
    render();
    if (state.activeRole && state.activeRole.id === id) {
      const saved = state.savedIds.has(id);
      els.modalSaveBtn.setAttribute("aria-pressed", String(saved));
      els.modalSaveBtn.textContent = saved ? "Saved" : "Save role";
    }
  }

  async function checkApiHealth() {
    try {
      const res = await fetch("/health", { headers: { Accept: "application/json" } });
      const data = await res.json();
      if (res.ok && data?.success) {
        els.healthPill.textContent = `API: Healthy (${data.data.database.latencyMs}ms)`;
        els.healthPill.className = "health-pill health-pill--ok";
        return;
      }
      throw new Error("Unhealthy");
    } catch {
      els.healthPill.textContent = "API: Degraded";
      els.healthPill.className = "health-pill health-pill--error";
    }
  }

  async function fetchInternships() {
    state.loading = true;
    state.error = null;
    render();

    if (state.simulateFailure) {
      state.simulateFailure = false;
      await new Promise((resolve) => setTimeout(resolve, 250));
      state.loading = false;
      state.error =
        "Simulated API outage: Unable to reach /api/internships. Click Retry loading to recover.";
      render();
      return;
    }

    const limit = state.view === "saved" ? 50 : state.meta.limit;
    const params = new URLSearchParams({
      page: state.view === "saved" ? "1" : String(state.page),
      limit: String(limit),
      sort: state.sort,
    });
    if (state.search.trim()) params.set("search", state.search.trim());
    if (state.domain) params.set("domain", state.domain);
    if (state.workMode) params.set("workMode", state.workMode);

    try {
      const res = await fetch(`/api/internships?${params.toString()}`, {
        headers: { Accept: "application/json" },
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(
          payload?.error?.message || `Server returned status ${res.status}`
        );
      }

      state.internships = payload.data || [];
      state.meta = {
        ...state.meta,
        ...(payload.meta || {}),
        limit: 6,
      };
      state.loading = false;
      state.error = null;
      render();
    } catch (err) {
      state.loading = false;
      state.error = `Could not load internships (${err.message}).`;
      render();
    }
  }

  function clearFieldErrors() {
    els.formAlert.hidden = true;
    els.formAlert.textContent = "";
    Object.entries(fieldElements).forEach(([field, el]) => {
      el.removeAttribute("aria-invalid");
      const errEl = document.getElementById(`error-${field}`);
      if (errEl) {
        errEl.hidden = true;
        errEl.textContent = "";
      }
    });
  }

  function applyFieldErrors(details) {
    let firstInvalid = null;
    details.forEach(({ field, message }) => {
      const inputEl = fieldElements[field];
      const errEl = document.getElementById(`error-${field}`);
      if (inputEl) {
        inputEl.setAttribute("aria-invalid", "true");
        if (!firstInvalid) firstInvalid = inputEl;
      }
      if (errEl) {
        errEl.textContent = message;
        errEl.hidden = false;
      }
    });
    if (firstInvalid) firstInvalid.focus();
  }

  function validateClientForm() {
    const errors = [];
    const name = els.applicantName.value.trim();
    const email = els.applicantEmail.value.trim();
    const phone = els.applicantPhone.value.trim();
    const portfolioUrl = els.portfolioUrl.value.trim();
    const coverNote = els.coverNote.value.trim();
    const consentAccepted = els.consentCheckbox.checked;

    if (name.length < 2 || name.length > 80) {
      errors.push({
        field: "applicantName",
        message: "Full name must be between 2 and 80 characters.",
      });
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 120) {
      errors.push({
        field: "applicantEmail",
        message: "Enter a valid email address.",
      });
    }
    const digitCount = phone.replace(/\D/g, "").length;
    if (!PHONE_PATTERN.test(phone) || digitCount < 7) {
      errors.push({
        field: "phone",
        message: "Enter a valid phone number (at least 7 digits).",
      });
    }
    if (!isSafeHttpUrl(portfolioUrl) || portfolioUrl.length > 300) {
      errors.push({
        field: "portfolioUrl",
        message: "Enter a valid http:// or https:// URL.",
      });
    }
    if (coverNote.length < 20 || coverNote.length > 1000) {
      errors.push({
        field: "coverNote",
        message: "Cover note must be between 20 and 1000 characters.",
      });
    }
    if (!consentAccepted) {
      errors.push({
        field: "consentAccepted",
        message: "Please confirm your application details are accurate.",
      });
    }

    return {
      errors,
      payload: {
        internshipId: Number(els.internshipIdInput.value),
        applicantName: name,
        applicantEmail: email,
        phone,
        portfolioUrl,
        coverNote,
        consentAccepted,
      },
    };
  }

  function showOverviewPanel() {
    els.modalOverviewPanel.hidden = false;
    els.modalApplyPanel.hidden = true;
  }

  function showApplyPanel() {
    els.modalOverviewPanel.hidden = true;
    els.modalApplyPanel.hidden = false;
    els.applicantName.focus();
  }

  function openRoleModal(item, triggerEl) {
    state.activeRole = item;
    state.lastFocusedEl = triggerEl || document.activeElement;

    const isClosed = item.status !== "open";
    const isApplied = isAppliedId(item.id);
    const isSaved = state.savedIds.has(item.id);

    els.modalBadge.textContent = `${item.domain} \u2022 ${item.workMode}`;
    els.modalTitle.textContent = item.title;
    els.modalSubtitle.textContent = `${item.company} \u2014 ${item.location}`;

    const metaFrag = document.createDocumentFragment();
    metaFrag.append(
      createMetaItem("Stipend", formatStipend(item.stipend)),
      createMetaItem("Duration", `${item.durationMonths} months`),
      createMetaItem("Deadline", formatDate(item.deadline)),
      createMetaItem("Status", isClosed ? "Closed" : "Open")
    );
    els.modalMeta.replaceChildren(metaFrag);

    els.modalSummary.textContent = item.summary;
    populateList(els.modalResponsibilities, item.responsibilities || []);
    populateList(els.modalRequirements, item.requirements || []);

    const skillsFrag = document.createDocumentFragment();
    (item.skills || []).forEach((skill) => {
      const li = document.createElement("li");
      li.className = "skill-pill";
      li.textContent = skill;
      skillsFrag.appendChild(li);
    });
    els.modalSkills.replaceChildren(skillsFrag);

    els.modalSaveBtn.setAttribute("aria-pressed", String(isSaved));
    els.modalSaveBtn.textContent = isSaved ? "Saved" : "Save role";

    els.modalStartApplyBtn.disabled = isClosed || isApplied;
    els.modalStartApplyBtn.textContent = isClosed
      ? "Applications closed"
      : isApplied
      ? "Already applied"
      : "Apply for this role";

    // Reset form panel
    els.applicationForm.reset();
    els.coverNoteCounter.textContent = "0 / 1000";
    clearFieldErrors();
    els.formSuccess.hidden = true;
    els.applicationForm.hidden = false;
    els.internshipIdInput.value = String(item.id);
    els.submitApplyBtn.disabled = false;
    els.submitApplyBtn.textContent = "Submit Application";

    showOverviewPanel();

    if (typeof els.roleModal.showModal === "function") {
      els.roleModal.showModal();
      els.modalCloseBtn.focus();
    }
  }

  function closeRoleModal() {
    if (els.roleModal.open) {
      els.roleModal.close();
    }
    state.activeRole = null;
    if (
      state.lastFocusedEl &&
      typeof state.lastFocusedEl.focus === "function"
    ) {
      state.lastFocusedEl.focus();
    }
    state.lastFocusedEl = null;
  }

  async function handleApplicationSubmit(event) {
    event.preventDefault();
    clearFieldErrors();

    const { errors, payload } = validateClientForm();
    if (errors.length > 0) {
      applyFieldErrors(errors);
      return;
    }

    els.submitApplyBtn.disabled = true;
    els.submitApplyBtn.textContent = "Submitting\u2026";

    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        const apiError = result?.error || {};
        if (Array.isArray(apiError.details) && apiError.details.length > 0) {
          applyFieldErrors(apiError.details);
        }
        els.formAlert.textContent =
          apiError.message || "Could not submit application. Please review and try again.";
        els.formAlert.hidden = false;
        els.submitApplyBtn.disabled = false;
        els.submitApplyBtn.textContent = "Submit Application";
        return;
      }

      const receipt = result.data;
      state.receipts.unshift(receipt);
      saveToStorage(STORAGE_KEYS.receipts, state.receipts);

      els.applicationForm.hidden = true;
      els.formSuccess.hidden = false;
      els.successMessage.textContent = `Receipt #${receipt.applicationId}: Application saved for ${receipt.roleTitle} at ${receipt.company}.`;
      render();
    } catch {
      els.formAlert.textContent =
        "Network error while submitting. Your entered values are preserved — please retry.";
      els.formAlert.hidden = false;
      els.submitApplyBtn.disabled = false;
      els.submitApplyBtn.textContent = "Submit Application";
    }
  }

  function resetFilters() {
    state.view = "browse";
    state.search = "";
    state.workMode = "";
    state.sort = "featured";
    state.page = 1;
    els.searchInput.value = "";
    els.modeFilter.value = "";
    els.sortSelect.value = "featured";
    syncDomainControls("");
    fetchInternships();
  }

  function bindEvents() {
    els.viewTabs.addEventListener("click", (event) => {
      const btn = event.target.closest(".tab-btn");
      if (!btn) return;
      const nextView = btn.dataset.view || "browse";
      if (nextView === state.view) return;
      state.view = nextView;
      if (nextView === "applications") {
        render();
      } else {
        fetchInternships();
      }
    });

    els.goBrowseBtn.addEventListener("click", () => {
      state.view = "browse";
      fetchInternships();
    });

    els.searchInput.addEventListener("input", (event) => {
      state.search = event.target.value;
      state.page = 1;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(fetchInternships, 220);
    });

    els.clearSearchBtn.addEventListener("click", () => {
      state.search = "";
      state.page = 1;
      els.searchInput.value = "";
      fetchInternships();
      els.searchInput.focus();
    });

    els.domainFilter.addEventListener("change", (event) => {
      syncDomainControls(event.target.value);
      state.page = 1;
      fetchInternships();
    });

    els.domainChips.addEventListener("click", (event) => {
      const btn = event.target.closest(".chip-btn");
      if (!btn) return;
      syncDomainControls(btn.dataset.domain || "");
      state.page = 1;
      fetchInternships();
    });

    els.modeFilter.addEventListener("change", (event) => {
      state.workMode = event.target.value;
      state.page = 1;
      fetchInternships();
    });

    els.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      state.page = 1;
      fetchInternships();
    });

    els.resetFiltersBtn.addEventListener("click", resetFilters);
    els.emptyResetBtn.addEventListener("click", resetFilters);
    els.retryLoadBtn.addEventListener("click", () => {
      checkApiHealth();
      fetchInternships();
    });

    els.simulateErrorBtn.addEventListener("click", () => {
      state.simulateFailure = true;
      fetchInternships();
    });

    els.prevPageBtn.addEventListener("click", () => {
      if (state.meta.hasPrevPage) {
        state.page -= 1;
        fetchInternships();
      }
    });

    els.nextPageBtn.addEventListener("click", () => {
      if (state.meta.hasNextPage) {
        state.page += 1;
        fetchInternships();
      }
    });

    els.modalCloseBtn.addEventListener("click", closeRoleModal);
    els.roleModal.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeRoleModal();
    });
    els.roleModal.addEventListener("click", (event) => {
      if (event.target === els.roleModal) {
        closeRoleModal();
      }
    });

    els.modalSaveBtn.addEventListener("click", () => {
      if (state.activeRole) toggleSave(state.activeRole.id);
    });

    els.modalStartApplyBtn.addEventListener("click", showApplyPanel);
    els.backToOverviewBtn.addEventListener("click", showOverviewPanel);

    els.coverNote.addEventListener("input", () => {
      els.coverNoteCounter.textContent = `${els.coverNote.value.length} / 1000`;
    });

    els.applicationForm.addEventListener("submit", handleApplicationSubmit);

    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (els.roleModal.open) return;
      event.preventDefault();
      els.searchInput.focus();
    });
  }

  bindEvents();
  checkApiHealth();
  fetchInternships();
})();
