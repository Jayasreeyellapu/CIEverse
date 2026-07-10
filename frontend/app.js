///CIEverse Chatbot Client Application Logic
document.addEventListener('DOMContentLoaded', () => {
    // API Configuration
    const API_BASE = window.location.port === '8000'
        ? window.location.origin
        : 'http://127.0.0.1:8000';
    
    // Application State
    let currentSessionId = null;
    let chatHistory = [];
    let isRecording = false;
    let recognition = null;
    let ttsEnabled = false;
    
    // DOM Elements
    const sidebar = document.getElementById('sidebar');
    const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
    const sidebarReopenBtn = document.getElementById('sidebar-reopen-btn');
    const menuMobileBtn = document.getElementById('menu-mobile-btn');
    const newChatBtn = document.getElementById('new-chat-btn');
    const chatHistoryContainer = document.getElementById('chat-history-container');
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const settingsBtn = document.getElementById('settings-btn');
    
    const chatArea = document.getElementById('chat-area');
    const welcomeScreen = document.getElementById('welcome-screen');
    const suggestedGrid = document.getElementById('suggested-questions-grid');
    const messageLog = document.getElementById('message-log');
    
    const chatInput = document.getElementById('chat-input');
    const attachBtn = document.getElementById('attach-btn');
    const fileInput = document.getElementById('file-input');
    const voiceBtn = document.getElementById('voice-btn');
    const voiceIcon = document.getElementById('voice-icon');
    const sendBtn = document.getElementById('send-btn');
    const autocompleteDropdown = document.getElementById('autocomplete-dropdown');
    
    const recordingIndicator = document.getElementById('recording-indicator');
    const stopRecordingBtn = document.getElementById('stop-recording-btn');
    
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const themeToggle = document.getElementById('theme-toggle');
    const ttsToggle = document.getElementById('tts-toggle');
    const clientUuidElement = document.getElementById('client-uuid');

    // Default Suggested Questions
    const defaultSuggested = [
        { label: "🚀 What is CIE?", query: "What is CIE?" },
        { label: "💡 Startup Programs", query: "What startup programs does CIE offer?" },
        { label: "Where is CIE located", query: "Where is the CIE Building located?" },
        { label: "🏢 Incubation Process", query: "What is the incubation process at CIE?" },
        { label: "👨‍🏫 Mentors", query: "Who are the mentors at CIE?" }
    ];

    // 1. Initializations
    
    function init() {
        // Initialize Lucide Icons
        lucide.createIcons();
        
        // Load settings
        loadSettings();
        
        // Generate/Retrieve Client UUID
        let clientUuid = localStorage.getItem('cieverse_client_uuid');
        if (!clientUuid) {
            clientUuid = 'cie-' + Math.random().toString(36).substring(2, 15) + '-' + Math.random().toString(36).substring(2, 15);
            localStorage.setItem('cieverse_client_uuid', clientUuid);
        }
        clientUuidElement.textContent = clientUuid;
        
        // Load Chat History
        loadChatHistory();
        
        // Render suggested questions
        renderSuggestedQuestions();
        
        // Initialize Speech Recognition
        initSpeechRecognition();
        
        // Setup Event Listeners
        setupEventListeners();
        
        // Start fresh chat
        startNewChat();
    }

     
    // 2. Settings & Themes
    
    
    function loadSettings() {
        const darkTheme = localStorage.getItem('cieverse_dark_theme') === 'true';
        themeToggle.checked = darkTheme;
        if (darkTheme) {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        
        ttsEnabled = localStorage.getItem('cieverse_tts_enabled') === 'true';
        ttsToggle.checked = ttsEnabled;
    }

    function saveSettings() {
        localStorage.setItem('cieverse_dark_theme', themeToggle.checked);
        localStorage.setItem('cieverse_tts_enabled', ttsToggle.checked);
        ttsEnabled = ttsToggle.checked;
        
        if (themeToggle.checked) {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
    }

    // ==========================================================================
    // 3. UI Controls & Sidebar
    // ==========================================================================
    
    function setupEventListeners() {
        // Sidebar Toggles
        toggleSidebarBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
        });
        
        if (sidebarReopenBtn) {
            sidebarReopenBtn.addEventListener('click', () => {
                sidebar.classList.remove('collapsed');
            });
        }
        
        menuMobileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.add('open');
        });
        
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && !sidebar.contains(e.target) && e.target !== menuMobileBtn) {
                sidebar.classList.remove('open');
            }
        });
        
        // New Chat
        newChatBtn.addEventListener('click', startNewChat);
        
        // Clear History
        clearHistoryBtn.addEventListener('click', clearAllHistory);
        
        // Settings Modal
        settingsBtn.addEventListener('click', () => settingsModal.style.display = 'flex');
        closeSettingsBtn.addEventListener('click', () => settingsModal.style.display = 'none');
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) settingsModal.style.display = 'none';
        });
        
        themeToggle.addEventListener('change', saveSettings);
        ttsToggle.addEventListener('change', saveSettings);
        
        // Attach Button
        attachBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', handleFileAttachment);
        
        // Send Actions
        sendBtn.addEventListener('click', submitInput);
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                submitInput();
            }
        });
        
        // Autocomplete search
        chatInput.addEventListener('input', handleAutocomplete);
        
        // Hide autocomplete when clicking elsewhere
        document.addEventListener('click', (e) => {
            if (!chatInput.contains(e.target) && !autocompleteDropdown.contains(e.target)) {
                autocompleteDropdown.style.display = 'none';
            }
        });
        
        // Voice Button
        voiceBtn.addEventListener('click', toggleVoiceRecording);
        stopRecordingBtn.addEventListener('click', cancelVoiceRecording);
    }

    // ==========================================================================
    // 4. Chat History Management (localStorage Grouped)
    // ==========================================================================
    
    function loadChatHistory() {
        const stored = localStorage.getItem('cieverse_chat_history');
        chatHistory = stored ? JSON.parse(stored) : [];
        renderHistorySidebar();
    }

    function saveChatHistory() {
        localStorage.setItem('cieverse_chat_history', JSON.stringify(chatHistory));
        renderHistorySidebar();
    }

    function renderHistorySidebar() {
        chatHistoryContainer.innerHTML = '';
        
        if (chatHistory.length === 0) {
            chatHistoryContainer.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 13px;">No chats yet</div>`;
            return;
        }

        // Grouping chats
        const now = new Date();
        const today = [];
        const yesterday = [];
        const lastWeek = [];
        const older = [];

        chatHistory.forEach(session => {
            const date = new Date(session.updatedAt);
            const diffTime = Math.abs(now - date);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays <= 1) {
                today.push(session);
            } else if (diffDays <= 2) {
                yesterday.push(session);
            } else if (diffDays <= 7) {
                lastWeek.push(session);
            } else {
                older.push(session);
            }
        });

        // Helper to render a group
        const createGroup = (title, items) => {
            if (items.length === 0) return;
            
            const groupDiv = document.createElement('div');
            groupDiv.className = 'chat-history-group';
            
            const header = document.createElement('div');
            header.className = 'group-title';
            header.textContent = title;
            groupDiv.appendChild(header);
            
            items.forEach(session => {
                const btn = document.createElement('button');
                btn.className = `chat-history-item ${session.id === currentSessionId ? 'active' : ''}`;
                btn.innerHTML = `<i data-lucide="message-square"></i><span>${escapeHtml(session.title)}</span>`;
                btn.addEventListener('click', () => {
                    loadChatSession(session.id);
                    if (window.innerWidth <= 768) {
                        sidebar.classList.remove('open');
                    }
                });
                groupDiv.appendChild(btn);
            });
            
            chatHistoryContainer.appendChild(groupDiv);
        };

        createGroup('Today', today);
        createGroup('Yesterday', yesterday);
        createGroup('Last Week', lastWeek);
        createGroup('Older Chats', older);
        
        lucide.createIcons();
    }

    function startNewChat() {
        currentSessionId = null;
        messageLog.innerHTML = '';
        welcomeScreen.style.display = 'flex';
        renderSuggestedQuestions();
        chatInput.value = '';
        autocompleteDropdown.style.display = 'none';
        
        // Remove active class from history items
        document.querySelectorAll('.chat-history-item').forEach(item => {
            item.classList.remove('active');
        });
    }

    function loadChatSession(id) {
        const session = chatHistory.find(s => s.id === id);
        if (!session) return;
        
        currentSessionId = id;
        welcomeScreen.style.display = 'none';
        messageLog.innerHTML = '';
        
        session.messages.forEach(msg => {
            appendMessageBubble(msg.role, msg.content, msg.timestamp, false);
            // If the message has navigation attached, render it
            if (msg.navigation) {
                renderNavigationCard(msg.navigation, false);
            }
            // If message has related questions and it is the last message, render chips
            if (msg.role === 'assistant' && msg.relatedQuestions && session.messages[session.messages.length - 1] === msg) {
                renderRelatedChips(msg.relatedQuestions);
            }
        });
        
        // Mark active sidebar
        renderHistorySidebar();
        autoScroll();
    }

    function clearAllHistory() {
        if (confirm('Are you sure you want to delete all chat history?')) {
            chatHistory = [];
            saveChatHistory();
            startNewChat();
            
            // Call backend to clear memory
            fetch(`${API_BASE}/chat-history`, { method: 'DELETE' }).catch(err => console.log(err));
        }
    }

    // ==========================================================================
    // 5. Suggestions & Autocomplete
    // ==========================================================================
    
    function renderSuggestedQuestions() {
        suggestedGrid.innerHTML = '';
        defaultSuggested.forEach(item => {
            const card = document.createElement('button');
            card.className = 'suggested-card';
            
            // Icon mapping
            let icon = 'help-circle';
            if (item.label.includes('🚀')) icon = 'rocket';
            else if (item.label.includes('💡')) icon = 'lightbulb';
            else if (item.label.includes('Where') || item.label.includes('located')) icon = 'map-pin';
            else if (item.label.includes('🏢')) icon = 'building';
            else if (item.label.includes('👨‍🏫')) icon = 'users';
            
            card.innerHTML = `<i data-lucide="${icon}"></i> <span>${item.label}</span>`;
            card.addEventListener('click', () => {
                sendUserQuery(item.query);
            });
            suggestedGrid.appendChild(card);
        });
        lucide.createIcons();
    }

    async function handleAutocomplete() {
        const query = chatInput.value.trim();
        if (query.length < 2) {
            autocompleteDropdown.style.display = 'none';
            return;
        }

        try {
            const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(query)}`);
            const data = await res.json();
            
            if (data.suggestions && data.suggestions.length > 0) {
                autocompleteDropdown.innerHTML = '';
                data.suggestions.forEach(sug => {
                    const item = document.createElement('button');
                    item.className = 'autocomplete-item';
                    item.innerHTML = `<i data-lucide="search"></i> <span>${escapeHtml(sug)}</span>`;
                    item.addEventListener('click', () => {
                        chatInput.value = sug;
                        autocompleteDropdown.style.display = 'none';
                        submitInput();
                    });
                    autocompleteDropdown.appendChild(item);
                });
                autocompleteDropdown.style.display = 'flex';
                lucide.createIcons();
            } else {
                autocompleteDropdown.style.display = 'none';
            }
        } catch (error) {
            console.error('Autocomplete fetch error:', error);
            autocompleteDropdown.style.display = 'none';
        }
    }

    // ==========================================================================
    // 6. Speech-to-Text Voice Assistant
    // ==========================================================================
    
    function initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || 
                                  window.webkitSpeechRecognition || 
                                  window.mozSpeechRecognition || 
                                  window.msSpeechRecognition || 
                                  window.oSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn('Speech recognition is not supported in this browser.');
            voiceBtn.title = "Voice Search (Not supported in this browser)";
            return;
        }

        try {
            recognition = new SpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = 'en-US';

            recognition.onstart = () => {
                isRecording = true;
                voiceIcon.style.color = 'var(--iiit-red)';
                recordingIndicator.style.display = 'flex';
                chatInput.disabled = true;
            };

            recognition.onend = () => {
                isRecording = false;
                voiceIcon.style.color = 'var(--text-secondary)';
                recordingIndicator.style.display = 'none';
                chatInput.disabled = false;
                chatInput.focus();
            };

            recognition.onresult = (event) => {
                const resultIndex = event.resultIndex;
                const lastResult = event.results[resultIndex];
                if (lastResult.isFinal) {
                    const transcript = lastResult[0].transcript;
                    if (transcript.trim()) {
                        chatInput.value = transcript;
                        // Stop recognition immediately to prevent duplicate triggers
                        try {
                            recognition.stop();
                        } catch(e) {}
                        submitInput();
                    }
                }
            };

            recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                
                // Proper fallback error handling
                if (event.error === 'not-allowed') {
                    alert('Microphone access was denied. Please allow microphone permissions in your browser settings to use voice search.');
                } else if (event.error === 'no-speech') {
                    console.log('No speech was detected.');
                } else if (event.error === 'network') {
                    alert('A network error occurred. Please check your connection and try again.');
                } else if (event.error === 'audio-capture') {
                    alert('No microphone was found or microphone is in use by another application.');
                } else {
                    alert(`Voice input error: ${event.error}. Please try again.`);
                }
                cancelVoiceRecording();
            };
        } catch (e) {
            console.error('Error creating SpeechRecognition instance:', e);
        }
    }

    function toggleVoiceRecording() {
        if (!recognition) {
            alert("Voice search (Speech-to-Text) is not supported in your browser. Please try using a modern browser like Google Chrome, Microsoft Edge, or Apple Safari.");
            return;
        }
        if (isRecording) {
            try {
                recognition.stop();
            } catch (e) {
                console.error("Error stopping recognition:", e);
            }
        } else {
            // Cancel any ongoing TTS speech so the microphone doesn't capture it!
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            try {
                recognition.start();
            } catch (e) {
                console.error("Error starting recognition:", e);
                // Fallback: If it's in a weird state, abort first and retry
                try {
                    recognition.abort();
                    setTimeout(() => {
                        try {
                            recognition.start();
                        } catch (err) {
                            console.error("Retry start failed:", err);
                        }
                    }, 300);
                } catch (abortErr) {
                    console.error("Abort failed:", abortErr);
                }
            }
        }
    }

    function cancelVoiceRecording() {
        if (!recognition) return;
        try {
            recognition.abort();
        } catch (e) {
            console.error("Error aborting recognition:", e);
        }
    }

    // ==========================================================================
    // 7. Attachments Handler
    // ==========================================================================
    
    function handleFileAttachment(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        // Mock premium attachment feedback
        chatInput.value = `[Attached: ${file.name}] ` + chatInput.value;
        chatInput.focus();
        // Clear value so the same file can be uploaded again
        fileInput.value = '';
    }

    // ==========================================================================
    // 8. Chat Submission & API Operations
    // ==========================================================================
    
    function submitInput() {
        const text = chatInput.value.trim();
        if (!text) return;
        
        sendUserQuery(text);
    }

    async function sendUserQuery(query) {
        // Clear suggestions dropdown
        autocompleteDropdown.style.display = 'none';
        chatInput.value = '';
        
        // Hide welcome screen on first query
        if (welcomeScreen.style.display !== 'none') {
            welcomeScreen.style.display = 'none';
        }
        
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        // Append user bubble
        appendMessageBubble('user', query, timestamp, true);
        autoScroll();
        
        // Remove existing related chips from the screen
        document.querySelectorAll('.related-chips-container').forEach(c => c.remove());

        // Create AI Typing / Streaming Bubble
        const aiBubbleId = 'ai-bubble-' + Math.random().toString(36).substring(2, 9);
        const aiWrapper = appendMessageBubble('assistant', '<div class="streaming-dots"><span></span><span></span><span></span></div>', timestamp, true, aiBubbleId);
        autoScroll();

        try {
            // API Post
            const res = await fetch(`${API_BASE}/api/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message: query })
            });

            if (!res.ok) throw new Error('API server returned error');
            const data = await res.json();
            
            // Streaming animation mockup (reveals text word-by-word for high fidelity feel)
            const targetBubble = document.getElementById(aiBubbleId).querySelector('.message-bubble');
            targetBubble.innerHTML = '';
            
            let responseText = data.response;
            let formattedHtml = marked.parse(responseText);
            
            // Animate HTML render
            targetBubble.innerHTML = formattedHtml;
            targetBubble.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
            });
            
            // Speak response if TTS is enabled
            if (ttsEnabled) {
                speakText(responseText);
            }
            
            // Update session messages state
            updateSessionState(query, responseText, timestamp, data.navigation, data.related_questions);
            
            // Render Navigation Assistant if present
            if (data.navigation) {
                renderNavigationCard(data.navigation, true);
            }
            
            // Render related questions chips
            if (data.related_questions && data.related_questions.length > 0) {
                renderRelatedChips(data.related_questions);
            }
            
            autoScroll();

        } catch (error) {
            console.error('Chat error:', error);
            const targetBubble = document.getElementById(aiBubbleId).querySelector('.message-bubble');
            targetBubble.innerHTML = `<span style="color: var(--iiit-red);"><i data-lucide="alert-circle" style="display:inline; width:14px; margin-right:4px;"></i> Connection Error: Could not reach the CIEverse API backend.</span>`;
            lucide.createIcons();
        }
    }

    function appendMessageBubble(role, content, timestamp, isNew = true, wrapperId = null) {
        const wrapper = document.createElement('div');
        wrapper.className = `message-bubble-wrapper ${role === 'user' ? 'user-msg' : 'ai-msg'}`;
        if (wrapperId) wrapper.id = wrapperId;
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = role === 'user' ? 'U' : 'C';
        
        const contentContainer = document.createElement('div');
        contentContainer.className = 'message-content-container';
        
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        
        // If content is HTML structure, don't double parse
        if (content.startsWith('<div class="streaming') || content.startsWith('<span style=')) {
            bubble.innerHTML = content;
        } else if (role === 'assistant') {
            bubble.innerHTML = marked.parse(content);
            bubble.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
            });
        } else {
            bubble.textContent = content;
        }
        
        const meta = document.createElement('span');
        meta.className = 'message-meta';
        meta.textContent = timestamp;
        
        if (role === 'user') {
            contentContainer.appendChild(bubble);
            contentContainer.appendChild(meta);
            wrapper.appendChild(contentContainer);
            wrapper.appendChild(avatar);
        } else {
            contentContainer.appendChild(bubble);
            contentContainer.appendChild(meta);
            wrapper.appendChild(avatar);
            wrapper.appendChild(contentContainer);
        }
        
        messageLog.appendChild(wrapper);
        return wrapper;
    }

    function updateSessionState(userQuery, aiResponse, timestamp, navigation, relatedQuestions) {
        const nowIso = new Date().toISOString();
        
        if (!currentSessionId) {
            // Create new session
            currentSessionId = 'session-' + Math.random().toString(36).substring(2, 11);
            const sessionTitle = userQuery.length > 30 ? userQuery.substring(0, 30) + '...' : userQuery;
            
            const newSession = {
                id: currentSessionId,
                title: sessionTitle,
                createdAt: nowIso,
                updatedAt: nowIso,
                messages: [
                    { role: 'user', content: userQuery, timestamp },
                    { role: 'assistant', content: aiResponse, timestamp, navigation, relatedQuestions }
                ]
            };
            chatHistory.unshift(newSession);
        } else {
            // Append to existing
            const session = chatHistory.find(s => s.id === currentSessionId);
            if (session) {
                session.messages.push({ role: 'user', content: userQuery, timestamp });
                session.messages.push({ role: 'assistant', content: aiResponse, timestamp, navigation, relatedQuestions });
                session.updatedAt = nowIso;
                
                // Move session to top
                chatHistory = chatHistory.filter(s => s.id !== currentSessionId);
                chatHistory.unshift(session);
            }
        }
        
        saveChatHistory();
        
        // Sync history to backend (optional, silent fallback)
        const sessionToSync = chatHistory[0];
        fetch(`${API_BASE}/chat-history`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: sessionToSync.title,
                messages: sessionToSync.messages
            })
        }).catch(err => console.log('Sync err:', err));
    }

    // ==========================================================================
    // 9. Navigation Assistant Leaflet Rendering
    // ==========================================================================
    
    function renderNavigationCard(nav, isNew = true) {
        const card = document.createElement('div');
        card.className = 'navigation-card';
        
        const mapId = 'map-' + Math.random().toString(36).substring(2, 9);
        const mapContainer = document.createElement('div');
        mapContainer.className = 'map-container';
        mapContainer.id = mapId;
        card.appendChild(mapContainer);
        
        const details = document.createElement('div');
        details.className = 'nav-card-details';
        details.innerHTML = `
            <div class="nav-card-title">${escapeHtml(nav.name)}</div>
            <div class="nav-card-detail-item">
                <i data-lucide="map-pin"></i>
                <span><strong>Address:</strong> ${escapeHtml(nav.address)}</span>
            </div>
            <div class="nav-card-detail-item">
                <i data-lucide="info"></i>
                <span><strong>Landmark:</strong> ${escapeHtml(nav.landmark)}</span>
            </div>
            <a href="${nav.maps_url}" target="_blank" class="google-maps-btn" style="text-decoration:none; display:flex;">
                <i data-lucide="navigation"></i>
                <span>Open in Google Maps</span>
            </a>
        `;
        card.appendChild(details);
        messageLog.appendChild(card);
        lucide.createIcons();
        
        // Leaflet Rendering (Deconstruct coordinates)
        setTimeout(() => {
            try {
                const map = L.map(mapId, {
                    zoomControl: false,
                    attributionControl: false
                }).setView(nav.coordinates, 16);
                
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
                
                // Add marker
                L.marker(nav.coordinates).addTo(map)
                    .bindPopup(nav.name)
                    .openPopup();
                
                // Invalidate size to load tiles correctly in flex layout
                map.invalidateSize();
            } catch(e) {
                console.error('Leaflet map load error:', e);
                mapContainer.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted);">Failed to load map canvas</div>`;
            }
        }, 100);
    }

    // ==========================================================================
    // 10. Related Chips Rendering
    // ==========================================================================
    
    function renderRelatedChips(questions) {
        // Remove any previous related chips first
        document.querySelectorAll('.related-chips-container').forEach(c => c.remove());
        
        const container = document.createElement('div');
        container.className = 'related-chips-container';
        
        questions.forEach(q => {
            const chip = document.createElement('button');
            chip.className = 'related-chip';
            chip.textContent = q;
            chip.addEventListener('click', () => {
                sendUserQuery(q);
            });
            container.appendChild(chip);
        });
        
        messageLog.appendChild(container);
    }

    // ==========================================================================
    // 11. TTS & Helpers
    // ==========================================================================
    
    function speakText(text) {
        if (!('speechSynthesis' in window)) return;
        
        // Stop any current speech
        window.speechSynthesis.cancel();
        
        // Clean markdown tags for nicer speech
        const cleanText = text.replace(/[*#`_\-]/g, '').replace(/\[.*\]\(.*\)/g, '');
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        
        window.speechSynthesis.speak(utterance);
    }

    function autoScroll() {
        chatArea.scrollTop = chatArea.scrollHeight;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Trigger Initialization
    init();
});
