// views/transactions.js - transactions page
// shows all transactions, can add, edit n delete
// got filtering, pagination n subscription fields too

let transactionFilters = {
    search: '',
    category: ''
};

let editingTransactionId = null;
let currentPage = 1;
const pageSize = 50;

async function renderTransactions() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    const userId = auth.getUserId();
    let transactions = await db.getUserTransactions(userId);

    // apply filters
    if (transactionFilters.search) {
        const search = transactionFilters.search.toLowerCase();
        transactions = transactions.filter(t =>
            t.descriptionRaw.toLowerCase().includes(search) ||
            t.category.toLowerCase().includes(search)
        );
    }

    if (transactionFilters.category) {
        transactions = transactions.filter(t => t.category === transactionFilters.category);
    }

    // sort newest first
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    // pagination
    const totalCount = transactions.length;
    const paginatedTransactions = transactions.slice(0, currentPage * pageSize);
    const hasMore = totalCount > paginatedTransactions.length;

    // this months totals
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    const monthName = now.toLocaleString('default', { month: 'long' });

    const monthTransactions = transactions.filter(t => t.date >= monthStart && t.date <= monthEnd);
    const totalIncome = monthTransactions.filter(t => t.direction === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = monthTransactions.filter(t => t.direction === 'expense').reduce((s, t) => s + t.amount, 0);

    container.innerHTML = `
        <div class="view-container">
            <!-- header -->
            <div class="view-header animate-fade-in-up">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem;">
                    <div>
                        <h1 class="view-title">Transactions</h1>
                        <p class="view-subtitle">${transactions.length} transactions</p>
                    </div>
                    <button class="btn btn-primary" onclick="openAddTransactionModal()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 5v14M5 12h14"/>
                        </svg>
                        Add Transaction
                    </button>
                </div>
            </div>

            <!-- filters -->
            <div class="card animate-fade-in-up" style="animation-delay: 0.1s; margin-bottom: 1.5rem;">
                <div class="card-body" style="padding: 1rem;">
                    <div style="display: flex; gap: 1rem; flex-wrap: wrap; align-items: center;">
                        <div class="search-wrapper" style="flex: 1; min-width: 200px;">
                            <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"/>
                                <path d="m21 21-4.35-4.35"/>
                            </svg>
                            <input type="text" class="form-input" placeholder="Search transactions..."
                                value="${transactionFilters.search}"
                                oninput="handleTransactionSearch(event)">
                        </div>
                        <select class="form-select" style="min-width: 150px;" onchange="handleTransactionCategoryFilter(this.value)">
                            <option value="">All Categories</option>
                            ${categories.map(cat => `
                                <option value="${cat}" ${transactionFilters.category === cat ? 'selected' : ''}>${cat}</option>
                            `).join('')}
                        </select>
                    </div>
                    ${(transactionFilters.search || transactionFilters.category) ? `
                        <div style="margin-top: 0.5rem;">
                            <button class="btn btn-ghost btn-sm" onclick="clearTransactionFilters()">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M18 6 6 18M6 6l12 12"/>
                                </svg>
                                Clear filters
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>

            <!-- summary cards -->
            <div class="quick-stats animate-fade-in-up" style="animation-delay: 0.15s; margin-bottom: 1.5rem;">
                <div class="stat-card" style="background: var(--success-50);">
                    <div class="stat-card-label" style="color: var(--success-700);">Income (${monthName})</div>
                    <div class="stat-card-value" style="color: var(--success-600);">${formatCurrency(totalIncome)}</div>
                </div>
                <div class="stat-card" style="background: var(--danger-50);">
                    <div class="stat-card-label" style="color: var(--danger-700);">Expenses (${monthName})</div>
                    <div class="stat-card-value" style="color: var(--danger-600);">${formatCurrency(totalExpense)}</div>
                </div>
            </div>

            <!-- transactions table -->
            <div class="card animate-fade-in-up" style="animation-delay: 0.2s">
                ${transactions.length > 0 ? `
                    <div style="overflow-x: auto;">
                        <table class="table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Description</th>
                                    <th>Category</th>
                                    <th style="text-align: right;">Amount</th>
                                    <th style="text-align: right; width: 100px;">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${paginatedTransactions.map(t => `
                                    <tr>
                                        <td style="white-space: nowrap;">${formatDate(t.date)}</td>
                                        <td>
                                            <div style="display: flex; align-items: center; gap: 0.75rem;">
                                                ${renderCategoryIcon(t.category, 16, t.descriptionRaw)}
                                                <span>${t.descriptionRaw.length > 40 ? t.descriptionRaw.substring(0, 40) + '...' : t.descriptionRaw}</span>
                                            </div>
                                        </td>
                                        <td><span class="badge ${getCategoryBadgeClass(t.category)}">${t.category}</span></td>
                                        <td style="text-align: right; font-weight: 600; color: ${t.direction === 'income' ? 'var(--success-500)' : 'var(--danger-500)'};">
                                            ${t.direction === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                                        </td>
                                        <td>
                                            <div style="display: flex; gap: 0.25rem; justify-content: flex-end;">
                                                <button class="btn btn-ghost btn-icon" onclick="openEditTransactionModal(${t.id})" title="Edit">
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                                                    </svg>
                                                </button>
                                                <button class="btn btn-ghost btn-icon" onclick="deleteTransaction(${t.id})" title="Delete">
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                    ${hasMore ? `
                        <div style="padding: 1.5rem; display: flex; justify-content: center; border-top: 1px solid var(--border-color);">
                            <button class="btn btn-secondary card-hover" onclick="loadMoreTransactions()">
                                Load More Transactions
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="m6 9 6 6 6-6"/>
                                </svg>
                            </button>
                        </div>
                    ` : ''}
                ` : `
                    <div class="empty-state">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="7" width="20" height="14" rx="2"/>
                            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                        </svg>
                        <h3>No transactions found</h3>
                        <p>${transactionFilters.search || transactionFilters.category
            ? 'Try adjusting your filters'
            : 'Add your first transaction or import from a CSV file'}</p>
                        <div style="display: flex; gap: 0.5rem;">
                            <button class="btn btn-primary" onclick="openAddTransactionModal()">Add Transaction</button>
                            <button class="btn btn-secondary" onclick="openModal('importModal')">Import CSV</button>
                        </div>
                    </div>
                `}
            </div>
        </div>

        <!-- add/edit transaction modal -->
        <div class="modal" id="transactionModal">
            <div class="modal-content">
                <div class="modal-header">
                    <h2 id="transactionModalTitle">Add Transaction</h2>
                    <button class="icon-btn" data-close-modal>&times;</button>
                </div>
                <div class="modal-body">
                    <form id="transactionForm" onsubmit="handleTransactionSubmit(event)">
                        <div class="form-group">
                            <label class="form-label">Date</label>
                            <input type="date" class="form-input" id="txDate" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Description</label>
                            <input type="text" class="form-input" id="txDescription" placeholder="e.g., Grocery shopping" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Amount (£)</label>
                            <input type="number" class="form-input" id="txAmount" step="0.01" min="0.01" placeholder="0.00" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Type</label>
                            <select class="form-select" id="txDirection" required>
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Category</label>
                            <select class="form-select" id="txCategory" required onchange="toggleSubscriptionFields(this.value)">
                                ${categories.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
                            </select>
                        </div>
                        <div id="subscriptionFields" style="display: none; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-md); margin-top: 1rem; border: 1px solid var(--border-color);">
                            <div class="form-group" style="margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between;">
                                <label class="form-label" style="margin-bottom: 0;">Is this a recurring subscription?</label>
                                <input type="checkbox" id="txIsRecurring" style="width: 20px; height: 20px;">
                            </div>
                            <div class="form-group" id="cadenceGroup" style="margin-bottom: 0;">
                                <label class="form-label">Frequency</label>
                                <select class="form-select" id="txCadence">
                                    <option value="weekly">Weekly</option>
                                    <option value="biweekly">Bi-weekly</option>
                                    <option value="monthly" selected>Monthly</option>
                                    <option value="quarterly">Quarterly</option>
                                    <option value="annual">Annual</option>
                                </select>
                            </div>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
                    <button type="submit" form="transactionForm" class="btn btn-primary">Save Transaction</button>
                </div>
            </div>
        </div>
    `;

    initModals();

    if (typeof lucide !== 'undefined') {
        setTimeout(() => lucide.createIcons(), 50);
    }
}

// debounced search
function handleTransactionSearch(event) {
    transactionFilters.search = event.target.value;
    currentPage = 1; // reset pagination so filtered results show from the start
    clearTimeout(window.transactionSearchTimeout);
    window.transactionSearchTimeout = setTimeout(() => {
        renderTransactions();
    }, 300);
}

function handleTransactionCategoryFilter(category) {
    transactionFilters.category = category;
    currentPage = 1;
    renderTransactions();
}

function clearTransactionFilters() {
    transactionFilters = { search: '', category: '' };
    currentPage = 1;
    renderTransactions();
}

function loadMoreTransactions() {
    currentPage++;
    renderTransactions();
}

// open modal 4 adding a new transaction
function openAddTransactionModal() {
    editingTransactionId = null;
    document.getElementById('transactionModalTitle').textContent = 'Add Transaction';
    document.getElementById('transactionForm').reset();
    document.getElementById('txDate').value = new Date().toISOString().split('T')[0];
    toggleSubscriptionFields('');
    openModal('transactionModal');
}

// open modal 4 editing an existing transaction
async function openEditTransactionModal(id) {
    editingTransactionId = id;
    const transaction = await db.get('transactions', id);

    if (transaction) {
        document.getElementById('transactionModalTitle').textContent = 'Edit Transaction';
        document.getElementById('txDate').value = transaction.date;
        document.getElementById('txDescription').value = transaction.descriptionRaw;
        document.getElementById('txAmount').value = transaction.amount;
        document.getElementById('txDirection').value = transaction.direction;
        document.getElementById('txCategory').value = transaction.category;

        // populate recurring fields if they exist
        const isRecurring = document.getElementById('txIsRecurring');
        const cadence = document.getElementById('txCadence');
        if (isRecurring) isRecurring.checked = transaction.isRecurring || false;
        if (cadence) cadence.value = transaction.cadence || 'monthly';

        toggleSubscriptionFields(transaction.category);
        openModal('transactionModal');
    }
}

// show/hide subscription fields based on category
function toggleSubscriptionFields(category) {
    const fields = document.getElementById('subscriptionFields');
    if (fields) {
        fields.style.display = category === 'Subscriptions' ? 'block' : 'none';
    }
}

// handle form submit - add or edit
async function handleTransactionSubmit(event) {
    event.preventDefault();

    const date = document.getElementById('txDate').value;
    const description = document.getElementById('txDescription').value;
    const amount = parseFloat(document.getElementById('txAmount').value);
    const direction = document.getElementById('txDirection').value;
    const category = document.getElementById('txCategory').value;
    const isRecurring = document.getElementById('txIsRecurring')?.checked || false;
    const cadence = document.getElementById('txCadence')?.value || 'monthly';

    const normalized = csvParser.normalizeDescription(description);

    const transaction = {
        date,
        descriptionRaw: description,
        descriptionNorm: normalized.description,
        merchantNorm: normalized.merchant,
        amount,
        direction,
        category,
        isRecurring,
        cadence: isRecurring ? cadence : null,
        userId: auth.getUserId(),
        updatedAt: Date.now()
    };

    try {
        if (editingTransactionId) {
            // editing existing
            transaction.id = editingTransactionId;
            transaction.createdAt = (await db.get('transactions', editingTransactionId)).createdAt;
            await db.update('transactions', transaction);
            showToast('Transaction updated', 'success');
        } else {
            // adding new
            transaction.createdAt = Date.now();
            await db.add('transactions', transaction);
            showToast('Transaction added', 'success');
        }

        closeModal('transactionModal');
        renderTransactions();

        // re-detect subscriptions
        await subscriptionDetector.detectSubscriptions();

    } catch (error) {
        console.error('error saving transaction:', error);
        showToast('Error saving transaction', 'error');
    }
}

async function deleteTransaction(id) {
    if (confirm('Are you sure you want to delete this transaction?')) {
        try {
            await db.delete('transactions', id);
            showToast('Transaction deleted', 'success');
            renderTransactions();
            await subscriptionDetector.detectSubscriptions();
        } catch (error) {
            console.error('error deleting:', error);
            showToast('Error deleting transaction', 'error');
        }
    }
}
