/// CIEverse Chatbot & Entrepreneurship Portal Client Logic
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
    let voiceTranscript = '';
    let voicePreviousInput = '';
    let cancelVoiceCapture = false;
    let submitTranscriptOnStop = false;
    let ttsEnabled = false;
    let activeView = 'chat';
    let currentEventFilter = 'upcoming';
    let loadedStartups = [];
    
    // DOM Elements - Sidebar & Chat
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
    const cancelRecordingBtn = document.getElementById('cancel-recording-btn');
    
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const themeToggle = document.getElementById('theme-toggle');
    const ttsToggle = document.getElementById('tts-toggle');
    const clientUuidElement = document.getElementById('client-uuid');

    // DOM Elements - Portal & Views
    const mainViewTitle = document.getElementById('main-view-title');
    const mainViewSubtitle = document.getElementById('main-view-subtitle');
    const profileHeaderBtn = document.getElementById('profile-header-btn');
    const chatSidebarSection = document.getElementById('chat-sidebar-section');
    const chatViewContainer = document.getElementById('chat-view-container');
    
    // View Panel Elements
    const views = {
        chat: chatViewContainer,
        dashboard: document.getElementById('dashboard-panel'),
        explorer: document.getElementById('explorer-panel'),
        programs: document.getElementById('programs-panel'),
        events: document.getElementById('events-panel'),
        resources: document.getElementById('resources-panel'),
        videos: document.getElementById('videos-panel'),
        mentors: document.getElementById('mentors-panel'),
        admin: document.getElementById('admin-panel')
    };

    // Default Suggested Questions
    const defaultSuggested = [
        { label: "🚀 What is CIE?", query: "What is CIE?" },
        { label: "💡 Startup Programs", query: "What startup programs does CIE offer?" },
        { label: "Where is CIE located", query: "Where is the CIE Building located?" },
        { label: "🏢 Incubation Process", query: "What is the incubation process at CIE?" },
        { label: "👨‍🏫 Mentors", query: "Who are the mentors at CIE?" }
    ];

    // ==========================================================================
    // AUTHENTICATED FETCH HELPER
    // ==========================================================================
    async function fetchWithAuth(url, options = {}) {
        const token = localStorage.getItem('cieverse_auth_token');
        options.headers = options.headers || {};
        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }
        return fetch(url, options);
    }

    // ==========================================================================
    // INITIALIZATION & SESSION
    // ==========================================================================
    function init() {
        lucide.createIcons();
        loadSettings();
        
        // Client UUID setup
        let clientUuid = localStorage.getItem('cieverse_client_uuid');
        if (!clientUuid) {
            clientUuid = 'cie-' + Math.random().toString(36).substring(2, 15);
            localStorage.setItem('cieverse_client_uuid', clientUuid);
        }
        if (clientUuidElement) clientUuidElement.textContent = clientUuid;
        
        loadChatHistory();
        renderSuggestedQuestions();
        initSpeechRecognition();
        setupEventListeners();
        checkLoginStatus();
        startNewChat();
    }

    // ==========================================================================
    // SETTINGS & THEMES
    // ==========================================================================
    function loadSettings() {
        const darkTheme = localStorage.getItem('cieverse_dark_theme') === 'true';
        if (themeToggle) themeToggle.checked = darkTheme;
        if (darkTheme) {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        ttsEnabled = localStorage.getItem('cieverse_tts_enabled') === 'true';
        if (ttsToggle) ttsToggle.checked = ttsEnabled;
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
    // ACCOUNT & PROFILE MANAGEMENT
    // ==========================================================================
    async function checkLoginStatus() {
        const token = localStorage.getItem('cieverse_auth_token');
        const settingsAdminBtn = document.getElementById('settings-admin-btn');
        const settingsLogoutBtn = document.getElementById('settings-admin-logout');
        
        if (!token) {
            if (settingsAdminBtn) settingsAdminBtn.querySelector('span').textContent = 'Admin Login';
            if (settingsLogoutBtn) settingsLogoutBtn.style.display = 'none';
            lucide.createIcons();
            return;
        }
        try {
            const res = await fetchWithAuth(`${API_BASE}/api/auth/me`);
            if (res.ok) {
                const user = await res.json();
                if (user.role === 'admin' || user.role === 'superadmin' || user.role === 'manager') {
                    if (settingsAdminBtn) settingsAdminBtn.querySelector('span').textContent = 'Admin Panel';
                    if (settingsLogoutBtn) settingsLogoutBtn.style.display = 'flex';
                } else {
                    localStorage.removeItem('cieverse_auth_token');
                    if (settingsAdminBtn) settingsAdminBtn.querySelector('span').textContent = 'Admin Login';
                    if (settingsLogoutBtn) settingsLogoutBtn.style.display = 'none';
                }
            } else {
                localStorage.removeItem('cieverse_auth_token');
                if (settingsAdminBtn) settingsAdminBtn.querySelector('span').textContent = 'Admin Login';
                if (settingsLogoutBtn) settingsLogoutBtn.style.display = 'none';
            }
        } catch (e) {
            console.error('Me error:', e);
            if (settingsAdminBtn) settingsAdminBtn.querySelector('span').textContent = 'Admin Login';
            if (settingsLogoutBtn) settingsLogoutBtn.style.display = 'none';
        }
        lucide.createIcons();
    }

    function handleLogout() {
        localStorage.removeItem('cieverse_auth_token');
        showToast('Logged out successfully.');
        checkLoginStatus();
        switchView('chat');
    }

    // ==========================================================================
    // VIEW ROUTING
    // ==========================================================================
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const viewName = item.getAttribute('data-view');
            switchView(viewName);
        });
    });

    function switchView(viewName) {
        activeView = viewName;
        
        // Update nav UI active class
        navItems.forEach(btn => {
            if (btn.getAttribute('data-view') === viewName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Hide all views, show active
        Object.keys(views).forEach(k => {
            if (views[k]) {
                views[k].style.display = (k === viewName) ? 'flex' : 'none';
            }
        });
        
        // Sidebar Chat History visibility
        if (viewName === 'chat') {
            chatSidebarSection.style.display = 'block';
            mainViewTitle.textContent = "CIEverse";
            mainViewSubtitle.textContent = "Ask Anything About CIE, Get Instant Answers";
        } else {
            chatSidebarSection.style.display = 'none';
            // Setup title & trigger loading functions
            const displayNames = {
                dashboard: "Personal Dashboard",
                explorer: "Startup Explorer Directory",
                programs: "Featured Incubation Programs",
                events: "CIE Events Board",
                resources: "Incubation Resources Hub",
                videos: "CIE YouTube Playlist",
                mentors: "Mentors Bench Directory",
                admin: "Admin Command Center"
            };
            const subtitles = {
                dashboard: "Manage your registered events, bookmarked startups, and recommended pathways",
                explorer: "Search and filter through 27+ portfolio startups incubated at IIIT Hyderabad",
                programs: "Avishkar, OJAS, Lab32 and specialized entrepreneurship cohorts",
                events: "Register and participate in upcoming tech meetups, hackathons, and cafe sessions",
                resources: "Download templates, business canvases, sector dockets, and policies",
                videos: "Watch official CIE videos, talks, pitches, and program overviews",
                mentors: "Weekly rotated bench of CIE's resident and guest industry mentors",
                admin: "Single source of truth management dashboard for CIE portal entities"
            };
            mainViewTitle.textContent = displayNames[viewName] || "CIEverse Portal";
            mainViewSubtitle.textContent = subtitles[viewName] || "";
            
            triggerViewLoad(viewName);
        }
        
        // Mobile sidebar close
        if (window.innerWidth <= 768) {
            sidebar.classList.remove('open');
        }
        lucide.createIcons();
    }

    function triggerViewLoad(viewName) {
        if (viewName === 'dashboard') loadDashboard();
        else if (viewName === 'explorer') loadExplorer();
        else if (viewName === 'programs') loadPrograms();
        else if (viewName === 'events') loadEvents();
        else if (viewName === 'resources') loadResources();
        else if (viewName === 'videos') loadVideos();
        else if (viewName === 'mentors') loadMentors();
        else if (viewName === 'admin') loadAdmin();
    }

    // ==========================================================================
    // STUDENT DASHBOARD CONTROLLER
    // ==========================================================================
    async function loadDashboard() {
        const content = document.getElementById('dashboard-spotlight-content');
        
        // Load Spotlight
        try {
            const res = await fetch(`${API_BASE}/api/startups/spotlight`);
            if (res.ok) {
                const s = await res.json();
                content.innerHTML = `
                    <img src="${s.logo || 'iiit_cie_logo.png'}" alt="${s.name}" class="spotlight-logo">
                    <div class="spotlight-details">
                        <span class="spotlight-domain">${s.domain}</span>
                        <h4>${s.name}</h4>
                        <p style="font-size:13px; color:var(--text-secondary); line-height:1.4; margin-bottom:10px;">${s.description}</p>
                        <div style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
                            <strong>Founder:</strong> ${s.founder} | <strong>Program:</strong> ${s.program_name || 'N/A'}
                        </div>
                        <button class="btn-primary" onclick="viewStartupDetails('${s.id}')">View Startup Profile</button>
                    </div>
                `;
            } else {
                content.innerHTML = `<p>No spotlight startup available for today.</p>`;
            }
        } catch (e) {
            content.innerHTML = `<p>Error loading spotlight card.</p>`;
        }

        // Fetch User Dashboard Data (Bookmarked startups, registered events, etc.)
        const token = localStorage.getItem('cieverse_auth_token');
        const bList = document.getElementById('dash-bookmarks-list');
        const dList = document.getElementById('dash-downloads-list');
        const rList = document.getElementById('dash-registrations-list');
        const pList = document.getElementById('dash-programs-list');
        
        if (!token) {
            bList.innerHTML = `<p style="color:var(--text-muted); font-size:13px; text-align:center; padding:10px 0;">Please <a href="#" onclick="showAuthModal(); return false;" style="color:var(--iiit-blue); font-weight:600;">Login</a> to view bookmarks.</p>`;
            dList.innerHTML = `<p style="color:var(--text-muted); font-size:13px; text-align:center; padding:10px 0;">Please <a href="#" onclick="showAuthModal(); return false;" style="color:var(--iiit-blue); font-weight:600;">Login</a> to view download records.</p>`;
            rList.innerHTML = `<p style="color:var(--text-muted); font-size:13px; text-align:center; padding:10px 0;">Please <a href="#" onclick="showAuthModal(); return false;" style="color:var(--iiit-blue); font-weight:600;">Login</a> to view registered events.</p>`;
            
            // Programs public list
            const res = await fetch(`${API_BASE}/api/programs`);
            const progs = await res.json();
            pList.innerHTML = '';
            progs.slice(0, 2).forEach(p => {
                const div = document.createElement('div');
                div.className = 'list-item-row';
                div.innerHTML = `
                    <div class="item-main-info">
                        <div class="item-icon-box"><i data-lucide="sparkles"></i></div>
                        <div class="item-text">
                            <h5>${p.name}</h5>
                            <span>${p.description.substring(0, 50)}...</span>
                        </div>
                    </div>
                `;
                pList.appendChild(div);
            });
            lucide.createIcons();
            return;
        }

        try {
            const res = await fetchWithAuth(`${API_BASE}/api/student/dashboard`);
            if (res.ok) {
                const dash = await res.json();
                
                // Bookmarks
                bList.innerHTML = '';
                if (dash.bookmarked_startups.length === 0) {
                    bList.innerHTML = `<p style="color:var(--text-muted); font-size:13px;">No bookmarked startups.</p>`;
                } else {
                    dash.bookmarked_startups.forEach(s => {
                        const item = document.createElement('div');
                        item.className = 'list-item-row';
                        item.innerHTML = `
                            <div class="item-main-info" onclick="viewStartupDetails('${s.id}')" style="cursor:pointer;">
                                <img src="${s.logo || 'iiit_cie_logo.png'}" style="width:32px; height:32px; border-radius:4px; object-fit:cover;">
                                <div class="item-text">
                                    <h5>${s.name}</h5>
                                    <span>${s.domain}</span>
                                </div>
                            </div>
                            <button class="btn-icon delete" onclick="toggleBookmark('${s.id}')"><i data-lucide="trash-2"></i></button>
                        `;
                        bList.appendChild(item);
                    });
                }

                // Downloads
                dList.innerHTML = '';
                if (dash.downloaded_files.length === 0) {
                    dList.innerHTML = `<p style="color:var(--text-muted); font-size:13px;">No downloaded resources yet.</p>`;
                } else {
                    dash.downloaded_files.forEach(r => {
                        const item = document.createElement('div');
                        item.className = 'list-item-row';
                        item.innerHTML = `
                            <div class="item-main-info">
                                <div class="item-icon-box"><i data-lucide="file-text"></i></div>
                                <div class="item-text">
                                    <h5>${r.title}</h5>
                                    <span>${r.category}</span>
                                </div>
                            </div>
                            <a href="${r.file_path}" target="_blank" class="btn-icon"><i data-lucide="download"></i></a>
                        `;
                        dList.appendChild(item);
                    });
                }

                // Registrations
                rList.innerHTML = '';
                if (dash.registered_events.length === 0) {
                    rList.innerHTML = `<p style="color:var(--text-muted); font-size:13px;">No registered events.</p>`;
                } else {
                    dash.registered_events.forEach(e => {
                        const item = document.createElement('div');
                        item.className = 'list-item-row';
                        item.innerHTML = `
                            <div class="item-main-info">
                                <div class="item-icon-box" style="background:rgba(76, 175, 80, 0.1); color:#4CAF50;"><i data-lucide="calendar"></i></div>
                                <div class="item-text">
                                    <h5>${e.title}</h5>
                                    <span>${e.date} | ${e.venue}</span>
                                </div>
                            </div>
                        `;
                        rList.appendChild(item);
                    });
                }

                // Recommendations
                pList.innerHTML = '';
                if (dash.recommended_programs.length === 0) {
                    pList.innerHTML = `<p style="color:var(--text-muted); font-size:13px;">No matching program recommendations.</p>`;
                } else {
                    dash.recommended_programs.forEach(p => {
                        const item = document.createElement('div');
                        item.className = 'list-item-row';
                        item.style.cursor = 'pointer';
                        item.addEventListener('click', () => viewProgramDetails(p.id));
                        item.innerHTML = `
                            <div class="item-main-info">
                                <div class="item-icon-box"><i data-lucide="sparkles"></i></div>
                                <div class="item-text">
                                    <h5>${p.name}</h5>
                                    <span>${p.description.substring(0, 50)}...</span>
                                </div>
                            </div>
                        `;
                        pList.appendChild(item);
                    });
                }
                
                lucide.createIcons();
            }
        } catch (e) {
            console.error('Dash load error:', e);
        }
    }

    // Toggle Bookmarking helper
    window.toggleBookmark = async function(id) {
        const token = localStorage.getItem('cieverse_auth_token');
        if (!token) {
            showAuthModal();
            return;
        }
        try {
            const res = await fetchWithAuth(`${API_BASE}/api/startups/${id}/bookmark`, { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                showToast(data.status === 'bookmarked' ? 'Startup bookmarked!' : 'Bookmark removed.');
                
                // Refresh active directory/dashboards
                if (activeView === 'dashboard') loadDashboard();
                if (activeView === 'explorer') loadExplorer();
            } else {
                alert('Could not toggle bookmark');
            }
        } catch (err) {
            console.error(err);
        }
    };

    // ==========================================================================
    // STARTUP EXPLORER DIRECTORY
    // ==========================================================================
    const expSearchInput = document.getElementById('explorer-search-input');
    const filterDomain = document.getElementById('filter-domain');
    const filterFunding = document.getElementById('filter-funding');
    const filterProgram = document.getElementById('filter-program');
    const sortStartups = document.getElementById('sort-startups');
    
    // Bind search and filter events
    expSearchInput.addEventListener('keyup', renderExplorerGrid);
    filterDomain.addEventListener('change', renderExplorerGrid);
    filterFunding.addEventListener('change', renderExplorerGrid);
    filterProgram.addEventListener('change', renderExplorerGrid);
    sortStartups.addEventListener('change', renderExplorerGrid);

    async function loadExplorer() {
        // Load Programs dropdown first
        try {
            const res = await fetch(`${API_BASE}/api/programs`);
            const progs = await res.json();
            filterProgram.innerHTML = '<option value="">All Programs</option>';
            progs.forEach(p => {
                filterProgram.innerHTML += `<option value="${p.id}">${p.name}</option>`;
            });
        } catch (e) {}

        // Load Startups
        try {
            const res = await fetch(`${API_BASE}/api/startups`);
            if (res.ok) {
                loadedStartups = await res.json();
                renderExplorerGrid();
            }
        } catch (e) {
            console.error('Explorer load error:', e);
        }
    }

    async function renderExplorerGrid() {
        const q = expSearchInput.value.toLowerCase().trim();
        const domain = filterDomain.value;
        const funding = filterFunding.value;
        const programId = filterProgram.value;
        const sortBy = sortStartups.value;
        
        let filtered = [...loadedStartups];
        
        // Search
        if (q) {
            filtered = filtered.filter(s => 
                s.name.toLowerCase().includes(q) || 
                s.description.toLowerCase().includes(q) ||
                s.founder.toLowerCase().includes(q) ||
                s.tags.some(t => t.toLowerCase().includes(q))
            );
        }
        
        // Domain Filter
        if (domain) {
            // Match substring or direct domain
            filtered = filtered.filter(s => s.domain.toLowerCase().includes(domain.toLowerCase().split(' / ')[0].toLowerCase()));
        }
        
        // Funding Filter
        if (funding) {
            filtered = filtered.filter(s => s.funding_stage === funding);
        }
        
        // Program Filter
        if (programId) {
            // Need to filter on backend program id mapping
            // But we can filter by matched program name in loaded data
            const prog = Array.from(filterProgram.options).find(opt => opt.value === programId);
            if (prog) {
                filtered = filtered.filter(s => s.program_name === prog.text);
            }
        }
        
        // Sorting
        if (sortBy === 'year') {
            filtered.sort((a, b) => (b.year || 0) - (a.year || 0));
        } else {
            filtered.sort((a, b) => a.name.localeCompare(b.name));
        }

        // Render Startups Grid
        const grid = document.getElementById('startup-explorer-grid');
        grid.innerHTML = '';
        
        if (filtered.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1; padding:40px; text-align:center; color:var(--text-muted);">No startups match the search criteria.</div>`;
            return;
        }

        // Get student bookmarks to show highlighted bookmark badge
        let bookmarkedIds = [];
        const token = localStorage.getItem('cieverse_auth_token');
        if (token) {
            try {
                const res = await fetchWithAuth(`${API_BASE}/api/student/dashboard`);
                if (res.ok) {
                    const data = await res.json();
                    bookmarkedIds = data.bookmarked_startups.map(s => s.id);
                }
            } catch(e) {}
        }

        filtered.forEach(s => {
            const card = document.createElement('div');
            card.className = 'startup-card';
            
            const isBookmarked = bookmarkedIds.includes(s.id);
            
            card.innerHTML = `
                <div class="startup-card-top">
                    <img src="${s.logo || 'iiit_cie_logo.png'}" alt="${s.name}" class="startup-card-logo">
                    <div class="startup-card-info">
                        <h4>${s.name}</h4>
                        <span>${s.domain}</span>
                    </div>
                </div>
                <p class="startup-card-desc">${s.description}</p>
                <div class="startup-card-tags">
                    ${s.tags.slice(0, 3).map(t => `<span class="card-tag">${t}</span>`).join('')}
                </div>
                <div class="startup-card-bottom">
                    <button class="btn-primary" onclick="viewStartupDetails('${s.id}')" style="padding:6px 12px; font-size:12px;">View Profile</button>
                    <button class="card-bookmark-btn ${isBookmarked ? 'active' : ''}" onclick="toggleBookmark('${s.id}')">
                        <i data-lucide="bookmark" ${isBookmarked ? 'fill="currentColor"' : ''}></i>
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });
        lucide.createIcons();
    }

    // Open Startup Detail Modal
    window.viewStartupDetails = async function(id) {
        try {
            const res = await fetch(`${API_BASE}/api/startups/${id}`);
            if (res.ok) {
                const s = await res.json();
                const body = document.getElementById('startup-modal-body');
                
                body.innerHTML = `
                    <div style="display:flex; gap:20px; align-items:center; margin-bottom:20px;">
                        <img src="${s.logo || 'iiit_cie_logo.png'}" style="width:80px; height:80px; border-radius:8px; object-fit:cover; border:1px solid var(--border-color); background:white;">
                        <div>
                            <h2 style="font-size:22px; font-weight:700;">${s.name}</h2>
                            <p style="color:var(--iiit-accent); font-weight:600; font-size:14px; margin-top:2px;">${s.domain}</p>
                        </div>
                    </div>
                    <div style="font-size:14px; line-height:1.6; color:var(--text-secondary); margin-bottom:20px;">
                        ${s.description}
                    </div>
                    <div class="program-meta-list" style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:20px;">
                        <div><strong>Founder:</strong> ${s.founder}</div>
                        <div><strong>Incubation Program:</strong> ${s.program_name || 'N/A'}</div>
                        <div><strong>Funding Stage:</strong> ${s.funding_stage || 'Bootstrapped'}</div>
                        <div><strong>Investment Raised:</strong> ${s.investment || 'N/A'}</div>
                        <div><strong>Year Founded:</strong> ${s.year || 'N/A'}</div>
                        <div><strong>Website:</strong> <a href="${s.website}" target="_blank" style="color:var(--iiit-blue);">${s.website || 'N/A'}</a></div>
                    </div>
                    
                    <!-- Related Resources -->
                    ${s.resources.length > 0 ? `
                        <div style="margin-top:20px;">
                            <h4 style="font-size:15px; margin-bottom:8px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">Related Documents</h4>
                            <div style="display:flex; flex-direction:column; gap:8px;">
                                ${s.resources.map(r => `
                                    <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg-tertiary); padding:8px 12px; border-radius:6px;">
                                        <span style="font-size:13px; font-weight:500;">${r.title}</span>
                                        <a href="${r.file_path}" target="_blank" style="font-size:12px; color:var(--iiit-blue); text-decoration:none;"><i data-lucide="download" style="width:14px; display:inline-block; vertical-align:middle; margin-right:4px;"></i>Download</a>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Related Videos -->
                    ${s.videos.length > 0 ? `
                        <div style="margin-top:20px;">
                            <h4 style="font-size:15px; margin-bottom:8px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">Video Library</h4>
                            <div style="display:flex; flex-direction:column; gap:8px;">
                                ${s.videos.map(v => `
                                    <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg-tertiary); padding:8px 12px; border-radius:6px;">
                                        <span style="font-size:13px; font-weight:500;">${v.title}</span>
                                        <a href="${v.youtube_url}" target="_blank" style="font-size:12px; color:var(--iiit-red); text-decoration:none;"><i data-lucide="youtube" style="width:14px; display:inline-block; vertical-align:middle; margin-right:4px;"></i>Watch Now</a>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Related Startups -->
                    ${s.related_startups.length > 0 ? `
                        <div style="margin-top:20px;">
                            <h4 style="font-size:15px; margin-bottom:8px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">Related Startups</h4>
                            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:10px;">
                                ${s.related_startups.map(r => `
                                    <div onclick="viewStartupDetails('${r.id}')" style="cursor:pointer; display:flex; align-items:center; gap:10px; background:var(--bg-tertiary); padding:10px; border-radius:8px;">
                                        <img src="${r.logo || 'iiit_cie_logo.png'}" style="width:30px; height:30px; border-radius:4px; object-fit:cover;">
                                        <div style="overflow:hidden;">
                                            <div style="font-size:12px; font-weight:600; text-overflow:ellipsis; white-space:nowrap; overflow:hidden;">${r.name}</div>
                                            <div style="font-size:10px; color:var(--text-muted);">${r.domain.split(' / ')[0]}</div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                `;
                showModal('startup-modal');
                lucide.createIcons();
            }
        } catch (e) {
            console.error(e);
        }
    };

    // ==========================================================================
    // PROGRAMS BOARD PANEL
    // ==========================================================================
    async function loadPrograms() {
        const grid = document.getElementById('programs-board-grid');
        grid.innerHTML = '<p>Loading incubation programs...</p>';
        
        try {
            const res = await fetch(`${API_BASE}/api/programs`);
            if (res.ok) {
                const progs = await res.json();
                grid.innerHTML = '';
                progs.forEach(p => {
                    const card = document.createElement('div');
                    card.className = `program-card ${p.is_featured ? 'featured' : ''}`;
                    card.innerHTML = `
                        <h3>${p.name}</h3>
                        <p>${p.description}</p>
                        <div class="program-meta-list">
                            <div><strong>Eligibility:</strong> ${p.eligibility || 'Open domain'}</div>
                            <div><strong>Timeline:</strong> ${p.timeline || 'Cohort based'}</div>
                        </div>
                        <div style="display:flex; gap:10px; margin-top:auto;">
                            <button class="btn-primary" onclick="viewProgramDetails('${p.id}')" style="flex:1;">Learn More</button>
                            ${p.application ? `<a href="${p.application}" target="_blank" class="btn-primary" style="flex:1; text-align:center; text-decoration:none; background:#4CAF50;">Apply Now</a>` : ''}
                        </div>
                    `;
                    grid.appendChild(card);
                });
                lucide.createIcons();
            }
        } catch (e) {
            grid.innerHTML = '<p>Error loading incubation programs.</p>';
        }
    }

    // Open Program Details Modal
    window.viewProgramDetails = async function(id) {
        try {
            const res = await fetch(`${API_BASE}/api/programs/${id}`);
            if (res.ok) {
                const p = await res.json();
                const title = document.getElementById('program-modal-title');
                const body = document.getElementById('program-modal-body');
                
                title.textContent = p.name;
                body.innerHTML = `
                    <div style="font-size:14px; line-height:1.6; color:var(--text-secondary); margin-bottom:20px;">
                        ${p.description}
                    </div>
                    <div class="program-meta-list" style="margin-bottom:20px;">
                        <div style="margin-bottom:6px;"><strong>Eligibility Criteria:</strong> ${p.eligibility || 'N/A'}</div>
                        <div><strong>Application Process:</strong> ${p.timeline || 'N/A'}</div>
                    </div>
                    
                    <!-- Program FAQs -->
                    ${p.faqs && p.faqs.length > 0 ? `
                        <div style="margin-top:20px;">
                            <h4 style="font-size:15px; margin-bottom:12px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">Frequently Asked Questions</h4>
                            <div style="display:flex; flex-direction:column; gap:12px;">
                                ${p.faqs.map(faq => `
                                    <div>
                                        <div style="font-size:13px; font-weight:700; color:var(--text-primary);"><i data-lucide="help-circle" style="width:14px; display:inline-block; vertical-align:middle; margin-right:4px;"></i>${faq.q}</div>
                                        <div style="font-size:13px; color:var(--text-secondary); margin-top:4px; padding-left:18px;">${faq.a}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                    
                    <!-- Program Startups -->
                    ${p.startups.length > 0 ? `
                        <div style="margin-top:20px;">
                            <h4 style="font-size:15px; margin-bottom:12px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">Portfolio Cohort</h4>
                            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:10px;">
                                ${p.startups.map(s => `
                                    <div onclick="closeModal('program-modal'); viewStartupDetails('${s.id}')" style="cursor:pointer; display:flex; align-items:center; gap:10px; background:var(--bg-tertiary); padding:10px; border-radius:8px;">
                                        <img src="${s.logo || 'iiit_cie_logo.png'}" style="width:30px; height:30px; border-radius:4px; object-fit:cover;">
                                        <div style="overflow:hidden;">
                                            <div style="font-size:12px; font-weight:600; text-overflow:ellipsis; white-space:nowrap; overflow:hidden;">${s.name}</div>
                                            <div style="font-size:10px; color:var(--text-muted);">${s.domain.split(' / ')[0]}</div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                `;
                showModal('program-modal');
                lucide.createIcons();
            }
        } catch (e) {
            console.error(e);
        }
    };

    // ==========================================================================
    // EVENTS BOARD PANEL
    // ==========================================================================
    const btnUpcoming = document.getElementById('btn-events-upcoming');
    const btnPast = document.getElementById('btn-events-past');
    
    if (btnUpcoming) {
        btnUpcoming.addEventListener('click', () => {
            btnUpcoming.classList.add('active');
            btnPast.classList.remove('active');
            currentEventFilter = 'upcoming';
            loadEvents();
        });
    }
    if (btnPast) {
        btnPast.addEventListener('click', () => {
            btnPast.classList.add('active');
            btnUpcoming.classList.remove('active');
            currentEventFilter = 'past';
            loadEvents();
        });
    }

    async function loadEvents() {
        const list = document.getElementById('events-board-list');
        list.innerHTML = '<p>Loading events...</p>';
        
        try {
            const res = await fetch(`${API_BASE}/api/events?status_filter=${currentEventFilter}`);
            if (res.ok) {
                const events = await res.json();
                list.innerHTML = '';
                
                if (events.length === 0) {
                    list.innerHTML = `<p style="padding:40px; text-align:center; color:var(--text-muted);">No events found in this category.</p>`;
                    return;
                }
                
                events.forEach(e => {
                    const card = document.createElement('div');
                    card.className = 'event-card';
                    card.innerHTML = `
                        <img src="${e.banner}" alt="${e.title}" class="event-banner">
                        <div class="event-details">
                            <span class="event-badge ${e.status}">${e.status}</span>
                            <h3 style="font-size:18px; font-weight:700;">${e.title}</h3>
                            <div class="event-meta-info">
                                <span><i data-lucide="calendar"></i>${e.date}</span>
                                ${e.time ? `<span><i data-lucide="clock"></i>${e.time}</span>` : ''}
                                <span><i data-lucide="map-pin"></i>${e.venue}</span>
                            </div>
                            <p class="event-description">${e.description}</p>
                            
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto;">
                                <div class="startup-card-tags">
                                    ${e.tags.map(t => `<span class="card-tag">${t}</span>`).join('')}
                                </div>
                                ${e.status === 'upcoming' ? `
                                    <button class="btn-primary" onclick="openEventRegisterModal('${e.id}')">Register Now</button>
                                ` : `
                                    <button class="sidebar-action-btn" style="border:1px solid var(--border-color); cursor:default;">Passed</button>
                                `}
                            </div>
                        </div>
                    `;
                    list.appendChild(card);
                });
                lucide.createIcons();
            }
        } catch (e) {
            list.innerHTML = '<p>Error loading events.</p>';
        }
    }

    // Open Event Registration Modal
    window.openEventRegisterModal = function(id) {
        document.getElementById('reg-event-id').value = id;
        
        // Prefill if logged in
        const token = localStorage.getItem('cieverse_auth_token');
        if (token) {
            fetchWithAuth(`${API_BASE}/api/auth/me`)
            .then(res => res.json())
            .then(user => {
                document.getElementById('reg-name').value = user.name || '';
                document.getElementById('reg-email').value = user.email || '';
                document.getElementById('reg-dept').value = user.department || '';
                document.getElementById('reg-year').value = user.year || '1st Year';
            });
        }
        
        showModal('event-reg-modal');
    };

    // Handle Event Registration Submit
    const eventRegForm = document.getElementById('event-reg-form');
    eventRegForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('reg-event-id').value;
        const payload = {
            name: document.getElementById('reg-name').value,
            email: document.getElementById('reg-email').value,
            phone: document.getElementById('reg-phone').value,
            department: document.getElementById('reg-dept').value,
            year: document.getElementById('reg-year').value,
            interest: document.getElementById('reg-interest').value
        };
        
        try {
            const res = await fetch(`${API_BASE}/api/events/${id}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                closeModal('event-reg-modal');
                showToast('Registration successful! Check dashboard.');
                eventRegForm.reset();
            } else {
                const err = await res.json();
                alert(err.detail || 'Registration failed');
            }
        } catch (err) {
            console.error(err);
        }
    });

    // ==========================================================================
    // RESOURCES HUB PANEL
    // ==========================================================================
    const resourceSearchInput = document.getElementById('resource-search-input');
    if (resourceSearchInput) {
        resourceSearchInput.addEventListener('keyup', loadResources);
    }

    async function loadResources() {
        const grid = document.getElementById('resources-hub-grid');
        const q = resourceSearchInput ? resourceSearchInput.value.trim() : '';
        grid.innerHTML = '<p>Loading resources...</p>';
        
        try {
            const url = q ? `${API_BASE}/api/resources?q=${encodeURIComponent(q)}` : `${API_BASE}/api/resources`;
            const res = await fetch(url);
            if (res.ok) {
                const resources = await res.json();
                grid.innerHTML = '';
                
                if (resources.length === 0) {
                    grid.innerHTML = `<p style="padding:40px; text-align:center; color:var(--text-muted); grid-column:1/-1;">No resources found.</p>`;
                    return;
                }
                
                resources.forEach(r => {
                    const card = document.createElement('div');
                    card.className = 'resource-card';
                    card.innerHTML = `
                        <img src="${r.thumbnail_url}" alt="${r.title}" class="resource-thumb">
                        <div class="resource-info">
                            <span class="resource-cat">${r.category}</span>
                            <h4>${r.title}</h4>
                            <p>${r.description || ''}</p>
                            
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto; border-top:1px solid var(--border-color); padding-top:10px;">
                                <span style="font-size:12px; color:var(--text-muted);"><i data-lucide="download-cloud" style="width:12px; display:inline-block; margin-right:4px;"></i>${r.downloads} downloads</span>
                                <a href="${r.file_path}" target="_blank" onclick="downloadResource('${r.id}')" class="btn-primary" style="padding:6px 12px; font-size:12px; text-decoration:none; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="download" style="width:12px;"></i>Download</a>
                            </div>
                        </div>
                    `;
                    grid.appendChild(card);
                });
                lucide.createIcons();
            }
        } catch (e) {
            grid.innerHTML = '<p>Error loading resources.</p>';
        }
    }

    window.downloadResource = async function(id) {
        try {
            // Track download silently on backend
            await fetch(`${API_BASE}/api/resources/${id}/download`, { method: 'POST' });
        } catch(e) {}
    };

    // ==========================================================================
    // YOUTUBE VIDEO LIBRARY PANEL
    // ==========================================================================
    async function loadVideos() {
        const grid = document.getElementById('videos-hub-grid');
        grid.innerHTML = '<p>Loading YouTube videos...</p>';
        
        try {
            const res = await fetch(`${API_BASE}/api/youtube`);
            if (res.ok) {
                const videos = await res.json();
                grid.innerHTML = '';
                
                videos.forEach(v => {
                    const card = document.createElement('div');
                    card.className = 'resource-card';
                    card.innerHTML = `
                        <img src="${v.thumbnail_url}" alt="${v.title}" class="resource-thumb">
                        <div class="resource-info">
                            <span class="resource-cat" style="color:var(--iiit-red);"><i data-lucide="video" style="width:12px; display:inline-block; margin-right:4px; vertical-align:middle;"></i>${v.category}</span>
                            <h4>${v.title}</h4>
                            <p>${v.description || ''}</p>
                            <div style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">
                                <strong>Duration:</strong> ${v.duration} | <strong>Speaker:</strong> ${v.speaker || 'N/A'}
                            </div>
                            
                            <a href="${v.youtube_url}" target="_blank" class="btn-primary" style="margin-top:auto; text-decoration:none; text-align:center; display:flex; align-items:center; justify-content:center; gap:8px; background:var(--iiit-red);"><i data-lucide="youtube"></i>Watch Now</a>
                        </div>
                    `;
                    grid.appendChild(card);
                });
                lucide.createIcons();
            }
        } catch (e) {
            grid.innerHTML = '<p>Error loading videos.</p>';
        }
    }

    // ==========================================================================
    // MENTORS BOARD PANEL
    // ==========================================================================
    async function loadMentors() {
        const grid = document.getElementById('mentors-board-grid');
        grid.innerHTML = '<p>Loading resident mentors...</p>';
        
        try {
            const res = await fetch(`${API_BASE}/api/mentors`);
            if (res.ok) {
                const mentors = await res.json();
                grid.innerHTML = '';
                
                mentors.forEach(m => {
                    const card = document.createElement('div');
                    card.className = 'startup-card';
                    if (m.is_featured_this_week) {
                        card.style.border = '1.5px solid var(--iiit-accent)';
                        card.style.background = 'linear-gradient(135deg, var(--bg-secondary), rgba(var(--iiit-accent-rgb),0.02))';
                    }
                    
                    card.innerHTML = `
                        <div class="startup-card-top">
                            <img src="${m.photo}" alt="${m.name}" class="startup-card-logo" style="border-radius:50%; width:60px; height:60px;">
                            <div class="startup-card-info">
                                <h4 style="font-size:15px;">${m.name}</h4>
                                <span style="font-size:11px; display:block;">${m.designation}</span>
                                <span style="font-size:10px; color:var(--text-muted);"><i data-lucide="briefcase" style="width:10px; display:inline-block; margin-right:4px;"></i>${m.experience} experience</span>
                            </div>
                        </div>
                        <p class="startup-card-desc" style="-webkit-line-clamp:4;">${m.bio}</p>
                        <div class="startup-card-tags">
                            ${m.expertise.map(t => `<span class="card-tag" style="background:rgba(var(--iiit-blue-rgb), 0.05); color:var(--iiit-blue);">${t}</span>`).join('')}
                        </div>
                        
                        <div style="margin-top:10px; font-size:11px; color:var(--text-secondary);">
                            <strong>Mentored Startups:</strong> ${m.mentored_startups.join(', ') || 'N/A'}
                        </div>
                        
                        <div class="startup-card-bottom" style="margin-top:auto; padding-top:10px;">
                            <a href="${m.linkedin}" target="_blank" class="btn-primary" style="padding:6px 12px; font-size:12px; text-decoration:none; display:inline-flex; align-items:center; gap:6px;"><i data-lucide="linkedin" style="width:12px;"></i>Connect</a>
                            ${m.is_featured_this_week ? `<span style="font-size:10px; font-weight:700; color:var(--iiit-accent); text-transform:uppercase;"><i data-lucide="sparkles" style="width:12px; display:inline-block; vertical-align:middle; margin-right:2px;"></i>Featured Mentor</span>` : ''}
                        </div>
                    `;
                    grid.appendChild(card);
                });
                lucide.createIcons();
            }
        } catch (e) {
            grid.innerHTML = '<p>Error loading mentors.</p>';
        }
    }

    // ==========================================================================
    // ACTION CARDS RENDERING (AI Response integration)
    // ==========================================================================
    function renderAILiveRecommendations(recs) {
        const wrapper = document.createElement('div');
        wrapper.className = 'chatbot-recommendations-wrapper';
        
        let hasData = false;
        
        // startups
        if (recs.startups && recs.startups.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title"><i data-lucide="compass"></i> Recommended Startups</div>
                <div class="rec-cards-scroller">
                    ${recs.startups.map(s => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5>${s.name}</h5>
                                <span class="rec-card-badge">${s.domain.split(' / ')[0]}</span>
                            </div>
                            <button class="rec-card-action-btn" onclick="viewStartupDetails('${s.id}')"><i data-lucide="external-link" style="width:12px;"></i>View Startup Profile</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        // programs
        if (recs.programs && recs.programs.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title" style="margin-top:8px;"><i data-lucide="layers"></i> Relevant Cohorts</div>
                <div class="rec-cards-scroller">
                    ${recs.programs.map(p => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5>${p.name}</h5>
                            </div>
                            <p class="rec-card-desc">${p.description}</p>
                            <button class="rec-card-action-btn" style="background:#4CAF50; color:white; border-color:#4CAF50;" onclick="viewProgramDetails('${p.id}')"><i data-lucide="sparkles" style="width:12px;"></i>Learn & Apply</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        // events
        if (recs.events && recs.events.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title" style="margin-top:8px;"><i data-lucide="calendar"></i> Upcoming Events</div>
                <div class="rec-cards-scroller">
                    ${recs.events.map(e => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5>${e.title}</h5>
                            </div>
                            <p class="rec-card-desc"><i data-lucide="calendar" style="width:10px; display:inline; margin-right:4px;"></i>${e.date} | ${e.venue}</p>
                            <button class="rec-card-action-btn" style="background:var(--iiit-accent); color:white; border-color:var(--iiit-accent);" onclick="openEventRegisterModal('${e.id}')"><i data-lucide="user-plus" style="width:12px;"></i>Register Now</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        // resources
        if (recs.resources && recs.resources.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title" style="margin-top:8px;"><i data-lucide="file-text"></i> Documents & Dockets</div>
                <div class="rec-cards-scroller">
                    ${recs.resources.map(r => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5 style="font-size:13px;">${r.title}</h5>
                                <span class="rec-card-badge" style="background:rgba(var(--iiit-accent-rgb),0.1); color:var(--iiit-accent);">${r.category.split(' — ')[0]}</span>
                            </div>
                            <a href="${r.file_path}" target="_blank" onclick="downloadResource('${r.id}')" class="rec-card-action-btn"><i data-lucide="download" style="width:12px;"></i>Download PDF</a>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        // youtube videos
        if (recs.youtube_resources && recs.youtube_resources.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title" style="margin-top:8px;"><i data-lucide="video"></i> Recommended Videos</div>
                <div class="rec-cards-scroller">
                    ${recs.youtube_resources.map(v => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5 style="font-size:13px;">${v.title}</h5>
                            </div>
                            <a href="${v.youtube_url}" target="_blank" class="rec-card-action-btn" style="background:var(--iiit-red); color:white; border-color:var(--iiit-red);"><i data-lucide="youtube" style="width:12px;"></i>Watch Video</a>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        // mentors
        if (recs.mentors && recs.mentors.length > 0) {
            hasData = true;
            wrapper.innerHTML += `
                <div class="recommendation-section-title" style="margin-top:8px;"><i data-lucide="users"></i> Relevant Mentors</div>
                <div class="rec-cards-scroller">
                    ${recs.mentors.map(m => `
                        <div class="rec-action-card">
                            <div class="rec-card-header">
                                <h5>${m.name}</h5>
                            </div>
                            <p class="rec-card-desc">${m.designation}</p>
                            <a href="${m.linkedin || '#'}" target="_blank" class="rec-card-action-btn"><i data-lucide="linkedin" style="width:12px;"></i>Connect on LinkedIn</a>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        if (hasData) {
            messageLog.appendChild(wrapper);
            lucide.createIcons();
            autoScroll();
        }
    }

    // ==========================================================================
    // ADMIN PANEL CONTROLLER
    // ==========================================================================
    const adminLoginForm = document.getElementById('admin-login-form');
    const adminLoginWrapper = document.getElementById('admin-login-wrapper');
    const adminDashboardWrapper = document.getElementById('admin-dashboard-wrapper');
    
    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', handleAdminLoginSubmit);
    }

    async function handleAdminLoginSubmit(e) {
        e.preventDefault();
        const username = document.getElementById('admin-username').value;
        const password = document.getElementById('admin-password').value;
        
        try {
            const res = await fetch(`${API_BASE}/api/auth/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('cieverse_auth_token', data.access_token);
                showToast('Authenticated successfully. Welcome Admin.');
                checkLoginStatus();
                loadAdmin();
            } else {
                alert('Authentication failed. Invalid credentials.');
            }
        } catch(err) {
            console.error(err);
        }
    }

    async function loadAdmin() {
        const token = localStorage.getItem('cieverse_auth_token');
        if (!token) {
            adminLoginWrapper.style.display = 'block';
            adminDashboardWrapper.style.display = 'none';
            return;
        }

        // Verify role
        try {
            const res = await fetchWithAuth(`${API_BASE}/api/auth/me`);
            const user = await res.json();
            if (user.role === 'student') {
                localStorage.removeItem('cieverse_auth_token');
                checkLoginStatus();
                adminLoginWrapper.style.display = 'block';
                adminDashboardWrapper.style.display = 'none';
                alert('Students do not have permission to access the Admin Panel.');
                return;
            }
            
            // Show Admin layout
            adminLoginWrapper.style.display = 'none';
            adminDashboardWrapper.style.display = 'block';
            
            // Bind admin tab buttons
            const tabButtons = adminDashboardWrapper.querySelectorAll('.admin-tab-btn');
            tabButtons.forEach(btn => {
                btn.onclick = () => {
                    tabButtons.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    const tabId = btn.getAttribute('data-tab');
                    
                    // Hide all contents
                    adminDashboardWrapper.querySelectorAll('.admin-tab-content').forEach(c => c.style.display = 'none');
                    document.getElementById(`admin-tab-${tabId.split('-')[1]}`).style.display = 'block';
                    
                    triggerAdminTabLoad(tabId);
                };
            });
            
            // Load default stats tab
            triggerAdminTabLoad('admin-stats');
            
        } catch(e) {
            localStorage.removeItem('cieverse_auth_token');
            adminLoginWrapper.style.display = 'block';
            adminDashboardWrapper.style.display = 'none';
        }
    }

    function triggerAdminTabLoad(tabId) {
        if (tabId === 'admin-stats') loadAdminStats();
        else if (tabId === 'admin-startups') loadAdminStartups();
        else if (tabId === 'admin-events') loadAdminEvents();
        else if (tabId === 'admin-programs') loadAdminPrograms();
        else if (tabId === 'admin-resources') loadAdminResources();
        else if (tabId === 'admin-videos') loadAdminVideos();
        else if (tabId === 'admin-mentors') loadAdminMentors();
    }

    async function loadAdminStats() {
        try {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/dashboard`);
            if (res.ok) {
                const s = await res.json();
                document.getElementById('stat-total-startups').textContent = s.total_startups;
                document.getElementById('stat-total-events').textContent = s.total_events;
                document.getElementById('stat-total-registrations').textContent = s.total_registrations;
                document.getElementById('stat-total-downloads').textContent = s.total_downloads;
            }
        } catch (e) {}
    }

    // --- ADMIN STARTUPS CRUD ---
    async function loadAdminStartups() {
        const tbody = document.querySelector('#admin-startups-table tbody');
        tbody.innerHTML = '<tr><td colspan="8">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/startups`);
            const startups = await res.json();
            tbody.innerHTML = '';
            
            startups.forEach(s => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${s.name}</td>
                    <td>${s.founder}</td>
                    <td>${s.domain}</td>
                    <td>${s.funding_stage || 'N/A'}</td>
                    <td>${s.investment || 'N/A'}</td>
                    <td>${s.program_name || 'None'}</td>
                    <td><span class="badge-status active">active</span></td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditStartupForm('${s.id}')" title="Edit startup"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon" onclick="openSpotlightForm('${s.id}', '${s.name}')" title="Schedule spotlight"><i data-lucide="sparkles"></i></button>
                            <button class="btn-icon delete" onclick="deleteStartup('${s.id}')" title="Delete startup"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {}
    }

    // Add Startup
    document.getElementById('btn-add-startup').onclick = () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Create Startup";
        
        fetch(`${API_BASE}/api/programs`).then(res => res.json()).then(progs => {
            body.innerHTML = `
                <div class="form-group">
                    <label>Startup Name</label>
                    <input type="text" id="add-s-name" required placeholder="Enter name">
                </div>
                <div class="form-group">
                    <label>Founder Name</label>
                    <input type="text" id="add-s-founder" required placeholder="Founder">
                </div>
                <div class="form-group">
                    <label>Domain</label>
                    <input type="text" id="add-s-domain" required placeholder="e.g. Healthcare AI, DeepTech">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="add-s-desc" rows="3" required placeholder="Description..."></textarea>
                </div>
                <div class="form-group">
                    <label>Program</label>
                    <select id="add-s-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Funding Stage</label>
                    <input type="text" id="add-s-stage" placeholder="e.g. Seed, Series A">
                </div>
                <div class="form-group">
                    <label>Investment Raised</label>
                    <input type="text" id="add-s-investment" placeholder="e.g. ₹40 Lakh">
                </div>
                <div class="form-group">
                    <label>Founding Year</label>
                    <input type="number" id="add-s-year" placeholder="e.g. 2022">
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    name: document.getElementById('add-s-name').value,
                    founder: document.getElementById('add-s-founder').value,
                    domain: document.getElementById('add-s-domain').value,
                    description: document.getElementById('add-s-desc').value,
                    program_id: document.getElementById('add-s-program').value || null,
                    funding_stage: document.getElementById('add-s-stage').value || null,
                    investment: document.getElementById('add-s-investment').value || null,
                    year: parseInt(document.getElementById('add-s-year').value) || null
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/startups`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Startup created successfully!');
                    loadAdminStartups();
                } else {
                    alert('Failed to save startup');
                }
            };
            showModal('admin-form-modal');
        });
    };

    window.openEditStartupForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit Startup";
        
        try {
            const startupRes = await fetch(`${API_BASE}/api/startups/${id}`);
            const s = await startupRes.json();
            
            const progsRes = await fetch(`${API_BASE}/api/programs`);
            const progs = await progsRes.json();
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Startup Name</label>
                    <input type="text" id="edit-s-name" required value="${escapeHtml(s.name)}">
                </div>
                <div class="form-group">
                    <label>Founder Name</label>
                    <input type="text" id="edit-s-founder" required value="${escapeHtml(s.founder)}">
                </div>
                <div class="form-group">
                    <label>Domain</label>
                    <input type="text" id="edit-s-domain" required value="${escapeHtml(s.domain)}">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-s-desc" rows="3" required>${escapeHtml(s.description)}</textarea>
                </div>
                <div class="form-group">
                    <label>Program</label>
                    <select id="edit-s-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}" ${s.program_name === p.name ? 'selected' : ''}>${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Funding Stage</label>
                    <input type="text" id="edit-s-stage" value="${escapeHtml(s.funding_stage || '')}">
                </div>
                <div class="form-group">
                    <label>Investment Raised</label>
                    <input type="text" id="edit-s-investment" value="${escapeHtml(s.investment || '')}">
                </div>
                <div class="form-group">
                    <label>Founding Year</label>
                    <input type="number" id="edit-s-year" value="${s.year || ''}">
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    name: document.getElementById('edit-s-name').value,
                    founder: document.getElementById('edit-s-founder').value,
                    domain: document.getElementById('edit-s-domain').value,
                    description: document.getElementById('edit-s-desc').value,
                    program_id: document.getElementById('edit-s-program').value || null,
                    funding_stage: document.getElementById('edit-s-stage').value || null,
                    investment: document.getElementById('edit-s-investment').value || null,
                    year: parseInt(document.getElementById('edit-s-year').value) || null
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/startups/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Startup updated successfully!');
                    loadAdminStartups();
                } else {
                    alert('Failed to update startup');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.openSpotlightForm = function(id, name) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = `Spotlight Scheduler - ${name}`;
        body.innerHTML = `
            <input type="hidden" id="spotlight-startup-id" value="${id}">
            <div class="form-group">
                <label for="spotlight-date">Spotlight Date (YYYY-MM-DD)</label>
                <input type="date" id="spotlight-date" required value="${new Date().toISOString().split('T')[0]}">
            </div>
            <p style="font-size:12px; color:var(--text-muted); line-height:1.4;">Scheduling a spotlight date overrides the automatic daily rotation algorithms for that day.</p>
        `;
        
        document.getElementById('admin-crud-form').onsubmit = async (e) => {
            e.preventDefault();
            const date = document.getElementById('spotlight-date').value;
            const res = await fetchWithAuth(`${API_BASE}/api/admin/startups/${id}/spotlight?spotlight_date=${date}`, {
                method: 'POST'
            });
            if (res.ok) {
                closeModal('admin-form-modal');
                showToast('Spotlight scheduled successfully!');
            } else {
                alert('Could not schedule spotlight');
            }
        };
        showModal('admin-form-modal');
    };

    window.deleteStartup = async function(id) {
        if (confirm('Are you sure you want to delete this startup?')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/startups/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Startup deleted successfully.');
                loadAdminStartups();
            }
        }
    };

    // --- ADMIN EVENTS CRUD ---
    async function loadAdminEvents() {
        const tbody = document.querySelector('#admin-events-table tbody');
        tbody.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/events`);
            const events = await res.json();
            tbody.innerHTML = '';
            
            events.forEach(e => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${e.title}</td>
                    <td>${e.venue}</td>
                    <td>${e.date}</td>
                    <td><span class="badge-status active">${e.status}</span></td>
                    <td>
                        <button class="btn-primary" onclick="viewAdminRegistrations('${e.id}', '${e.title}')" style="padding:4px 10px; font-size:11px;">View List</button>
                    </td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditEventForm('${e.id}')" title="Edit event"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon delete" onclick="deleteEvent('${e.id}')" title="Delete event"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {}
    }

    // Create Event
    document.getElementById('btn-add-event').onclick = () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Create Event";
        body.innerHTML = `
            <div class="form-group">
                <label>Event Title</label>
                <input type="text" id="add-e-title" required placeholder="Enter event title">
            </div>
            <div class="form-group">
                <label>Description</label>
                <textarea id="add-e-desc" rows="3" required placeholder="Description..."></textarea>
            </div>
            <div class="form-group">
                <label>Venue</label>
                <input type="text" id="add-e-venue" required placeholder="CIE, Vindhya C4...">
            </div>
            <div class="form-group">
                <label>Date</label>
                <input type="text" id="add-e-date" required placeholder="e.g. 28 January 2026">
            </div>
            <div class="form-group">
                <label>Time</label>
                <input type="text" id="add-e-time" placeholder="e.g. 14:00 - 16:30">
            </div>
            <div class="form-group">
                <label>Seats limit</label>
                <input type="number" id="add-e-seats" placeholder="e.g. 50">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select id="add-e-status">
                    <option value="upcoming">upcoming</option>
                    <option value="past">past</option>
                </select>
            </div>
        `;
        
        document.getElementById('admin-crud-form').onsubmit = async (e) => {
            e.preventDefault();
            const payload = {
                title: document.getElementById('add-e-title').value,
                description: document.getElementById('add-e-desc').value,
                venue: document.getElementById('add-e-venue').value,
                date: document.getElementById('add-e-date').value,
                time: document.getElementById('add-e-time').value || null,
                seats: parseInt(document.getElementById('add-e-seats').value) || null,
                status: document.getElementById('add-e-status').value
            };
            
            const res = await fetchWithAuth(`${API_BASE}/api/admin/events`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                closeModal('admin-form-modal');
                showToast('Event created successfully!');
                loadAdminEvents();
            } else {
                alert('Failed to save event');
            }
        };
        showModal('admin-form-modal');
    };

    window.openEditEventForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit Event";
        
        try {
            const resEvents = await fetch(`${API_BASE}/api/events`);
            const events = await resEvents.json();
            const ev = events.find(e => e.id === id);
            if (!ev) return;
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Event Title</label>
                    <input type="text" id="edit-e-title" required value="${escapeHtml(ev.title)}">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-e-desc" rows="3" required>${escapeHtml(ev.description)}</textarea>
                </div>
                <div class="form-group">
                    <label>Venue</label>
                    <input type="text" id="edit-e-venue" required value="${escapeHtml(ev.venue)}">
                </div>
                <div class="form-group">
                    <label>Date</label>
                    <input type="text" id="edit-e-date" required value="${escapeHtml(ev.date)}">
                </div>
                <div class="form-group">
                    <label>Time</label>
                    <input type="text" id="edit-e-time" value="${escapeHtml(ev.time || '')}">
                </div>
                <div class="form-group">
                    <label>Seats limit</label>
                    <input type="number" id="edit-e-seats" value="${ev.seats || ''}">
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="edit-e-status">
                        <option value="upcoming" ${ev.status === 'upcoming' ? 'selected' : ''}>upcoming</option>
                        <option value="past" ${ev.status === 'past' ? 'selected' : ''}>past</option>
                    </select>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    title: document.getElementById('edit-e-title').value,
                    description: document.getElementById('edit-e-desc').value,
                    venue: document.getElementById('edit-e-venue').value,
                    date: document.getElementById('edit-e-date').value,
                    time: document.getElementById('edit-e-time').value || null,
                    seats: parseInt(document.getElementById('edit-e-seats').value) || null,
                    status: document.getElementById('edit-e-status').value
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/events/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Event updated successfully!');
                    loadAdminEvents();
                } else {
                    alert('Failed to update event');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.deleteEvent = async function(id) {
        if (confirm('Are you sure you want to delete this event?')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/events/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Event deleted successfully.');
                loadAdminEvents();
            }
        }
    };

    // View registrations in modal for admin
    window.viewAdminRegistrations = async function(id, title) {
        document.getElementById('admin-reg-title').textContent = `Registrations - ${title}`;
        document.getElementById('btn-export-csv').href = `${API_BASE}/api/admin/events/${id}/registrations/csv?access_token=${localStorage.getItem('cieverse_auth_token') || ''}`;
        
        const tbody = document.querySelector('#admin-registrations-table tbody');
        tbody.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';
        
        try {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/events/${id}/registrations`);
            if (res.ok) {
                const regs = await res.json();
                tbody.innerHTML = '';
                
                if (regs.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No students have registered yet.</td></tr>';
                }
                
                regs.forEach(r => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td style="font-weight:600;">${r.name}</td>
                        <td>${r.email}</td>
                        <td>${r.phone}</td>
                        <td>${r.department || 'N/A'} / ${r.year || 'N/A'}</td>
                        <td style="font-size:12px; max-width:240px; text-overflow:ellipsis; overflow:hidden;">${r.interest || ''}</td>
                        <td style="font-size:12px;">${new Date(r.timestamp).toLocaleDateString()}</td>
                    `;
                    tbody.appendChild(tr);
                });
                showModal('admin-registrations-modal');
                lucide.createIcons();
            }
        } catch(err) {
            console.error(err);
        }
    };

    // --- ADMIN PROGRAMS CRUD ---
    async function loadAdminPrograms() {
        const tbody = document.querySelector('#admin-programs-table tbody');
        tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/programs`);
            const progs = await res.json();
            tbody.innerHTML = '';
            
            progs.forEach(p => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${p.name}</td>
                    <td style="font-size:12.5px; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.description}</td>
                    <td><span class="badge-status ${p.is_featured ? 'active' : ''}">${p.is_featured ? 'Yes' : 'No'}</span></td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditProgramForm('${p.id}')" title="Edit program"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon delete" onclick="deleteProgram('${p.id}')" title="Delete program"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {
            console.error(e);
        }
    }

    document.getElementById('btn-add-program').onclick = () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Create Incubation Program";
        body.innerHTML = `
            <div class="form-group">
                <label>Program Name</label>
                <input type="text" id="add-p-name" required placeholder="e.g. OJAS Accelerator">
            </div>
            <div class="form-group">
                <label>Description</label>
                <textarea id="add-p-desc" rows="3" required placeholder="Description..."></textarea>
            </div>
            <div class="form-group">
                <label>Eligibility Criteria</label>
                <textarea id="add-p-elig" rows="2" placeholder="Eligibility..."></textarea>
            </div>
            <div class="form-group">
                <label>Timeline</label>
                <input type="text" id="add-p-timeline" placeholder="e.g. Jan - March 2026">
            </div>
            <div class="form-group">
                <label>Application link</label>
                <input type="text" id="add-p-app" placeholder="https://...">
            </div>
            <div class="form-group" style="display:flex; align-items:center; gap:10px; margin-top:10px;">
                <input type="checkbox" id="add-p-featured" style="width:auto;">
                <label for="add-p-featured" style="margin-bottom:0; cursor:pointer;">Featured cohort</label>
            </div>
        `;
        
        document.getElementById('admin-crud-form').onsubmit = async (e) => {
            e.preventDefault();
            const payload = {
                name: document.getElementById('add-p-name').value,
                description: document.getElementById('add-p-desc').value,
                eligibility: document.getElementById('add-p-elig').value || null,
                timeline: document.getElementById('add-p-timeline').value || null,
                application: document.getElementById('add-p-app').value || null,
                is_featured: document.getElementById('add-p-featured').checked,
                faqs: []
            };
            
            const res = await fetchWithAuth(`${API_BASE}/api/admin/programs`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                closeModal('admin-form-modal');
                showToast('Program created successfully!');
                loadAdminPrograms();
            } else {
                alert('Failed to save program');
            }
        };
        showModal('admin-form-modal');
    };

    window.openEditProgramForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit Incubation Program";
        
        try {
            const resProgs = await fetch(`${API_BASE}/api/programs`);
            const progs = await resProgs.json();
            const p = progs.find(prog => prog.id === id);
            if (!p) return;
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Program Name</label>
                    <input type="text" id="edit-p-name" required value="${escapeHtml(p.name)}">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-p-desc" rows="3" required>${escapeHtml(p.description)}</textarea>
                </div>
                <div class="form-group">
                    <label>Eligibility Criteria</label>
                    <textarea id="edit-p-elig" rows="2">${escapeHtml(p.eligibility || '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Timeline</label>
                    <input type="text" id="edit-p-timeline" value="${escapeHtml(p.timeline || '')}">
                </div>
                <div class="form-group">
                    <label>Application link</label>
                    <input type="text" id="edit-p-app" value="${escapeHtml(p.application || '')}">
                </div>
                <div class="form-group" style="display:flex; align-items:center; gap:10px; margin-top:10px;">
                    <input type="checkbox" id="edit-p-featured" style="width:auto;" ${p.is_featured ? 'checked' : ''}>
                    <label for="edit-p-featured" style="margin-bottom:0; cursor:pointer;">Featured cohort</label>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    name: document.getElementById('edit-p-name').value,
                    description: document.getElementById('edit-p-desc').value,
                    eligibility: document.getElementById('edit-p-elig').value || null,
                    timeline: document.getElementById('edit-p-timeline').value || null,
                    application: document.getElementById('edit-p-app').value || null,
                    is_featured: document.getElementById('edit-p-featured').checked,
                    faqs: p.faqs || []
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/programs/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Program updated successfully!');
                    loadAdminPrograms();
                } else {
                    alert('Failed to update program');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.deleteProgram = async function(id) {
        if (confirm('Are you sure you want to delete this incubation program? All linked startups will be detached.')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/programs/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Program deleted successfully.');
                loadAdminPrograms();
            }
        }
    };

    // --- ADMIN RESOURCES CRUD ---
    async function loadAdminResources() {
        const tbody = document.querySelector('#admin-resources-table tbody');
        tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/resources`);
            const resources = await res.json();
            tbody.innerHTML = '';
            
            resources.forEach(r => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${r.title}</td>
                    <td>${r.category}</td>
                    <td>${r.downloads}</td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditResourceForm('${r.id}')" title="Edit resource"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon delete" onclick="deleteResource('${r.id}')" title="Delete resource"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {
            console.error(e);
        }
    }

    document.getElementById('btn-add-resource').onclick = async () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Add Download Resource";
        
        try {
            const progsRes = await fetch(`${API_BASE}/api/programs`);
            const progs = await progsRes.json();
            
            const startupsRes = await fetch(`${API_BASE}/api/startups`);
            const startups = await startupsRes.json();
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Resource Title</label>
                    <input type="text" id="add-r-title" required placeholder="e.g. CIE Pitching Canvas Guide">
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <select id="add-r-cat" required>
                        <option value="Pitch Deck">Pitch Deck</option>
                        <option value="Business Canvas">Business Canvas</option>
                        <option value="Incubation Policy">Incubation Policy</option>
                        <option value="Handbook / Docket">Handbook / Docket</option>
                        <option value="Template">Template</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>File Path / URL</label>
                    <input type="text" id="add-r-path" required placeholder="e.g. /data/resources/pitch_deck_template.pdf">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="add-r-desc" rows="3" placeholder="Brief explanation..."></textarea>
                </div>
                <div class="form-group">
                    <label>Related Program</label>
                    <select id="add-r-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Related Startup</label>
                    <select id="add-r-startup">
                        <option value="">None</option>
                        ${startups.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                    </select>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    title: document.getElementById('add-r-title').value,
                    category: document.getElementById('add-r-cat').value,
                    file_path: document.getElementById('add-r-path').value,
                    description: document.getElementById('add-r-desc').value || null,
                    related_program_id: document.getElementById('add-r-program').value || null,
                    related_startup_id: document.getElementById('add-r-startup').value || null,
                    tags: [document.getElementById('add-r-cat').value]
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/resources`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Resource added successfully!');
                    loadAdminResources();
                } else {
                    alert('Failed to save resource');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.openEditResourceForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit Resource";
        
        try {
            const resRes = await fetch(`${API_BASE}/api/resources`);
            const resources = await resRes.json();
            const r = resources.find(res => res.id === id);
            if (!r) return;
            
            const progsRes = await fetch(`${API_BASE}/api/programs`);
            const progs = await progsRes.json();
            
            const startupsRes = await fetch(`${API_BASE}/api/startups`);
            const startups = await startupsRes.json();
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Resource Title</label>
                    <input type="text" id="edit-r-title" required value="${escapeHtml(r.title)}">
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <select id="edit-r-cat" required>
                        <option value="Pitch Deck" ${r.category === 'Pitch Deck' ? 'selected' : ''}>Pitch Deck</option>
                        <option value="Business Canvas" ${r.category === 'Business Canvas' ? 'selected' : ''}>Business Canvas</option>
                        <option value="Incubation Policy" ${r.category === 'Incubation Policy' ? 'selected' : ''}>Incubation Policy</option>
                        <option value="Handbook / Docket" ${r.category === 'Handbook / Docket' ? 'selected' : ''}>Handbook / Docket</option>
                        <option value="Template" ${r.category === 'Template' ? 'selected' : ''}>Template</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>File Path / URL</label>
                    <input type="text" id="edit-r-path" required value="${escapeHtml(r.file_path)}">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-r-desc" rows="3">${escapeHtml(r.description || '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Related Program</label>
                    <select id="edit-r-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}" ${r.program_name === p.name ? 'selected' : ''}>${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Related Startup</label>
                    <select id="edit-r-startup">
                        <option value="">None</option>
                        ${startups.map(s => `<option value="${s.id}" ${r.startup_name === s.name ? 'selected' : ''}>${s.name}</option>`).join('')}
                    </select>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    title: document.getElementById('edit-r-title').value,
                    category: document.getElementById('edit-r-cat').value,
                    file_path: document.getElementById('edit-r-path').value,
                    description: document.getElementById('edit-r-desc').value || null,
                    related_program_id: document.getElementById('edit-r-program').value || null,
                    related_startup_id: document.getElementById('edit-r-startup').value || null,
                    tags: [document.getElementById('edit-r-cat').value]
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/resources/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Resource updated successfully!');
                    loadAdminResources();
                } else {
                    alert('Failed to update resource');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.deleteResource = async function(id) {
        if (confirm('Are you sure you want to delete this download resource?')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/resources/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Resource deleted successfully.');
                loadAdminResources();
            }
        }
    };

    // --- ADMIN YOUTUBE VIDEOS CRUD ---
    async function loadAdminVideos() {
        const tbody = document.querySelector('#admin-videos-table tbody');
        tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/youtube`);
            const videos = await res.json();
            tbody.innerHTML = '';
            
            videos.forEach(v => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${v.title}</td>
                    <td>${v.speaker || 'N/A'}</td>
                    <td>${v.category || 'N/A'}</td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditVideoForm('${v.id}')" title="Edit video"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon delete" onclick="deleteVideo('${v.id}')" title="Delete video"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {
            console.error(e);
        }
    }

    document.getElementById('btn-add-video').onclick = async () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Add YouTube Video";
        
        try {
            const progsRes = await fetch(`${API_BASE}/api/programs`);
            const progs = await progsRes.json();
            
            const startupsRes = await fetch(`${API_BASE}/api/startups`);
            const startups = await startupsRes.json();
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Video Title</label>
                    <input type="text" id="add-v-title" required placeholder="e.g. Masterclass on Startup GTM Strategy">
                </div>
                <div class="form-group">
                    <label>YouTube URL</label>
                    <input type="text" id="add-v-url" required placeholder="e.g. https://www.youtube.com/watch?v=...">
                </div>
                <div class="form-group">
                    <label>Speaker / Guest</label>
                    <input type="text" id="add-v-speaker" placeholder="Speaker name">
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <input type="text" id="add-v-cat" placeholder="e.g. Masterclass, Pitch, Showcase">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="add-v-desc" rows="3" placeholder="Brief video highlights..."></textarea>
                </div>
                <div class="form-group">
                    <label>Related Program</label>
                    <select id="add-v-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Related Startup</label>
                    <select id="add-v-startup">
                        <option value="">None</option>
                        ${startups.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                    </select>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    title: document.getElementById('add-v-title').value,
                    youtube_url: document.getElementById('add-v-url').value,
                    speaker: document.getElementById('add-v-speaker').value || null,
                    category: document.getElementById('add-v-cat').value || null,
                    description: document.getElementById('add-v-desc').value || null,
                    related_program_id: document.getElementById('add-v-program').value || null,
                    related_startup_id: document.getElementById('add-v-startup').value || null,
                    tags: []
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/youtube`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('YouTube video added successfully!');
                    loadAdminVideos();
                } else {
                    alert('Failed to save YouTube resource');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.openEditVideoForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit YouTube Video";
        
        try {
            const resVid = await fetch(`${API_BASE}/api/youtube`);
            const videos = await resVid.json();
            const v = videos.find(vid => vid.id === id);
            if (!v) return;
            
            const progsRes = await fetch(`${API_BASE}/api/programs`);
            const progs = await progsRes.json();
            
            const startupsRes = await fetch(`${API_BASE}/api/startups`);
            const startups = await startupsRes.json();
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Video Title</label>
                    <input type="text" id="edit-v-title" required value="${escapeHtml(v.title)}">
                </div>
                <div class="form-group">
                    <label>YouTube URL</label>
                    <input type="text" id="edit-v-url" required value="${escapeHtml(v.youtube_url)}">
                </div>
                <div class="form-group">
                    <label>Speaker / Guest</label>
                    <input type="text" id="edit-v-speaker" value="${escapeHtml(v.speaker || '')}">
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <input type="text" id="edit-v-cat" value="${escapeHtml(v.category || '')}">
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="edit-v-desc" rows="3">${escapeHtml(v.description || '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Related Program</label>
                    <select id="edit-v-program">
                        <option value="">None</option>
                        ${progs.map(p => `<option value="${p.id}" ${v.program_name === p.name ? 'selected' : ''}>${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Related Startup</label>
                    <select id="edit-v-startup">
                        <option value="">None</option>
                        ${startups.map(s => `<option value="${s.id}" ${v.startup_name === s.name ? 'selected' : ''}>${s.name}</option>`).join('')}
                    </select>
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const payload = {
                    title: document.getElementById('edit-v-title').value,
                    youtube_url: document.getElementById('edit-v-url').value,
                    speaker: document.getElementById('edit-v-speaker').value || null,
                    category: document.getElementById('edit-v-cat').value || null,
                    description: document.getElementById('edit-v-desc').value || null,
                    related_program_id: document.getElementById('edit-v-program').value || null,
                    related_startup_id: document.getElementById('edit-v-startup').value || null,
                    tags: []
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/youtube/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('YouTube video updated successfully!');
                    loadAdminVideos();
                } else {
                    alert('Failed to update YouTube resource');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.deleteVideo = async function(id) {
        if (confirm('Are you sure you want to delete this YouTube resource?')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/youtube/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Video deleted successfully.');
                loadAdminVideos();
            }
        }
    };

    // --- ADMIN MENTORS CRUD ---
    async function loadAdminMentors() {
        const tbody = document.querySelector('#admin-mentors-table tbody');
        tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
        
        try {
            const res = await fetch(`${API_BASE}/api/mentors`);
            const mentors = await res.json();
            tbody.innerHTML = '';
            
            mentors.forEach(m => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><img src="${m.photo || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'}" style="width:30px; height:30px; border-radius:50%; object-fit:cover;"></td>
                    <td style="font-weight:600;">${m.name}</td>
                    <td>${m.designation}</td>
                    <td>${m.experience || 'N/A'}</td>
                    <td>
                        <div class="action-buttons-cell">
                            <button class="btn-icon" onclick="openEditMentorForm('${m.id}')" title="Edit mentor"><i data-lucide="edit-3"></i></button>
                            <button class="btn-icon delete" onclick="deleteMentor('${m.id}')" title="Delete mentor"><i data-lucide="trash-2"></i></button>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            lucide.createIcons();
        } catch(e) {
            console.error(e);
        }
    }

    document.getElementById('btn-add-mentor').onclick = () => {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Add Resident Mentor";
        
        body.innerHTML = `
            <div class="form-group">
                <label>Mentor Name</label>
                <input type="text" id="add-m-name" required placeholder="e.g. Sanjay Jesrani">
            </div>
            <div class="form-group">
                <label>Designation</label>
                <input type="text" id="add-m-desg" required placeholder="e.g. Founder & CEO, Go North Ventures">
            </div>
            <div class="form-group">
                <label>Experience Duration</label>
                <input type="text" id="add-m-exp" placeholder="e.g. 25+ Years">
            </div>
            <div class="form-group">
                <label>Expertise Areas (Comma-separated)</label>
                <input type="text" id="add-m-expertise" placeholder="e.g. Angel Investing, GTM Strategy">
            </div>
            <div class="form-group">
                <label>LinkedIn URL</label>
                <input type="text" id="add-m-linkedin" placeholder="https://linkedin.com/in/... ">
            </div>
            <div class="form-group">
                <label>Bio Summary</label>
                <textarea id="add-m-bio" rows="3" placeholder="Mentor profile summary..."></textarea>
            </div>
            <div class="form-group">
                <label>Mentored Startups (Comma-separated names)</label>
                <input type="text" id="add-m-startups" placeholder="e.g. BlueSemi, Subtl.ai">
            </div>
            <div class="form-group">
                <label>Photo URL (Optional)</label>
                <input type="text" id="add-m-photo" placeholder="https://...">
            </div>
        `;
        
        document.getElementById('admin-crud-form').onsubmit = async (e) => {
            e.preventDefault();
            const expertiseList = document.getElementById('add-m-expertise').value.split(',')
                .map(i => i.trim()).filter(i => i.length > 0);
            const startupList = document.getElementById('add-m-startups').value.split(',')
                .map(i => i.trim()).filter(i => i.length > 0);
                
            const payload = {
                name: document.getElementById('add-m-name').value,
                designation: document.getElementById('add-m-desg').value,
                experience: document.getElementById('add-m-exp').value || null,
                expertise: expertiseList,
                linkedin: document.getElementById('add-m-linkedin').value || null,
                bio: document.getElementById('add-m-bio').value || null,
                mentored_startups: startupList,
                photo: document.getElementById('add-m-photo').value || null
            };
            
            const res = await fetchWithAuth(`${API_BASE}/api/admin/mentors`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                closeModal('admin-form-modal');
                showToast('Mentor added successfully!');
                loadAdminMentors();
            } else {
                alert('Failed to save mentor profile');
            }
        };
        showModal('admin-form-modal');
    };

    window.openEditMentorForm = async function(id) {
        const body = document.getElementById('admin-form-body');
        document.getElementById('admin-form-title').textContent = "Edit Resident Mentor";
        
        try {
            const resMentors = await fetch(`${API_BASE}/api/mentors`);
            const mentors = await resMentors.json();
            const m = mentors.find(men => men.id === id);
            if (!m) return;
            
            body.innerHTML = `
                <div class="form-group">
                    <label>Mentor Name</label>
                    <input type="text" id="edit-m-name" required value="${escapeHtml(m.name)}">
                </div>
                <div class="form-group">
                    <label>Designation</label>
                    <input type="text" id="edit-m-desg" required value="${escapeHtml(m.designation)}">
                </div>
                <div class="form-group">
                    <label>Experience Duration</label>
                    <input type="text" id="edit-m-exp" value="${escapeHtml(m.experience || '')}">
                </div>
                <div class="form-group">
                    <label>Expertise Areas (Comma-separated)</label>
                    <input type="text" id="edit-m-expertise" value="${m.expertise ? m.expertise.join(', ') : ''}">
                </div>
                <div class="form-group">
                    <label>LinkedIn URL</label>
                    <input type="text" id="edit-m-linkedin" value="${escapeHtml(m.linkedin || '')}">
                </div>
                <div class="form-group">
                    <label>Bio Summary</label>
                    <textarea id="edit-m-bio" rows="3">${escapeHtml(m.bio || '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Mentored Startups (Comma-separated names)</label>
                    <input type="text" id="edit-m-startups" value="${m.mentored_startups ? m.mentored_startups.join(', ') : ''}">
                </div>
                <div class="form-group">
                    <label>Photo URL (Optional)</label>
                    <input type="text" id="edit-m-photo" value="${escapeHtml(m.photo || '')}">
                </div>
            `;
            
            document.getElementById('admin-crud-form').onsubmit = async (e) => {
                e.preventDefault();
                const expertiseList = document.getElementById('edit-m-expertise').value.split(',')
                    .map(i => i.trim()).filter(i => i.length > 0);
                const startupList = document.getElementById('edit-m-startups').value.split(',')
                    .map(i => i.trim()).filter(i => i.length > 0);
                    
                const payload = {
                    name: document.getElementById('edit-m-name').value,
                    designation: document.getElementById('edit-m-desg').value,
                    experience: document.getElementById('edit-m-exp').value || null,
                    expertise: expertiseList,
                    linkedin: document.getElementById('edit-m-linkedin').value || null,
                    bio: document.getElementById('edit-m-bio').value || null,
                    mentored_startups: startupList,
                    photo: document.getElementById('edit-m-photo').value || null
                };
                
                const res = await fetchWithAuth(`${API_BASE}/api/admin/mentors/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    closeModal('admin-form-modal');
                    showToast('Mentor profile updated successfully!');
                    loadAdminMentors();
                } else {
                    alert('Failed to update mentor profile');
                }
            };
            showModal('admin-form-modal');
        } catch(err) {
            console.error(err);
        }
    };

    window.deleteMentor = async function(id) {
        if (confirm('Are you sure you want to delete this mentor profile?')) {
            const res = await fetchWithAuth(`${API_BASE}/api/admin/mentors/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Mentor deleted successfully.');
                loadAdminMentors();
            }
        }
    };

    // ==========================================================================
    // TOAST ALERTS HELPER
    // ==========================================================================
    function showToast(message) {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ==========================================================================
    // SPEECH TO TEXT & VOICE ASSISTANT
    // ==========================================================================
    function initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || 
                                  window.webkitSpeechRecognition || 
                                  window.mozSpeechRecognition || 
                                  window.msSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn('Speech recognition is not supported in this browser.');
            return;
        }

        try {
            recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = 'en-IN';

            recognition.onstart = () => {
                isRecording = true;
                cancelVoiceCapture = false;
                submitTranscriptOnStop = false;
                voiceTranscript = '';
                voicePreviousInput = chatInput.value;
                chatInput.value = '';
                voiceIcon.style.color = 'var(--iiit-red)';
                voiceBtn.title = 'Stop voice capture';
                recordingIndicator.style.display = 'flex';
                chatInput.disabled = true;
                document.getElementById('recording-text').textContent =
                    'Listening... Speak your full question, then choose Use transcript.';
            };

            recognition.onend = () => {
                isRecording = false;
                voiceIcon.style.color = 'var(--text-secondary)';
                voiceBtn.title = 'Voice Search';
                recordingIndicator.style.display = 'none';
                chatInput.disabled = false;
                if (cancelVoiceCapture) {
                    chatInput.value = voicePreviousInput;
                    cancelVoiceCapture = false;
                    submitTranscriptOnStop = false;
                    return;
                }
                chatInput.value = chatInput.value.trim();
                chatInput.focus();
                if (submitTranscriptOnStop) {
                    submitTranscriptOnStop = false;
                    submitInput();
                }
            };

            recognition.onresult = (event) => {
                let interimTranscript = '';
                for (let index = event.resultIndex; index < event.results.length; index += 1) {
                    const result = event.results[index];
                    const transcript = result[0].transcript.trim();
                    if (!transcript) continue;

                    if (result.isFinal) {
                        voiceTranscript = `${voiceTranscript} ${transcript}`.trim();
                    } else {
                        interimTranscript = `${interimTranscript} ${transcript}`.trim();
                    }
                }
                chatInput.value = `${voiceTranscript} ${interimTranscript}`.trim();
            };

            recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                cancelVoiceCapture = true;
                const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
                    ? 'Allow microphone access in your browser to use voice input.'
                    : event.error === 'no-speech'
                        ? 'No speech was detected. Try again and speak clearly.'
                        : 'Voice input stopped unexpectedly. Please try again.';
                showToast(message);
            };
        } catch (e) {
            console.error('Error creating SpeechRecognition instance:', e);
        }
    }

    function toggleVoiceRecording() {
        if (!recognition) {
            alert("Voice search is not supported in your browser.");
            return;
        }
        if (isRecording) {
            stopVoiceCapture();
        } else {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            try {
                recognition.start();
            } catch (e) {
                console.error('Could not start speech recognition:', e);
                showToast('Could not start voice input. Check microphone permissions and try again.');
            }
        }
    }

    function stopVoiceCapture() {
        if (!recognition || !isRecording) return;
        try {
            recognition.stop();
        } catch (e) {
            console.error('Could not stop speech recognition:', e);
            showToast('Could not finish voice input. Please try again.');
        }
    }

    function cancelVoiceRecording() {
        if (!recognition || !isRecording) return;
        cancelVoiceCapture = true;
        try {
            recognition.abort();
        } catch (e) {
            cancelVoiceCapture = false;
            console.error('Could not cancel speech recognition:', e);
            showToast('Could not cancel voice input. Please try again.');
        }
    }

    // ==========================================================================
    // ATTACHMENTS
    // ==========================================================================
    function handleFileAttachment(e) {
        const file = e.target.files[0];
        if (!file) return;
        chatInput.value = `[Attached: ${file.name}] ` + chatInput.value;
        chatInput.focus();
        fileInput.value = '';
    }

    // ==========================================================================
    // CHAT ACTIONS & API OPERATIONS
    // ==========================================================================
    function setupEventListeners() {
        if (toggleSidebarBtn) {
            toggleSidebarBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
        }
        if (sidebarReopenBtn) {
            sidebarReopenBtn.addEventListener('click', () => sidebar.classList.remove('collapsed'));
        }
        if (menuMobileBtn) {
            menuMobileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                sidebar.classList.add('open');
            });
        }
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && !sidebar.contains(e.target) && e.target !== menuMobileBtn) {
                sidebar.classList.remove('open');
            }
        });
        
        newChatBtn.addEventListener('click', startNewChat);
        clearHistoryBtn.addEventListener('click', clearAllHistory);
        settingsBtn.addEventListener('click', () => settingsModal.style.display = 'flex');
        closeSettingsBtn.addEventListener('click', () => settingsModal.style.display = 'none');
        themeToggle.addEventListener('change', saveSettings);
        ttsToggle.addEventListener('change', saveSettings);
        
        const settingsAdminBtn = document.getElementById('settings-admin-btn');
        if (settingsAdminBtn) {
            settingsAdminBtn.addEventListener('click', () => {
                settingsModal.style.display = 'none';
                switchView('admin');
            });
        }
        
        const settingsAdminLogoutBtn = document.getElementById('settings-admin-logout');
        if (settingsAdminLogoutBtn) {
            settingsAdminLogoutBtn.addEventListener('click', () => {
                settingsModal.style.display = 'none';
                handleLogout();
            });
        }
        
        const adminLoginCloseX = document.getElementById('admin-login-close-x');
        if (adminLoginCloseX) {
            adminLoginCloseX.addEventListener('click', () => {
                switchView('chat');
            });
        }
        
        const adminLoginCloseBtn = document.getElementById('admin-login-close-btn');
        if (adminLoginCloseBtn) {
            adminLoginCloseBtn.addEventListener('click', () => {
                switchView('chat');
            });
        }
        
        const adminPanelLogoutBtn = document.getElementById('admin-panel-logout-btn');
        if (adminPanelLogoutBtn) {
            adminPanelLogoutBtn.addEventListener('click', () => {
                handleLogout();
            });
        }
        
        attachBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', handleFileAttachment);
        
        sendBtn.addEventListener('click', submitInput);
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submitInput();
        });
        
        chatInput.addEventListener('input', handleAutocomplete);
        document.addEventListener('click', (e) => {
            if (!chatInput.contains(e.target) && !autocompleteDropdown.contains(e.target)) {
                autocompleteDropdown.style.display = 'none';
            }
        });
        
        voiceBtn.addEventListener('click', toggleVoiceRecording);
        stopRecordingBtn.addEventListener('click', stopVoiceCapture);
        cancelRecordingBtn.addEventListener('click', cancelVoiceRecording);
    }

    function renderSuggestedQuestions() {
        suggestedGrid.innerHTML = '';
        defaultSuggested.forEach(item => {
            const card = document.createElement('button');
            card.className = 'suggested-card';
            let icon = 'help-circle';
            if (item.label.includes('🚀')) icon = 'rocket';
            else if (item.label.includes('💡')) icon = 'lightbulb';
            else if (item.label.includes('Where') || item.label.includes('located')) icon = 'map-pin';
            else if (item.label.includes('🏢')) icon = 'building';
            else if (item.label.includes('👨–🏫')) icon = 'users';
            
            card.innerHTML = `<i data-lucide="${icon}"></i> <span>${item.label}</span>`;
            card.addEventListener('click', () => sendUserQuery(item.query));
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
            autocompleteDropdown.style.display = 'none';
        }
    }

    function submitInput() {
        const text = chatInput.value.trim();
        if (!text) return;
        if (isRecording) {
            submitTranscriptOnStop = true;
            stopVoiceCapture();
            return;
        }
        sendUserQuery(text);
    }

    async function sendUserQuery(query) {
        autocompleteDropdown.style.display = 'none';
        chatInput.value = '';
        welcomeScreen.style.display = 'none';
        
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        appendMessageBubble('user', query, timestamp, true);
        autoScroll();
        
        // Clear old related chips
        document.querySelectorAll('.related-chips-container').forEach(c => c.remove());

        const aiBubbleId = 'ai-bubble-' + Math.random().toString(36).substring(2, 9);
        appendMessageBubble('assistant', '<div class="streaming-dots"><span></span><span></span><span></span></div>', timestamp, true, aiBubbleId);
        autoScroll();

        try {
            const res = await fetch(`${API_BASE}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: query })
            });

            if (!res.ok) throw new Error('Server error');
            const data = await res.json();
            
            const targetBubble = document.getElementById(aiBubbleId).querySelector('.message-bubble');
            targetBubble.innerHTML = marked.parse(data.response);
            targetBubble.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
            
            if (ttsEnabled) speakText(data.response);
            
            // Render rich dynamic recommendation action cards if present
            if (data.recommendations) {
                renderAILiveRecommendations(data.recommendations);
            }
            
            await updateSessionState(query, data.response, timestamp, data.navigation, data.related_questions, data.recommendations);
            
            if (data.navigation) renderNavigationCard(data.navigation, true);
            if (data.related_questions && data.related_questions.length > 0) {
                renderRelatedChips(data.related_questions);
            }
            autoScroll();

        } catch (error) {
            console.error('Chat error:', error);
            const targetBubble = document.getElementById(aiBubbleId).querySelector('.message-bubble');
            targetBubble.innerHTML = `<span style="color: var(--iiit-red);"><i data-lucide="alert-circle" style="display:inline; width:14px; margin-right:4px;"></i> Could not reach the API backend.</span>`;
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
        
        if (content.startsWith('<div class="streaming') || content.startsWith('<span style=')) {
            bubble.innerHTML = content;
        } else if (role === 'assistant') {
            bubble.innerHTML = marked.parse(content);
            bubble.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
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

    // Sync session to database
    async function updateSessionState(userQuery, aiResponse, timestamp, navigation, relatedQuestions, recommendations) {
        const nowIso = new Date().toISOString();
        if (!currentSessionId) {
            currentSessionId = 'session-' + Math.random().toString(36).substring(2, 11);
            const sessionTitle = userQuery.length > 30 ? userQuery.substring(0, 30) + '...' : userQuery;
            
            const newSession = {
                id: currentSessionId,
                title: sessionTitle,
                createdAt: nowIso,
                updatedAt: nowIso,
                messages: [
                    { role: 'user', content: userQuery, timestamp },
                    { role: 'assistant', content: aiResponse, timestamp, navigation, relatedQuestions, recommendations }
                ]
            };
            chatHistory.unshift(newSession);
        } else {
            const session = chatHistory.find(s => s.id === currentSessionId);
            if (session) {
                session.messages.push({ role: 'user', content: userQuery, timestamp });
                session.messages.push({ role: 'assistant', content: aiResponse, timestamp, navigation, relatedQuestions, recommendations });
                session.updatedAt = nowIso;
                
                chatHistory = chatHistory.filter(s => s.id !== currentSessionId);
                chatHistory.unshift(session);
            }
        }
        
        localStorage.setItem('cieverse_chat_history', JSON.stringify(chatHistory));
        renderHistorySidebar();
        
        // Sync once with POST, then update the same SQLite session with PUT.
        const sessionToSync = chatHistory.find(s => s.id === currentSessionId);
        if (!sessionToSync) return;

        const payload = {
            title: sessionToSync.title,
            messages: sessionToSync.messages
        };

        try {
            if (sessionToSync.backendSynced) {
                await fetch(`${API_BASE}/chat-history/${encodeURIComponent(currentSessionId)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            } else {
                const res = await fetch(`${API_BASE}/chat-history`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    const saved = await res.json();
                    const oldId = sessionToSync.id;
                    sessionToSync.id = saved.id;
                    sessionToSync.backendSynced = true;
                    sessionToSync.updatedAt = saved.updated_at || sessionToSync.updatedAt;
                    currentSessionId = saved.id;
                    chatHistory.forEach(s => {
                        if (s.id === oldId) s.id = saved.id;
                    });
                    localStorage.setItem('cieverse_chat_history', JSON.stringify(chatHistory));
                    renderHistorySidebar();
                }
            }
        } catch (err) {
            console.log('Sync err:', err);
        }
    }

    function renderHistorySidebar() {
        chatHistoryContainer.innerHTML = '';
        if (chatHistory.length === 0) {
            chatHistoryContainer.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 13px;">No chats yet</div>`;
            return;
        }

        const now = new Date();
        const today = [];
        const yesterday = [];
        const older = [];

        chatHistory.forEach(session => {
            const date = new Date(session.updatedAt);
            const diffTime = Math.abs(now - date);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays <= 1) today.push(session);
            else if (diffDays <= 2) yesterday.push(session);
            else older.push(session);
        });

        const createGroup = (title, items) => {
            if (items.length === 0) return;
            const groupDiv = document.createElement('div');
            groupDiv.className = 'chat-history-group';
            
            const header = document.createElement('div');
            header.className = 'group-title';
            header.textContent = title;
            groupDiv.appendChild(header);
            
            items.forEach(session => {
                const itemDiv = document.createElement('div');
                itemDiv.className = `chat-history-item ${session.id === currentSessionId ? 'active' : ''}`;
                itemDiv.style.display = 'flex';
                itemDiv.style.alignItems = 'center';
                itemDiv.style.justifyContent = 'space-between';
                itemDiv.style.width = 'calc(100% - 24px)';
                itemDiv.style.margin = '2px 12px';
                itemDiv.style.padding = '8px 10px';
                itemDiv.style.borderRadius = 'var(--border-radius-sm)';
                itemDiv.style.transition = 'var(--transition-smooth)';
                itemDiv.style.position = 'relative';
                
                const titleBtn = document.createElement('button');
                titleBtn.className = 'chat-history-title-btn';
                titleBtn.style.display = 'flex';
                titleBtn.style.alignItems = 'center';
                titleBtn.style.gap = '8px';
                titleBtn.style.background = 'none';
                titleBtn.style.border = 'none';
                titleBtn.style.padding = '0';
                titleBtn.style.color = 'inherit';
                titleBtn.style.font = 'inherit';
                titleBtn.style.textAlign = 'left';
                titleBtn.style.flexGrow = '1';
                titleBtn.style.overflow = 'hidden';
                titleBtn.style.cursor = 'pointer';
                titleBtn.innerHTML = `<i data-lucide="message-square" style="width:14px; height:14px; flex-shrink:0;"></i><span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(session.title)}</span>`;
                
                titleBtn.addEventListener('click', () => {
                    loadChatSession(session.id);
                });
                
                itemDiv.appendChild(titleBtn);
                
                // Actions container
                const actionsDiv = document.createElement('div');
                actionsDiv.className = 'chat-item-actions';
                actionsDiv.style.display = 'none';
                actionsDiv.style.alignItems = 'center';
                actionsDiv.style.gap = '6px';
                
                const renameBtn = document.createElement('button');
                renameBtn.className = 'btn-chat-action rename-btn';
                renameBtn.style.cursor = 'pointer';
                renameBtn.style.background = 'none';
                renameBtn.style.border = 'none';
                renameBtn.style.padding = '2px';
                renameBtn.style.color = 'var(--text-secondary)';
                renameBtn.innerHTML = `<i data-lucide="edit-3" style="width:12px; height:12px;"></i>`;
                renameBtn.title = 'Rename Chat';
                renameBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    renameChatSession(session.id);
                });
                
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'btn-chat-action delete-btn';
                deleteBtn.style.cursor = 'pointer';
                deleteBtn.style.background = 'none';
                deleteBtn.style.border = 'none';
                deleteBtn.style.padding = '2px';
                deleteBtn.style.color = 'var(--text-secondary)';
                deleteBtn.innerHTML = `<i data-lucide="trash-2" style="width:12px; height:12px;"></i>`;
                deleteBtn.title = 'Delete Chat';
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteChatSession(session.id);
                });
                
                actionsDiv.appendChild(renameBtn);
                actionsDiv.appendChild(deleteBtn);
                itemDiv.appendChild(actionsDiv);
                
                // Show actions on hover / active
                itemDiv.addEventListener('mouseenter', () => {
                    actionsDiv.style.display = 'flex';
                });
                itemDiv.addEventListener('mouseleave', () => {
                    if (session.id !== currentSessionId) {
                        actionsDiv.style.display = 'none';
                    }
                });
                if (session.id === currentSessionId) {
                    actionsDiv.style.display = 'flex';
                }
                
                groupDiv.appendChild(itemDiv);
            });
            chatHistoryContainer.appendChild(groupDiv);
        };
 
        createGroup('Today', today);
        createGroup('Yesterday', yesterday);
        createGroup('Older Chats', older);
        lucide.createIcons();
    }

    function renameChatSession(id) {
        const session = chatHistory.find(s => s.id === id);
        if (!session) return;
        
        const newTitle = prompt("Enter new chat title:", session.title);
        if (newTitle === null) return;
        
        const trimmed = newTitle.trim();
        if (!trimmed) {
            alert("Chat title cannot be empty.");
            return;
        }
        
        session.title = trimmed;
        session.updatedAt = new Date().toISOString();
        
        localStorage.setItem('cieverse_chat_history', JSON.stringify(chatHistory));
        renderHistorySidebar();
        
        // Sync rename to SQLite backend
        fetch(`${API_BASE}/chat-history/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: trimmed,
                messages: session.messages
            })
        }).then(res => {
            if (res.ok) showToast("Chat renamed successfully.");
        }).catch(err => console.error("Rename sync err:", err));
    }

    function deleteChatSession(id) {
        if (!confirm("Are you sure you want to delete this chat thread?")) return;
        
        // Sync delete to SQLite backend
        fetch(`${API_BASE}/chat-history/${id}`, {
            method: 'DELETE'
        }).then(res => {
            if (res.ok) showToast("Chat deleted successfully.");
        }).catch(err => console.error("Delete sync err:", err));
        
        chatHistory = chatHistory.filter(s => s.id !== id);
        localStorage.setItem('cieverse_chat_history', JSON.stringify(chatHistory));
        
        if (id === currentSessionId) {
            startNewChat();
        } else {
            renderHistorySidebar();
        }
    }

    function startNewChat() {
        currentSessionId = null;
        messageLog.innerHTML = '';
        welcomeScreen.style.display = 'flex';
        renderSuggestedQuestions();
        chatInput.value = '';
        autocompleteDropdown.style.display = 'none';
        
        document.querySelectorAll('.chat-history-item').forEach(item => item.classList.remove('active'));
    }

    function loadChatSession(id) {
        const session = chatHistory.find(s => s.id === id);
        if (!session) return;
        
        currentSessionId = id;
        welcomeScreen.style.display = 'none';
        messageLog.innerHTML = '';
        
        session.messages.forEach(msg => {
            appendMessageBubble(msg.role, msg.content, msg.timestamp, false);
            if (msg.navigation) renderNavigationCard(msg.navigation, false);
            if (msg.recommendations) renderAILiveRecommendations(msg.recommendations);
            if (msg.role === 'assistant' && msg.relatedQuestions && session.messages[session.messages.length - 1] === msg) {
                renderRelatedChips(msg.relatedQuestions);
            }
        });
        
        renderHistorySidebar();
        autoScroll();
    }

    function loadChatHistory() {
        const stored = localStorage.getItem('cieverse_chat_history');
        chatHistory = stored ? JSON.parse(stored) : [];
        renderHistorySidebar();
    }

    function clearAllHistory() {
        if (confirm('Are you sure you want to delete all chat history?')) {
            chatHistory = [];
            localStorage.removeItem('cieverse_chat_history');
            startNewChat();
            fetch(`${API_BASE}/chat-history`, { method: 'DELETE' }).catch(err => console.log(err));
        }
    }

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
        
        setTimeout(() => {
            try {
                const map = L.map(mapId, { zoomControl: false, attributionControl: false }).setView(nav.coordinates, 16);
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
                L.marker(nav.coordinates).addTo(map).bindPopup(nav.name).openPopup();
                map.invalidateSize();
            } catch(e) {
                mapContainer.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted);">Map canvas failed to load</div>`;
            }
        }, 100);
    }

    function renderRelatedChips(questions) {
        document.querySelectorAll('.related-chips-container').forEach(c => c.remove());
        const container = document.createElement('div');
        container.className = 'related-chips-container';
        
        questions.forEach(q => {
            const chip = document.createElement('button');
            chip.className = 'related-chip';
            chip.textContent = q;
            chip.addEventListener('click', () => sendUserQuery(q));
            container.appendChild(chip);
        });
        messageLog.appendChild(container);
    }

    function speakText(text) {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const cleanText = text.replace(/[*#`_\-]/g, '').replace(/\[.*\]\(.*\)/g, '');
        const utterance = new SpeechSynthesisUtterance(cleanText);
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

    init();
});
