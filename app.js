// ================== CONFIG ==================

const BACKEND_URL = "http://localhost:8000"; // FastAPI backend

// ================== STATE ==================

const state = {
  documents: [],
  selectedDocId: null,
  scope: "all", // 'all' | 'selected'
  mode: "simple", // 'simple' | 'policy' | 'summary'
  messages: [],
  nextMessageId: 1,
  isAdmin: true, // later can come from login
};

// ================== DOM REFS ==================

const docListEl = document.getElementById("doc-list");
const docCountEl = document.getElementById("doc-count");
const filterDepartmentEl = document.getElementById("filter-department");
const filterYearEl = document.getElementById("filter-year");
const globalSearchEl = document.getElementById("global-search");

const chatMessagesEl = document.getElementById("chat-messages");
const chatFormEl = document.getElementById("chat-form");
const chatInputEl = document.getElementById("chat-input");
const scopeSelectEl = document.getElementById("scope-select");
const selectedDocLabelEl = document.getElementById("selected-doc-label");
const modeButtons = document.querySelectorAll(".mode-btn");

const detailPaneEl = document.querySelector(".detail-pane");
const detailContentEl = document.getElementById("detail-content");
const toggleDetailBtn = document.getElementById("toggle-detail");

const uploadBtnEl = document.getElementById("upload-btn");
const uploadInputEl = document.getElementById("pdf-upload");
const themeToggleEl = document.getElementById("theme-toggle");

// ================== UTILS ==================

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function nowTime() {
  const d = new Date();
  return d
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })
    .replace(/^0/, "");
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function getSelectedDoc() {
  return state.documents.find((d) => d.id === state.selectedDocId) || null;
}

function updateDocCount() {
  docCountEl.textContent = `${state.documents.length} docs`;
}

// ================== BACKEND API HELPERS ==================

async function apiGetDocs() {
  const res = await fetch(`${BACKEND_URL}/api/docs`);
  if (!res.ok) throw new Error("Failed to load documents");
  return await res.json(); // array of DocMeta
}

async function apiChat(question) {
  const payload = {
    question,
    scope: state.scope,
    selected_pdf_id: state.scope === "selected" ? state.selectedDocId : null,
    mode: state.mode,
  };

  const res = await fetch(`${BACKEND_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Chat request failed");
  }

  return await res.json(); // { answer, sources }
}

async function apiUpload(files) {
  const formData = new FormData();
  const adminToken = window.prompt("Enter configured admin token for this upload");
  if (!adminToken) throw new Error("Upload cancelled: token required");
  formData.append("admin_token", adminToken);
  for (const f of files) {
    formData.append("files", f);
  }

  const res = await fetch(`${BACKEND_URL}/api/admin/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Upload failed");
  }
  return await res.json(); // { message, docs: [...] }
}

// ================== RENDER: DOCUMENTS ==================

function getFilteredDocuments() {
  const dep = filterDepartmentEl.value;
  const year = filterYearEl.value;
  const search = globalSearchEl.value.trim().toLowerCase();

  return state.documents.filter((doc) => {
    if (dep !== "all" && doc.department !== dep) return false;
    if (year !== "all" && String(doc.year) !== year) return false;

    if (search) {
      const combo = (
        doc.title +
        " " +
        doc.department +
        " " +
        String(doc.year)
      ).toLowerCase();
      if (!combo.includes(search)) return false;
    }

    return true;
  });
}

function renderDocuments() {
  const docs = getFilteredDocuments();
  docListEl.innerHTML = "";

  if (!docs.length) {
    const empty = createEl(
      "p",
      "",
      "No documents ingested yet. Admin can upload PDFs using the button above."
    );
    empty.style.fontSize = "0.75rem";
    empty.style.color = "#9ca3af";
    docListEl.appendChild(empty);
    updateDocCount();
    return;
  }

  docs.forEach((doc) => {
    const card = createEl("div", "doc-card");
    card.dataset.id = doc.id;
    if (doc.id === state.selectedDocId) card.classList.add("active");

    const titleRow = createEl("div", "doc-title-row");
    const title = createEl("div", "doc-title", doc.title);
    const pill = createEl(
      "div",
      "doc-pill",
      `${doc.department} · ${doc.year}`
    );
    titleRow.appendChild(title);
    titleRow.appendChild(pill);

    const metaRow = createEl("div", "doc-meta");
    metaRow.innerHTML = `
      <span>${doc.pages} pages</span>
      <span>•</span>
      <span>${doc.sizeMB} MB</span>
      <span>•</span>
      <span>Updated ${formatDate(doc.lastUpdated)}</span>
    `;

    const tagRow = createEl("div", "doc-meta");
    (doc.tags || []).forEach((t) => {
      const tag = createEl("span", "doc-tag", t);
      tagRow.appendChild(tag);
    });

    card.appendChild(titleRow);
    card.appendChild(metaRow);
    card.appendChild(tagRow);
    docListEl.appendChild(card);
  });

  updateDocCount();
}

// ================== RENDER: DETAIL PANE ==================

function renderDetailPane() {
  const doc = getSelectedDoc();
  if (!doc) {
    detailContentEl.innerHTML =
      '<p style="font-size:0.8rem;color:#9ca3af;">No document selected.</p>';
    return;
  }

  const sampleHighlight =
    doc.sampleHighlight ||
    "Preview will come from actual PDF text once a preview pipeline is added.";

  detailContentEl.innerHTML = `
    <div class="detail-section">
      <div class="detail-section-title">${doc.title}</div>
      <div class="detail-meta-grid">
        <div>
          <div class="meta-label">Department</div>
          <div class="meta-value">${doc.department}</div>
        </div>
        <div>
          <div class="meta-label">Year</div>
          <div class="meta-value">${doc.year}</div>
        </div>
        <div>
          <div class="meta-label">Pages</div>
          <div class="meta-value">${doc.pages}</div>
        </div>
        <div>
          <div class="meta-label">File size</div>
          <div class="meta-value">${doc.sizeMB} MB</div>
        </div>
        <div>
          <div class="meta-label">Last updated</div>
          <div class="meta-value">${formatDate(doc.lastUpdated)}</div>
        </div>
        <div>
          <div class="meta-label">Tags</div>
          <div class="tag-row">
            ${(doc.tags || [])
              .map((t) => `<span class="doc-tag">${t}</span>`)
              .join("")}
          </div>
        </div>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Summary</div>
      <p>${doc.summary || "Summary will be generated later."}</p>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Sample from document</div>
      <div class="preview-box">
        <span class="preview-highlight">${sampleHighlight}</span>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Model Context</div>
      <p style="font-size:0.78rem;">
        When scope is set to <strong>Selected Document Only</strong>, the offline model
        will receive chunks only from this PDF, which is ideal for sensitive departments.
      </p>
    </div>
  `;
}

// ================== RENDER: CHAT ==================

function renderMessages() {
  chatMessagesEl.innerHTML = "";

  state.messages.forEach((msg) => {
    const row = createEl("div", "message-row " + msg.sender);

    if (msg.sender === "bot") {
      const avatar = createEl("div", "message-avatar bot", "🤖");
      row.appendChild(avatar);
    }

    const bubble = createEl("div", "message-bubble");
    const textEl = createEl("div", "message-text");
    textEl.textContent = msg.text;
    bubble.appendChild(textEl);

    const meta = createEl("div", "message-meta");
    const leftMeta = `${msg.sender === "user" ? "You" : "Assistant"} · ${
      msg.modeLabel
    }`;
    const rightMeta = msg.timestamp;
    meta.innerHTML = `<span>${leftMeta}</span><span>${rightMeta}</span>`;
    bubble.appendChild(meta);

    if (msg.sender === "bot" && msg.sources && msg.sources.length > 0) {
      const srcRow = createEl("div", "message-sources");
      msg.sources.forEach((s) => {
        const pill = createEl(
          "button",
          "source-pill",
          `${s.label} · p.${s.page}`
        );
        pill.type = "button";
        pill.addEventListener("click", () => {
          state.selectedDocId = s.docId;
          renderDocuments();
          renderDetailPane();
        });
        srcRow.appendChild(pill);
      });
      bubble.appendChild(srcRow);
    }

    row.appendChild(bubble);

    if (msg.sender === "user") {
      const avatar = createEl("div", "message-avatar", "👤");
      row.appendChild(avatar);
    }

    chatMessagesEl.appendChild(row);
  });

  if (chatMessagesEl.lastElementChild) {
    chatMessagesEl.lastElementChild.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }
}

function addMessage(sender, text, options = {}) {
  const modeMap = {
    simple: "Simple",
    policy: "Policy",
    summary: "Summary",
  };
  const msg = {
    id: state.nextMessageId++,
    sender,
    text,
    timestamp: nowTime(),
    mode: state.mode,
    modeLabel: modeMap[state.mode] || "Simple",
    scope: state.scope,
    sources: options.sources || [],
  };
  state.messages.push(msg);
  renderMessages();
}

// ================== EVENTS ==================

function handleDocClick(e) {
  const card = e.target.closest(".doc-card");
  if (!card) return;
  const id = card.dataset.id;
  state.selectedDocId = id;
  renderDocuments();
  renderDetailPane();

  if (state.scope === "selected") {
    const doc = getSelectedDoc();
    selectedDocLabelEl.textContent = doc
      ? `Scope: ${doc.title}`
      : "Scope: Selected document (none)";
  }
}

async function handleChatSubmit(e) {
  e.preventDefault();
  const question = chatInputEl.value.trim();
  if (!question) return;

  addMessage("user", question);
  chatInputEl.value = "";
  chatInputEl.style.height = "auto";

  try {
    const res = await apiChat(question);
    const answer = res.answer || "No answer returned from backend.";
    const sources =
      (res.sources || []).map((s) => ({
        docId: s.pdf_id,
        label: s.pdf_name,
        page: (s.pages && s.pages[0]) || 1,
      })) || [];

    addMessage("bot", answer, { sources });
  } catch (err) {
    addMessage(
      "bot",
      `Error from backend: ${(err && err.message) || "Unknown error"}`,
      { sources: [] }
    );
  }
}

function handleScopeChange() {
  state.scope = scopeSelectEl.value;
  if (state.scope === "selected") {
    const doc = getSelectedDoc();
    selectedDocLabelEl.textContent = doc
      ? `Scope: ${doc.title}`
      : "Scope: Selected document (none)";
  } else {
    selectedDocLabelEl.textContent = "Scope: All documents";
  }
}

function handleModeClick(e) {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  modeButtons.forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.mode = btn.dataset.mode || "simple";
}

function handleToggleDetail() {
  detailPaneEl.classList.toggle("collapsed");
  toggleDetailBtn.textContent = detailPaneEl.classList.contains("collapsed")
    ? "⮞"
    : "⮜";
}

function handleUploadClick() {
  if (!state.isAdmin) {
    alert("Only admin can upload PDFs. This will be enforced in backend.");
    return;
  }
  uploadInputEl.click();
}

async function handleFileChange(e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;

  try {
    const res = await apiUpload(files);
    // After upload, refresh docs from backend
    await loadDocumentsFromBackend();
    alert("Upload & ingestion complete.");
  } catch (err) {
    alert(`Upload failed: ${(err && err.message) || "Unknown error"}`);
  } finally {
    uploadInputEl.value = "";
  }
}

function handleThemeToggle() {
  document.body.classList.toggle("light-theme");
}

function handleChatInputResize() {
  chatInputEl.style.height = "auto";
  chatInputEl.style.height = chatInputEl.scrollHeight + "px";
}

// ================== INIT ==================

async function loadDocumentsFromBackend() {
  try {
    const docs = await apiGetDocs();
    // docs come as {id,title,department,year,tags,pages,sizeMB,lastUpdated,summary}
    state.documents = docs;
    if (!state.selectedDocId && docs.length > 0) {
      state.selectedDocId = docs[0].id;
    }
    renderDocuments();
    renderDetailPane();
  } catch (err) {
    console.error("Failed to load docs:", err);
    state.documents = [];
    renderDocuments();
    renderDetailPane();
  }
}

function addWelcomeMessage() {
  const intro =
    "Welcome to the offline Gov PDF Chatbot.\n\n" +
    "• Backend is running at http://localhost:8000.\n" +
    "• PDFs are admin-managed only; upload via the Admin Upload button.\n" +
    "• Questions will be answered using your local Ollama model (via FastAPI).";

  addMessage("bot", intro);
}

async function init() {
  if (!state.isAdmin) {
    uploadBtnEl.style.display = "none";
  }

  // Event bindings
  docListEl.addEventListener("click", handleDocClick);
  filterDepartmentEl.addEventListener("change", renderDocuments);
  filterYearEl.addEventListener("change", renderDocuments);
  globalSearchEl.addEventListener("input", renderDocuments);

  chatFormEl.addEventListener("submit", handleChatSubmit);
  chatInputEl.addEventListener("input", handleChatInputResize);
  scopeSelectEl.addEventListener("change", handleScopeChange);
  modeButtons.forEach((btn) =>
    btn.addEventListener("click", handleModeClick)
  );

  toggleDetailBtn.addEventListener("click", handleToggleDetail);
  uploadBtnEl.addEventListener("click", handleUploadClick);
  uploadInputEl.addEventListener("change", handleFileChange);
  themeToggleEl.addEventListener("click", handleThemeToggle);

  addWelcomeMessage();
  await loadDocumentsFromBackend();
}

init();
