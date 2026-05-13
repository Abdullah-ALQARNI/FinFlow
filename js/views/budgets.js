// views/budgets.js - budget management page
// full CRUD - add, edit, delete budgets
// shows progress bars n status cards

let editingBudgetId = null;

async function renderBudgets() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    // get budgets n transactions 4 the current user
    const userId = auth.getUserId();
    const budgets = await db.getUserBudgets(userId);
    const transactions = await db.getUserTransactions(userId);

    // get this months expenses
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    const monthTransactions = transactions.filter(t =>
        t.date >= monthStart && t.date <= monthEnd && t.direction === 'expense'
    );

    // spending by category
    const spendingByCategory = {};
    monthTransactions.forEach(t => {
        spendingByCategory[t.category] = (spendingByCategory[t.category] || 0) + t.amount;
    });

    // add spending data 2 budgets
    const budgetsWithSpending = budgets.map(b => {
        const spent = spendingByCategory[b.category] || 0;
        const percentage = (spent / b.limitAmount) * 100;
        const remaining = b.limitAmount - spent;
        return {
            ...b,
            spent,
            percentage: Math.min(100, percentage),
            remaining,
            status: percentage > 100 ? 'over' : percentage > 80 ? 'warning' : 'ok'
        };
    }).sort((a, b) => b.percentage - a.percentage);

    // overview stats
    const onTrack = budgetsWithSpending.filter(b => b.status === 'ok').length;
    const warning = budgetsWithSpending.filter(b => b.status === 'warning').length;
    const overBudget = budgetsWithSpending.filter(b => b.status === 'over').length;

    container.innerHTML = `
        <div class="view-container">
            <!-- header -->
            <div class="view-header animate-fade-in-up">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem;">
                    <div>
                        <h1 class="view-title">Budget</h1>
                        <p class="view-subtitle">${now.toLocaleString('default', { month: 'long', year: 'numeric' })}</p>
                    </div>
                    <button class="btn btn-primary" onclick="openAddBudgetModal()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 5v14M5 12h14"/>
                        </svg>
                        Set Budget
                    </button>
                </div>
            </div>

            <!-- overview cards -->
            <div class="overview-grid animate-fade-in-up" style="animation-delay: 0.1s">
                <div class="overview-card success">
                    <div class="overview-card-header">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                            <path d="m9 11 3 3L22 4"/>
                        </svg>
                        <p>On Track</p>
                    </div>
                    <div class="overview-card-value">${onTrack}</div>
                    <div class="overview-card-label">categories within budget</div>
                </div>
                <div class="overview-card warning">
                    <div class="overview-card-header">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                            <path d="M12 9v4M12 17h.01"/>
                        </svg>
                        <p>Warning</p>
                    </div>
                    <div class="overview-card-value">${warning}</div>
                    <div class="overview-card-label">approaching limit</div>
                </div>
                <div class="overview-card danger">
                    <div class="overview-card-header">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M12 8v4M12 16h.01"/>
                        </svg>
                        <p>Over Budget</p>
                    </div>
                    <div class="overview-card-value">${overBudget}</div>
                    <div class="overview-card-label">exceeded limit</div>
                </div>
            </div>

            <!-- budget cards -->
            ${budgetsWithSpending.length > 0 ? `
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem;">
                    ${budgetsWithSpending.map((b, i) => `
                        <div class="budget-card card-hover animate-fade-in-up" style="animation-delay: ${0.15 + i * 0.05}s" onclick="openEditBudgetModal(${b.id})">
                            <div class="budget-header">
                                <div class="budget-info">
                                    ${renderCategoryIcon(b.category, 20)}
                                    <div>
                                        <div class="budget-name">
                                            ${b.category}
                                            ${b.status === 'over' ? `
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--danger-500)" stroke-width="2">
                                                    <circle cx="12" cy="12" r="10"/>
                                                    <path d="M12 8v4M12 16h.01"/>
                                                </svg>
                                            ` : b.status === 'warning' ? `
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--warning-500)" stroke-width="2">
                                                    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                                                    <path d="M12 9v4M12 17h.01"/>
                                                </svg>
                                            ` : `
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--success-500)" stroke-width="2">
                                                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                                                    <path d="m9 11 3 3L22 4"/>
                                                </svg>
                                            `}
                                        </div>
                                        <div class="budget-spent">${formatCurrency(b.spent)} of ${formatCurrency(b.limitAmount)}</div>
                                    </div>
                                </div>
                                <div class="budget-percentage">
                                    <div class="value" style="color: ${b.status === 'over' ? 'var(--danger-500)' : b.status === 'warning' ? 'var(--warning-500)' : 'var(--success-500)'};">
                                        ${Math.round(b.percentage)}%
                                    </div>
                                    <div class="remaining" style="color: ${b.remaining < 0 ? 'var(--danger-500)' : 'var(--text-secondary)'};">
                                        ${b.remaining >= 0 ? `${formatCurrency(b.remaining)} left` : `${formatCurrency(Math.abs(b.remaining))} over`}
                                    </div>
                                </div>
                            </div>
                            <div class="progress-bar" style="margin-top: 1rem;">
                                <div class="progress-bar-fill ${b.status === 'over' ? 'danger' : b.status === 'warning' ? 'warning' : 'success'}"
                                    style="width: ${Math.min(100, b.percentage)}%;"></div>
                            </div>
                            ${b.status !== 'ok' ? `
                                <div class="budget-alert ${b.status === 'over' ? 'danger' : 'warning'}">
                                    ${b.status === 'over'
                        ? `⚠️ You've exceeded this budget by ${formatCurrency(Math.abs(b.remaining))}`
                        : `⚡ You've used ${Math.round(b.percentage)}% of this budget`}
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
            ` : `
                <div class="card animate-fade-in-up" style="animation-delay: 0.15s">
                    <div class="empty-state">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M12 6v6l4 2"/>
                        </svg>
                        <h3>No budgets set</h3>
                        <p>Create budgets to track your spending by category</p>
                        <button class="btn btn-primary" onclick="openAddBudgetModal()">Set Your First Budget</button>
                    </div>
                </div>
            `}
        </div>

        <!-- add/edit budget modal -->
        <div class="modal" id="budgetModal">
            <div class="modal-content">
                <div class="modal-header">
                    <h2 id="budgetModalTitle">Set Budget</h2>
                    <button class="icon-btn" data-close-modal>&times;</button>
                </div>
                <div class="modal-body">
                    <form id="budgetForm" onsubmit="handleBudgetSubmit(event)">
                        <div class="form-group">
                            <label class="form-label">Category</label>
                            <select class="form-select" id="budgetCategory" required>
                                ${categories.filter(c => c !== 'Income').map(cat => `
                                    <option value="${cat}">${getCategoryIcon(cat)} ${cat}</option>
                                `).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Monthly Limit (£)</label>
                            <input type="number" class="form-input" id="budgetLimit" step="0.01" min="1" placeholder="0.00" required>
                        </div>
                        <div id="budgetWarning"></div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
                    <button type="submit" form="budgetForm" class="btn btn-primary">Save Budget</button>
                </div>
            </div>
        </div>
    `;

    initModals();

    // check if category already has a budget when changing dropdown
    const catSelect = document.getElementById('budgetCategory');
    if (catSelect) {
        catSelect.addEventListener('change', async (e) => {
            const category = e.target.value;
            const userId = auth.getUserId();
            const allBudgets = await db.getUserBudgets(userId);
            const existing = allBudgets.find(b => b.category === category);
            const warningEl = document.getElementById('budgetWarning');
            if (existing && (!editingBudgetId || existing.id !== editingBudgetId)) {
                warningEl.innerHTML = `
                    <div class="alert alert-info" style="margin-top: 1rem; padding: 0.75rem;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 0.5rem;">
                            <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
                        </svg>
                        <span>Budget already exists 4 ${category}. Saving will update the limit.</span>
                    </div>
                `;
            } else {
                warningEl.innerHTML = '';
            }
        });
    }

    if (typeof lucide !== 'undefined') {
        setTimeout(() => lucide.createIcons(), 50);
    }
}

function openAddBudgetModal() {
    editingBudgetId = null;
    document.getElementById('budgetModalTitle').textContent = 'Set Budget';
    document.getElementById('budgetForm').reset();
    openModal('budgetModal');

    // make sure delete btn isnt showing
    const footer = document.querySelector('#budgetModal .modal-footer');
    footer.innerHTML = `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="budgetForm" class="btn btn-primary">Save Budget</button>
    `;
    initModals();
}

async function openEditBudgetModal(id) {
    editingBudgetId = id;
    const budget = await db.get('budgets', id);

    if (budget) {
        document.getElementById('budgetModalTitle').textContent = 'Edit Budget';
        document.getElementById('budgetCategory').value = budget.category;
        document.getElementById('budgetLimit').value = budget.limitAmount;

        // show delete btn in footer
        const footer = document.querySelector('#budgetModal .modal-footer');
        footer.innerHTML = `
            <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
            <button type="button" class="btn btn-danger" onclick="deleteBudget(${id})">Delete</button>
            <button type="submit" form="budgetForm" class="btn btn-primary">Save Budget</button>
        `;
        initModals();

        openModal('budgetModal');
    }
}

async function handleBudgetSubmit(event) {
    event.preventDefault();

    const category = document.getElementById('budgetCategory').value;
    const limitAmount = parseFloat(document.getElementById('budgetLimit').value);
    const userId = auth.getUserId();

    try {
        // check if budget already exists 4 this category
        const allBudgets = await db.getUserBudgets(userId);
        const existing = allBudgets.find(b => b.category === category);

        if (editingBudgetId) {
            // editing existing budget
            const budget = await db.get('budgets', editingBudgetId);
            if (budget) {
                budget.category = category;
                budget.limitAmount = limitAmount;
                budget.updatedAt = Date.now();
                await db.update('budgets', budget);
                showToast('Budget updated', 'success');
            }
        } else if (existing) {
            // update existing budget 4 this category
            existing.limitAmount = limitAmount;
            existing.updatedAt = Date.now();
            await db.update('budgets', existing);
            showToast('Budget updated', 'success');
        } else {
            // create new budget
            await db.add('budgets', {
                category,
                limitAmount,
                period: 'monthly',
                userId: userId,
                createdAt: Date.now(),
                updatedAt: Date.now()
            });
            showToast('Budget created', 'success');
        }

        closeModal('budgetModal');
        renderBudgets();

    } catch (error) {
        console.error('error saving budget:', error);
        showToast('Error saving budget', 'error');
    }
}

async function deleteBudget(id) {
    if (confirm('Are you sure you want to delete this budget?')) {
        try {
            await db.delete('budgets', id);
            showToast('Budget deleted', 'success');
            closeModal('budgetModal');
            renderBudgets();
        } catch (error) {
            console.error('error deleting budget:', error);
            showToast('Error deleting budget', 'error');
        }
    }
}
