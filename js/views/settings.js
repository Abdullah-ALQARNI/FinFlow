// views/settings.js - settings page
// app config, data management, about info
// user-scoped data stats

async function renderSettings() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    const userId = auth.getUserId();
    const transactions = await db.getUserTransactions(userId);
    const budgets = await db.getUserBudgets(userId);
    const subscriptions = await db.getUserSubscriptions(userId);
    const currentTheme = themeManager.getTheme();
    const apiKey = await db.getSetting('groq_api_key');
    const user = auth.getCurrentUser();

    container.innerHTML = `
        <div class="view-container">
            <div class="view-header animate-fade-in-up">
                <h1 class="view-title">Settings</h1>
                <p class="view-subtitle">Manage your application preferences</p>
            </div>

            <!-- user info -->
            <div class="settings-section glass-card animate-fade-in-up" style="animation-delay: 0.05s">
                <div class="settings-header">
                    <div class="settings-icon" style="background: var(--gradient-primary); color: white;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                            <circle cx="12" cy="7" r="4"/>
                        </svg>
                    </div>
                    <div>
                        <div class="settings-title">${user ? user.displayName || user.username : 'User'}</div>
                        <div class="settings-subtitle">${user ? user.email : ''}</div>
                    </div>
                </div>
            </div>

            <!-- appearance -->
            <div class="settings-section glass-card animate-fade-in-up" style="animation-delay: 0.1s">
                <div class="settings-header">
                    <div class="settings-icon" style="background: var(--gradient-purple); color: white;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="5"/>
                            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
                        </svg>
                    </div>
                    <div>
                        <div class="settings-title">Appearance</div>
                        <div class="settings-subtitle">Choose your theme</div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-xl);">
                    <div>
                        <p style="font-weight: var(--font-semibold);">Dark Mode</p>
                        <p style="font-size: var(--text-sm); color: var(--text-secondary);">Switch between light and dark themes</p>
                    </div>
                    <label class="switch">
                        <input type="checkbox" id="settingsThemeToggle" ${currentTheme === 'dark' ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                </div>
            </div>

            <!-- AI settings -->
            <div class="settings-section glass-card animate-fade-in-up" style="animation-delay: 0.15s">
                <div class="settings-header">
                    <div class="settings-icon" style="background: linear-gradient(135deg, #a855f7 0%, #ec4899 100%); color: white;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
                        </svg>
                    </div>
                    <div>
                        <div class="settings-title">AI Assistant</div>
                        <div class="settings-subtitle">Configure your AI chatbot</div>
                    </div>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Groq API Key</label>
                    <div style="display: flex; gap: 0.5rem;">
                        <input type="password" class="form-input" id="apiKeyInput"
                            value="${apiKey || ''}" placeholder="Enter your Groq API key">
                        <button class="btn btn-primary" onclick="saveApiKey()">Save</button>
                    </div>
                    <p style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: 0.5rem;">
                        Get your key from console.groq.com
                    </p>
                </div>
            </div>

            <!-- data management -->
            <div class="settings-section glass-card animate-fade-in-up" style="animation-delay: 0.2s">
                <div class="settings-header">
                    <div class="settings-icon" style="background: var(--gradient-success); color: white;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <ellipse cx="12" cy="5" rx="9" ry="3"/>
                            <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/>
                            <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/>
                        </svg>
                    </div>
                    <div>
                        <div class="settings-title">Data Management</div>
                        <div class="settings-subtitle">Manage your financial data</div>
                    </div>
                </div>

                <!-- data stats -->
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 1.5rem;">
                    <div style="text-align: center; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-xl);">
                        <p style="font-size: var(--text-2xl); font-weight: var(--font-bold);">${transactions.length}</p>
                        <p style="font-size: var(--text-sm); color: var(--text-secondary);">Transactions</p>
                    </div>
                    <div style="text-align: center; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-xl);">
                        <p style="font-size: var(--text-2xl); font-weight: var(--font-bold);">${budgets.length}</p>
                        <p style="font-size: var(--text-sm); color: var(--text-secondary);">Budgets</p>
                    </div>
                    <div style="text-align: center; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-xl);">
                        <p style="font-size: var(--text-2xl); font-weight: var(--font-bold);">${subscriptions.length}</p>
                        <p style="font-size: var(--text-sm); color: var(--text-secondary);">Subscriptions</p>
                    </div>
                </div>

                <!-- action buttons -->
                <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                    <button class="btn btn-secondary" onclick="exportData()" style="width: 100%;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7 10 12 15 17 10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        Export Data (JSON)
                    </button>
                    <button class="btn btn-secondary" onclick="exportToCSV()" style="width: 100%;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                        </svg>
                        Export Transactions (CSV)
                    </button>
                    <button class="btn btn-secondary" onclick="downloadReport()" style="width: 100%;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                            <line x1="16" y1="13" x2="8" y2="13"/>
                            <line x1="16" y1="17" x2="8" y2="17"/>
                        </svg>
                        Download Report
                    </button>
                    <div class="divider"></div>
                    <button class="btn btn-danger" onclick="clearAllData()" style="width: 100%;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                        Clear All My Data
                    </button>
                </div>
            </div>

            <!-- privacy notice -->
            <div class="privacy-notice animate-fade-in-up" style="animation-delay: 0.25s">
                <div class="privacy-icon">🔒</div>
                <div>
                    <h4>Your Data Stays Local</h4>
                    <p>All data is stored securely in your browser's IndexedDB. Nothing leaves your device except AI chat messages sent to the Groq API.</p>
                </div>
            </div>

            <!-- about -->
            <div class="settings-section glass-card animate-fade-in-up" style="animation-delay: 0.3s">
                <div class="settings-header">
                    <div class="settings-icon" style="background: var(--gradient-primary); color: white;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M12 16v-4M12 8h.01"/>
                        </svg>
                    </div>
                    <div>
                        <div class="settings-title">About</div>
                        <div class="settings-subtitle">FinFlow v1.0.0</div>
                    </div>
                </div>
                <p style="font-size: var(--text-sm); color: var(--text-secondary);">
                    FinFlow is a personal finance tracker built with vanilla HTML, CSS and JavaScript.
                    Uses IndexedDB 4 local storage, Chart.js 4 visualizations, and the Groq API 4 AI chat.
                </p>
            </div>
        </div>
    `;

    // theme toggle
    const themeToggle = document.getElementById('settingsThemeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('change', () => {
            themeManager.toggle();
        });
    }

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

// save the API key 2 settings
async function saveApiKey() {
    const key = document.getElementById('apiKeyInput').value.trim();
    if (key) {
        await db.setSetting('groq_api_key', key);
        showToast('API key saved', 'success');
    } else {
        showToast('Please enter an API key', 'error');
    }
}

// export all data as JSON
async function exportData() {
    try {
        const userId = auth.getUserId();
        const transactions = await db.getUserTransactions(userId);
        const budgets = await db.getUserBudgets(userId);
        const subscriptions = await db.getUserSubscriptions(userId);

        const data = {
            exportDate: new Date().toISOString(),
            transactions,
            budgets,
            subscriptions
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finflow-data-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Data exported successfully', 'success');
    } catch (error) {
        console.error('export error:', error);
        showToast('Error exporting data', 'error');
    }
}

// clear all data 4 this user - careful!
async function clearAllData() {
    if (confirm('Are you sure? This will delete ALL your transaction, budget, and subscription data. This action cannot be undone!')) {
        if (confirm('Seriously tho, this is permanent. Click OK to confirm.')) {
            try {
                const userId = auth.getUserId();
                const transactions = await db.getUserTransactions(userId);
                const budgets = await db.getUserBudgets(userId);
                const subscriptions = await db.getUserSubscriptions(userId);

                // delete each record one by one
                for (const t of transactions) await db.delete('transactions', t.id);
                for (const b of budgets) await db.delete('budgets', b.id);
                for (const s of subscriptions) await db.delete('subscriptions', s.id);

                showToast('All data cleared', 'success');
                renderSettings();
            } catch (error) {
                console.error('error clearing data:', error);
                showToast('Error clearing data', 'error');
            }
        }
    }
}
