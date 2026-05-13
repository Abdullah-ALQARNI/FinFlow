// app.js - main application entry point
// handles the login/register flow, then loads the actual app
// also has all the shared utility functions

// toast notifications - using notyf library
let notyf;

function initToast() {
    notyf = new Notyf({
        duration: 3500,
        position: { x: 'right', y: 'top' },
        ripple: true,
        dismissible: true,
        types: [
            {
                type: 'success',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                icon: { className: 'notyf__icon--success', tagName: 'i' }
            },
            {
                type: 'error',
                background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                icon: { className: 'notyf__icon--error', tagName: 'i' }
            },
            {
                type: 'info',
                background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                icon: false
            },
            {
                type: 'warning',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                icon: false
            }
        ]
    });
}

function showToast(message, type = 'success') {
    if (!notyf) initToast();

    switch (type) {
        case 'success': notyf.success(message); break;
        case 'error': notyf.error(message); break;
        case 'info': notyf.open({ type: 'info', message }); break;
        case 'warning': notyf.open({ type: 'warning', message }); break;
        default: notyf.success(message);
    }
}

// format money - always use pounds
function formatCurrency(amount, showSign = false) {
    const formatted = `£${Math.abs(amount).toFixed(2)}`;
    if (showSign && amount !== 0) {
        return amount >= 0 ? `+${formatted}` : `-${formatted}`;
    }
    return formatted;
}

// format date using dayjs
function formatDate(dateStr) {
    return dayjs(dateStr).format('MMM D, YYYY');
}

// format relative date like "2 days ago"
function formatRelativeDate(dateStr) {
    return dayjs(dateStr).fromNow();
}

// category icon lookup - checks merchant name first, then falls back 2 category default
function getCategoryIcon(category, context = '') {
    const ctx = (context || '').toLowerCase();

    // merchant-specific overrides - cool lil touch
    const merchantOverrides = {
        'netflix': 'film',
        'spotify': 'music',
        'amazon prime': 'clapperboard',
        'disney': 'clapperboard',
        'uber': 'car',
        'lyft': 'car',
        'bolt': 'car',
        'puregym': 'dumbbell',
        'gym': 'dumbbell',
        'fitness': 'dumbbell',
        'starbucks': 'coffee',
        'costa': 'coffee',
        'pret': 'coffee',
        'amazon': 'shopping-cart',
        'ebay': 'shopping-cart',
        'tesco': 'shopping-basket',
        'sainsbury': 'shopping-basket',
        'asda': 'shopping-basket',
        'aldi': 'shopping-basket'
    };

    // check if any merchant keyword matches
    for (const [merchant, icon] of Object.entries(merchantOverrides)) {
        if (ctx.includes(merchant)) return icon;
    }

    // fallback 2 category defaults
    const categoryIcons = {
        'Groceries': 'shopping-basket',
        'Transport': 'car',
        'Dining': 'utensils',
        'Entertainment': 'clapperboard',
        'Utilities': 'zap',
        'Subscriptions': 'refresh-cw',
        'Health': 'heart-pulse',
        'Shopping': 'shopping-bag',
        'Income': 'trending-up',
        'Other': 'package'
    };

    return categoryIcons[category] || 'package';
}

// render a category icon with a tinted background wrapper
function renderCategoryIcon(category, size = 18, context = '') {
    const iconName = getCategoryIcon(category, context);
    const color = getCategoryColor(category);

    // 15% opacity bg 4 the icon wrapper
    const bgStyle = `background: ${color}15; color: ${color};`;

    return `
        <div class="category-icon-wrapper" style="${bgStyle}" title="${category}${context ? ': ' + context : ''}">
            <i data-lucide="${iconName}" style="width: ${size}px; height: ${size}px;"></i>
        </div>
    `;
}

// get the colour 4 each category
function getCategoryColor(category) {
    const colors = {
        'Groceries': '#10b981',
        'Transport': '#3b82f6',
        'Dining': '#f97316',
        'Entertainment': '#a855f7',
        'Utilities': '#eab308',
        'Subscriptions': '#ec4899',
        'Health': '#14b8a6',
        'Shopping': '#8b5cf6',
        'Income': '#22c55e',
        'Other': '#94a3b8'
    };
    return colors[category] || '#94a3b8';
}

// badge class 4 each category
function getCategoryBadgeClass(category) {
    const classes = {
        'Groceries': 'badge-green',
        'Transport': 'badge-blue',
        'Dining': 'badge-orange',
        'Entertainment': 'badge-purple',
        'Utilities': 'badge-yellow',
        'Subscriptions': 'badge-pink',
        'Health': 'badge-green',
        'Shopping': 'badge-purple',
        'Income': 'badge-green',
        'Other': 'badge-gray'
    };
    return classes[category] || 'badge-gray';
}

// all the categories u can pick from
const categories = [
    'Groceries',
    'Transport',
    'Dining',
    'Entertainment',
    'Utilities',
    'Subscriptions',
    'Health',
    'Shopping',
    'Income',
    'Other'
];

// modal management
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

// init modals - close on backdrop click n close button
function initModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal.id);
        });
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) closeModal(modal.id);
        });
    });
}

// CSV import setup
function initImport() {
    const importBtn = document.getElementById('importBtn');
    const fileInput = document.getElementById('csvFileInput');
    const uploadArea = document.getElementById('uploadArea');

    if (importBtn) importBtn.addEventListener('click', () => openModal('importModal'));

    if (fileInput) {
        fileInput.addEventListener('change', handleFileSelect);
    }

    // drag n drop support
    if (uploadArea) {
        uploadArea.addEventListener('click', () => fileInput?.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file) processFile(file);
        });
    }
}

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) processFile(file);
}

// process the uploaded file - CSV or PDF
async function processFile(file) {
    const isPDF = file.name.toLowerCase().endsWith('.pdf');
    const isCSV = file.name.toLowerCase().endsWith('.csv');

    if (!isPDF && !isCSV) {
        showToast('Please upload a CSV or PDF file', 'error');
        return;
    }

    // loading state
    const uploadArea = document.getElementById('uploadArea');
    if (uploadArea) {
        uploadArea.innerHTML = `
            <div class="loading-spinner"></div>
            <p style="margin-top: 1rem;">Analyzing ${file.name}...</p>
            <p style="color: var(--text-tertiary); font-size: var(--text-sm);">This may take a moment</p>
        `;
    }

    try {
        let transactions = [];
        // check if smart mode is toggled on
        const isSmartMode = document.getElementById('smartModeToggle')?.checked;

        if (isPDF) {
            transactions = await pdfParser.parsePDF(file);
        } else {
            const reader = new FileReader();
            transactions = await new Promise((resolve, reject) => {
                reader.onload = (e) => {
                    try {
                        resolve(csvParser.parseCSV(e.target.result));
                    } catch (err) {
                        reject(err);
                    }
                };
                reader.onerror = () => reject(new Error('Error reading file'));
                reader.readAsText(file);
            });
        }

        if (transactions.length === 0) {
            showToast('No transactions found in file', 'warning');
            resetUploadArea();
            return;
        }

        // apply smart categorization if enabled
        if (isSmartMode) {
            transactions = await csvParser.smartCategorize(transactions);
        }

        showImportPreview(transactions, file.name);

    } catch (error) {
        console.error('file processing error:', error);
        showToast(error.message || 'Error processing file', 'error');
        resetUploadArea();
    }
}

function resetUploadArea() {
    const uploadArea = document.getElementById('uploadArea');
    if (uploadArea) {
        uploadArea.innerHTML = `
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <p style="margin-top: 1rem;"><strong>Click to upload</strong> or drag and drop</p>
            <p style="color: var(--text-tertiary); font-size: var(--text-sm);">PDF or CSV bank statements</p>
        `;
    }
}

// show a preview of what we're about 2 import
function showImportPreview(transactions, fileName) {
    const previewContainer = document.getElementById('importPreview');
    if (!previewContainer) return;

    const sample = transactions.slice(0, 5);
    const totalIncome = transactions.filter(t => t.direction === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions.filter(t => t.direction === 'expense').reduce((s, t) => s + t.amount, 0);

    previewContainer.innerHTML = `
        <div class="import-summary" style="margin-bottom: 1rem;">
            <h4 style="margin-bottom: 0.5rem;">File: ${fileName}</h4>
            <p style="color: var(--text-secondary);">${transactions.length} transactions found</p>
            <div style="display: flex; gap: 1rem; margin-top: 0.5rem;">
                <span style="color: var(--success-500);">Income: ${formatCurrency(totalIncome)}</span>
                <span style="color: var(--danger-500);">Expenses: ${formatCurrency(totalExpense)}</span>
            </div>
        </div>
        <div class="import-preview-table" style="max-height: 200px; overflow-y: auto;">
            <table class="table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Category</th>
                        <th style="text-align: right">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${sample.map(t => `
                        <tr>
                            <td>${formatDate(t.date)}</td>
                            <td>${t.descriptionRaw.substring(0, 30)}${t.descriptionRaw.length > 30 ? '...' : ''}</td>
                            <td><span class="badge ${getCategoryBadgeClass(t.category)}">${t.category}</span></td>
                            <td style="text-align: right; color: ${t.direction === 'income' ? 'var(--success-500)' : 'var(--danger-500)'}">
                                ${t.direction === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                            </td>
                        </tr>
                    `).join('')}
                    ${transactions.length > 5 ? `
                        <tr>
                            <td colspan="4" style="text-align: center; color: var(--text-tertiary);">
                                ... and ${transactions.length - 5} more transactions
                            </td>
                        </tr>
                    ` : ''}
                </tbody>
            </table>
        </div>
        <div style="display: flex; gap: 0.5rem; margin-top: 1rem; justify-content: flex-end;">
            <button class="btn btn-secondary" onclick="cancelImport()">Cancel</button>
            <button class="btn btn-primary" onclick="confirmImport()">Import ${transactions.length} Transactions</button>
        </div>
    `;

    // stash em 4 later
    window.pendingImportTransactions = transactions;
}

function cancelImport() {
    const previewContainer = document.getElementById('importPreview');
    if (previewContainer) previewContainer.innerHTML = '';
    window.pendingImportTransactions = null;
    closeModal('importModal');

    const fileInput = document.getElementById('csvFileInput');
    if (fileInput) fileInput.value = '';
}

// actually import the transactions into the db
async function confirmImport() {
    const transactions = window.pendingImportTransactions;
    if (!transactions || transactions.length === 0) return;

    const importBtn = document.querySelector('#importPreview .btn-primary');
    if (importBtn) {
        importBtn.disabled = true;
        importBtn.textContent = 'Importing...';
    }

    try {
        // add userId 2 each transaction b4 importing
        const userId = auth.getUserId();
        transactions.forEach(t => { t.userId = userId; });

        const count = await csvParser.importTransactions(transactions);
        showToast(`Successfully imported ${count} transactions`, 'success');

        // detect subscriptions after import
        await subscriptionDetector.detectSubscriptions();

        cancelImport();
        router.handleRoute();

    } catch (error) {
        console.error('import error:', error);
        showToast('Error importing transactions', 'error');

        if (importBtn) {
            importBtn.disabled = false;
            importBtn.textContent = `Import ${transactions.length} Transactions`;
        }
    }
}

// export data 2 CSV - pretty handy 4 sharing
async function exportToCSV() {
    try {
        const userId = auth.getUserId();
        const transactions = await db.getUserTransactions(userId);
        if (transactions.length === 0) {
            showToast('No transactions to export', 'warning');
            return;
        }

        const headers = ['Date', 'Description', 'Category', 'Amount', 'Type'];
        const rows = transactions.map(t => [
            t.date,
            `"${t.descriptionRaw.replace(/"/g, '""')}"`,
            t.category,
            t.amount,
            t.direction
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(r => r.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `finflow-transactions-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('CSV Report exported', 'success');
    } catch (error) {
        console.error('csv export error:', error);
        showToast('Error exporting CSV', 'error');
    }
}

// download report - generates a basic summary report
// TODO: make this fancier with charts n stuff
async function downloadReport() {
    try {
        const userId = auth.getUserId();
        const transactions = await db.getUserTransactions(userId);
        const budgets = await db.getUserBudgets(userId);

        if (transactions.length === 0) {
            showToast('No data to generate report', 'warning');
            return;
        }

        const now = new Date();
        const monthName = now.toLocaleString('default', { month: 'long', year: 'numeric' });
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

        const monthTxns = transactions.filter(t => t.date >= monthStart && t.date <= monthEnd);
        const income = monthTxns.filter(t => t.direction === 'income').reduce((s, t) => s + t.amount, 0);
        const expense = monthTxns.filter(t => t.direction === 'expense').reduce((s, t) => s + t.amount, 0);

        // spending by category
        const spending = {};
        monthTxns.filter(t => t.direction === 'expense').forEach(t => {
            spending[t.category] = (spending[t.category] || 0) + t.amount;
        });

        let report = `FinFlow Monthly Report - ${monthName}\n`;
        report += `${'='.repeat(50)}\n\n`;
        report += `Total Income:   £${income.toFixed(2)}\n`;
        report += `Total Expenses: £${expense.toFixed(2)}\n`;
        report += `Net Amount:     £${(income - expense).toFixed(2)}\n`;
        report += `Savings Rate:   ${income > 0 ? ((income - expense) / income * 100).toFixed(1) : '0'}%\n\n`;
        report += `Spending by Category:\n`;
        report += `${'-'.repeat(30)}\n`;

        Object.entries(spending)
            .sort((a, b) => b[1] - a[1])
            .forEach(([cat, amount]) => {
                report += `  ${cat.padEnd(20)} £${amount.toFixed(2)}\n`;
            });

        if (budgets.length > 0) {
            report += `\nBudget Status:\n`;
            report += `${'-'.repeat(30)}\n`;
            budgets.forEach(b => {
                const spent = spending[b.category] || 0;
                const pct = Math.round((spent / b.limitAmount) * 100);
                report += `  ${b.category.padEnd(20)} ${pct}% used (£${spent.toFixed(2)} / £${b.limitAmount.toFixed(2)})\n`;
            });
        }

        report += `\n${'='.repeat(50)}\n`;
        report += `Generated by FinFlow on ${new Date().toLocaleString()}\n`;

        const blob = new Blob([report], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finflow-report-${now.toISOString().split('T')[0]}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Report downloaded', 'success');
    } catch (error) {
        console.error('report error:', error);
        showToast('Error generating report', 'error');
    }
}

// register all the page routes
function registerRoutes() {
    router.register('dashboard', renderDashboard);
    router.register('transactions', renderTransactions);
    router.register('budgets', renderBudgets);
    router.register('subscriptions', renderSubscriptions);
    router.register('analytics', renderAnalytics);
    router.register('settings', renderSettings);
    router.register('chat', renderChat);
}

// ----- LOGIN / REGISTER FLOW -----
// this handles showing the login page first, then loading the app once ur in

function setupAuthForms() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const showRegisterLink = document.getElementById('showRegister');
    const showLoginLink = document.getElementById('showLogin');

    if (showRegisterLink) {
        showRegisterLink.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('loginPage').style.display = 'none';
            document.getElementById('registerPage').style.display = 'block';
        });
    }

    if (showLoginLink) {
        showLoginLink.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('registerPage').style.display = 'none';
            document.getElementById('loginPage').style.display = 'block';
        });
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('loginUsername').value.trim();
            const password = document.getElementById('loginPassword').value;

            if (!email || !password) {
                showToast('Please complete all fields', 'error');
                return;
            }

            try {
                await auth.login(email, password);
                showToast('Welcome back!', 'success');
                loadApp();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('registerName').value.trim();
            const email = document.getElementById('registerEmail').value.trim();
            const password = document.getElementById('registerPassword').value;
            const confirmPassword = document.getElementById('registerConfirmPassword').value;

            if (!name || !email || !password) {
                showToast('Please complete all fields', 'error');
                return;
            }

            if (password !== confirmPassword) {
                showToast('Passwords do not match', 'error');
                return;
            }

            if (password.length < 6) {
                showToast('Password must be at least 6 characters', 'error');
                return;
            }

            try {
                await auth.register(name, email, password);
                showToast('Account created successfully!', 'success');
                loadApp();
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }
}

// load the actual app after login
function loadApp() {
    // hide auth pages
    const loginPage = document.getElementById('loginPage');
    const registerPage = document.getElementById('registerPage');
    const appContainer = document.getElementById('appContainer');

    if (loginPage) loginPage.style.display = 'none';
    if (registerPage) registerPage.style.display = 'none';
    if (appContainer) appContainer.style.display = 'flex';

    // init everything
    initModals();
    initImport();
    registerRoutes();

    // init demo data 4 new users
    const userId = auth.getUserId();
    db.initializeDemoData(userId);

    // set the groq API key if not set yet
    db.getSetting('groq_api_key').then(apiKey => {
        if (!apiKey) {
            db.setSetting('groq_api_key', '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');
        }
    });

    router.init();

    // init lucide icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // setup logout btn
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await auth.logout();
            location.reload();
        });
    }

    console.log('[App] loaded, user:', auth.getUserId());
}

// main init - runs on page load
async function initApp() {
    console.log('[App] starting up...');

    try {
        // db first
        await db.init();

        // theme
        themeManager.init();

        // toast
        initToast();

        // check if they're already logged in from a previous session
        // supabase stores the token in localStorage so this works after page refresh too
        const loggedIn = await auth.restoreSession();

        if (loggedIn) {
            loadApp();
        } else {
            // show login page
            document.getElementById('loginPage').style.display = 'block';
            document.getElementById('appContainer').style.display = 'none';
            setupAuthForms();
        }

        console.log('[App] init done');

    } catch (error) {
        console.error('[App] init error:', error);
        showToast('Error starting app', 'error');
    }
}

// go!
document.addEventListener('DOMContentLoaded', initApp);
