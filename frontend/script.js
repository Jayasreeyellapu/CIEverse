const API_BASE = "http://127.0.0.1:8000";

const state = {
  currentSessionId: null,
  messages: [],
  sessions: JSON.parse(localStorage.getItem("cieverse.sessions") || "[]"),
  suggestions: [
    { label: "🚀 What is CIE?", query: "What is CIE?" },
    { label: "💡 Startup Programs", query: "What startup programs does CIE offer?" },
    { label: "Where is cCIE located", query: "Where is CIE located?" },
    { label: "🏢 Incubation Process", query: "What is the incubation process at CIE?" },
    { label: "👨‍🏫 Mentors", query: "Who are the mentors at CIE?" },
  ],
};

const els = {
  sidebar: document.querySelector("#sidebar"),
  sidebarToggle: document.querySelector("#sidebarToggle"),
  newChatButton: document.querySelector("#newChatButton"),
  clearHistoryButton: document.querySelector("#clearHistoryButton"),
  historyList: document.querySelector("#historyList"),
  welcome: document.querySelector("#welcome"),
  suggestionGrid: document.querySelector("#suggestionGrid"),
  messages: document.querySelector("#messages"),
  form: document.querySelector("#chatForm"),
  input: document.querySelector("#chatInput"),
  autocomplete: document.querySelector("#autocomplete"),
  voiceButton: document.querySelector("#voiceButton"),
  attachButton: document.querySelector("#attachButton"),
  settingsButton: document.querySelector("#settingsButton"),
};

init();

async function init() {
  renderSuggestions(state.suggestions);
  renderHistory();
  bindEvents();
  try {
    const config = await fetchJson("/ui/config");
    if (config.suggested_questions?.length) {
      state.suggestions = config.suggested_questions;
      renderSuggestions(state.suggestions);
    }
  } catch {
    // Static UI remains fully usable when the backend is not running.
  }
}

function bindEvents() {
  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitQuestion(els.input.value);
  });

  els.input.addEventListener("input", () => {
    resizeInput();
    updateAutocomplete(els.input.value);
  });

  els.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitQuestion(els.input.value);
    }
  });

  els.sidebarToggle.addEventListener("click", () => {
    els.sidebar.classList.toggle("collapsed");
  });

  els.newChatButton.addEventListener("click", startNewChat);

  els.clearHistoryButton.addEventListener("click", async () => {
    state.sessions = [];
    state.currentSessionId = null;
    persistSessions();
    renderHistory();
    try {
      await fetchJson("/chat-history", { method: "DELETE" });
    } catch {}
  });

  els.voiceButton.addEventListener("click", startVoiceInput);

  els.attachButton.addEventListener("click", () => {
    addMessage("ai", "Attachment support is ready in the interface. Connect this button to your document ingestion flow when that feature is enabled.");
  });

  els.settingsButton.addEventListener("click", () => {
    addMessage("ai", "Settings are ready for preferences such as theme, voice language, and answer style. Add persistent user preferences when authentication or storage is finalized.");
  });
}

function renderSuggestions(suggestions) {
  els.suggestionGrid.innerHTML = "";
  suggestions.forEach((item) => {
    const button = document.createElement("button");
    button.className = "suggestion-card";
    button.type = "button";
    button.textContent = item.label || item;
    button.addEventListener("click", () => submitQuestion(item.query || item.label || item));
    els.suggestionGrid.appendChild(button);
  });
}

async function submitQuestion(rawQuestion) {
  const question = rawQuestion.trim();
  if (!question) return;

  els.input.value = "";
  resizeInput();
  hideAutocomplete();
  els.welcome.classList.add("hidden");

  addMessage("user", question);
  const typingId = addTypingMessage();

  try {
    const response = await fetchJson("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    removeMessage(typingId);
    addMessage("ai", response.answer, {
      related: response.related_questions,
      navigation: response.navigation_card,
    });
  } catch {
    removeMessage(typingId);
    const related = getLocalRelated(question);
    const navigation = getLocalNavigation(question);
    addMessage("ai", fallbackAnswer(question), { related, navigation });
  }

  saveCurrentSession();
}

function addMessage(role, content, extras = {}) {
  const id = crypto.randomUUID();
  const message = {
    id,
    role,
    content,
    timestamp: new Date().toISOString(),
    ...extras,
  };
  state.messages.push(message);
  renderMessage(message);
  scrollToBottom();
  return id;
}

function addTypingMessage() {
  const id = crypto.randomUUID();
  const wrapper = document.createElement("article");
  wrapper.className = "message ai";
  wrapper.dataset.id = id;
  wrapper.innerHTML = `
    <div class="bubble"><span class="typing"><span></span><span></span><span></span></span></div>
    <time class="timestamp">Thinking</time>
  `;
  els.messages.appendChild(wrapper);
  scrollToBottom();
  return id;
}

function removeMessage(id) {
  const node = els.messages.querySelector(`[data-id="${id}"]`);
  node?.remove();
}

function renderMessage(message) {
  const wrapper = document.createElement("article");
  wrapper.className = `message ${message.role}`;
  wrapper.dataset.id = message.id;

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = renderMarkdown(message.content);

  const time = document.createElement("time");
  time.className = "timestamp";
  time.textContent = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  wrapper.appendChild(bubble);
  wrapper.appendChild(time);

  if (message.navigation) {
    wrapper.appendChild(renderNavigationCard(message.navigation));
  }

  if (message.role === "ai" && message.related?.length) {
    const row = document.createElement("div");
    row.className = "related-row";
    message.related.forEach((question) => {
      const chip = document.createElement("button");
      chip.className = "chip";
      chip.type = "button";
      chip.textContent = question;
      chip.addEventListener("click", () => submitQuestion(question));
      row.appendChild(chip);
    });
    wrapper.appendChild(row);
  }

  els.messages.appendChild(wrapper);
}

function renderNavigationCard(location) {
  const card = document.createElement("div");
  card.className = "map-card";
  card.innerHTML = `
    <div class="map-card-content">
      <h4>${escapeHtml(location.building_name)}</h4>
      <p>${escapeHtml(location.address)}</p>
      <p><strong>Landmark:</strong> ${escapeHtml(location.landmark)}</p>
      <a href="${location.maps_url}" target="_blank" rel="noreferrer">Open Google Maps</a>
    </div>
    <iframe title="${escapeHtml(location.building_name)} map" loading="lazy" src="${location.embed_url}"></iframe>
  `;
  return card;
}

async function updateAutocomplete(value) {
  const query = value.trim();
  if (query.length < 2) {
    hideAutocomplete();
    return;
  }

  let suggestions = [];
  try {
    suggestions = (await fetchJson(`/autocomplete?q=${encodeURIComponent(query)}`)).suggestions;
  } catch {
    suggestions = localAutocomplete(query);
  }

  if (!suggestions.length) {
    hideAutocomplete();
    return;
  }

  els.autocomplete.innerHTML = "";
  suggestions.forEach((suggestion) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = suggestion;
    button.addEventListener("click", () => {
      els.input.value = suggestion;
      hideAutocomplete();
      els.input.focus();
    });
    els.autocomplete.appendChild(button);
  });
  els.autocomplete.classList.add("visible");
}

function hideAutocomplete() {
  els.autocomplete.classList.remove("visible");
}

function startVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    addMessage("ai", "Voice input is not supported in this browser. Try Chrome or Edge for speech-to-text.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.continuous = false;

  els.voiceButton.classList.add("recording");
  recognition.start();

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    els.voiceButton.classList.remove("recording");
    submitQuestion(transcript);
  };
  recognition.onerror = () => els.voiceButton.classList.remove("recording");
  recognition.onend = () => els.voiceButton.classList.remove("recording");
}

function saveCurrentSession() {
  const firstUserMessage = state.messages.find((message) => message.role === "user");
  const title = firstUserMessage?.content?.slice(0, 54) || "New CIEverse chat";

  if (!state.currentSessionId) {
    state.currentSessionId = crypto.randomUUID();
    state.sessions.unshift({
      id: state.currentSessionId,
      title,
      messages: structuredClone(state.messages),
      updatedAt: new Date().toISOString(),
    });
  } else {
    const session = state.sessions.find((item) => item.id === state.currentSessionId);
    if (session) {
      session.title = title;
      session.messages = structuredClone(state.messages);
      session.updatedAt = new Date().toISOString();
    }
  }

  persistSessions();
  renderHistory();
}

function startNewChat() {
  state.currentSessionId = null;
  state.messages = [];
  els.messages.innerHTML = "";
  els.welcome.classList.remove("hidden");
  renderHistory();
}

function openSession(sessionId) {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return;

  state.currentSessionId = sessionId;
  state.messages = structuredClone(session.messages);
  els.messages.innerHTML = "";
  els.welcome.classList.toggle("hidden", state.messages.length > 0);
  state.messages.forEach(renderMessage);
  renderHistory();
  scrollToBottom();
}

function renderHistory() {
  const groups = groupSessions(state.sessions);
  els.historyList.innerHTML = "";

  Object.entries(groups).forEach(([label, sessions]) => {
    const group = document.createElement("section");
    group.className = "history-group";
    group.innerHTML = `<h3>${label}</h3>`;

    if (!sessions.length) {
      const empty = document.createElement("button");
      empty.className = "history-item";
      empty.type = "button";
      empty.textContent = "No chats";
      empty.disabled = true;
      group.appendChild(empty);
    } else {
      sessions.forEach((session) => {
        const button = document.createElement("button");
        button.className = `history-item ${session.id === state.currentSessionId ? "active" : ""}`;
        button.type = "button";
        button.textContent = session.title;
        button.addEventListener("click", () => openSession(session.id));
        group.appendChild(button);
      });
    }

    els.historyList.appendChild(group);
  });
}

function groupSessions(sessions) {
  const groups = {
    Today: [],
    Yesterday: [],
    "Last Week": [],
    "Older Chats": [],
  };
  const now = new Date();

  sessions.forEach((session) => {
    const ageMs = now - new Date(session.updatedAt);
    const ageDays = ageMs / 86400000;
    if (ageDays < 1 && now.getDate() === new Date(session.updatedAt).getDate()) groups.Today.push(session);
    else if (ageDays < 2) groups.Yesterday.push(session);
    else if (ageDays < 8) groups["Last Week"].push(session);
    else groups["Older Chats"].push(session);
  });

  return groups;
}

function persistSessions() {
  localStorage.setItem("cieverse.sessions", JSON.stringify(state.sessions.slice(0, 50)));
}

function resizeInput() {
  els.input.style.height = "auto";
  els.input.style.height = `${Math.min(els.input.scrollHeight, 160)}px`;
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    els.messages.scrollTop = els.messages.scrollHeight;
  });
}

async function fetchJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  if (response.status === 204) return null;
  return response.json();
}

function renderMarkdown(text) {
  const safe = escapeHtml(text);
  return safe
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br />");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function localAutocomplete(query) {
  return [
    "Incubation Process",
    "Incubation Eligibility",
    "Incubation Timeline",
    "Startup Programs",
    "CIE mentors",
    "CIE location",
    "Funding support",
    "Innovation Center",
  ].filter((item) => item.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
}

function getLocalRelated(question) {
  const text = question.toLowerCase();
  if (text.includes("inc")) return ["Incubation Eligibility", "Incubation Timeline", "Startup Programs"];
  if (text.includes("mentor")) return ["Who are the mentors?", "How can founders meet mentors?", "What mentor support is available?"];
  if (text.includes("where") || text.includes("location")) return ["How do I reach the CIE Building?", "Where is parking?", "Where is the Innovation Center?"];
  return ["What programs does CIE run?", "How can I apply to CIE?", "Where is CIE located?"];
}

function getLocalNavigation(question) {
  const text = question.toLowerCase();
  const isLocation = ["where", "located", "location", "reach", "map", "address"].some((word) => text.includes(word));
  if (!isLocation) return null;
  if (!["cie", "library", "hostel", "parking", "auditorium", "innovation"].some((word) => text.includes(word))) return null;

  return {
    building_name: text.includes("library") ? "IIIT Hyderabad Library" : text.includes("hostel") ? "IIIT Hyderabad Hostels" : text.includes("parking") ? "IIIT Hyderabad Parking" : text.includes("auditorium") ? "IIIT Hyderabad Auditorium" : text.includes("innovation") ? "Innovation Center" : "CIE Building",
    address: "IIIT Hyderabad, Gachibowli, Hyderabad, Telangana 500032",
    landmark: "Inside the IIIT Hyderabad campus.",
    maps_url: "https://www.google.com/maps/search/?api=1&query=IIIT%20Hyderabad",
    embed_url: "https://www.google.com/maps?q=IIIT%20Hyderabad&output=embed",
  };
}

function fallbackAnswer(question) {
  if (question.toLowerCase().includes("where")) {
    return "I can help with supported campus locations. Select the Google Maps card below for navigation details.";
  }
  return "The CIEverse interface is ready. Start the FastAPI backend to connect this question to the existing CIE RAG answer flow.";
}