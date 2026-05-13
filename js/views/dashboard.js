// views/dashboard.js - the main dashboard page
// shows a quick overview of ur finances with charts n insights

async function renderDashboard() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    container.innerHTML = `
        <div class="loading-overlay">
            <div class="loading-spinner"></div>
            <p style="margin-top: 1rem; color: var(--text-secondary);">Loading dashboard...</p>
        </div>
    `;

    try {
        // get all the data 4 the current user
        const userId = auth.getUserId();
        const transactions = await db.getUserTransactions(userId);
        const budgets = await db.getUserBudgets(userId);
        const subscriptions = await db.getUserSubscriptions(userId);

        // work out current month stats
        const now = new Date();
        const monthName = now.toLocaleString('default', { month: 'long' });
        const year = now.getFullYear();
        const monthStart = new Date(year, now.getMonth(), 1).toISOString().split('T')[0];
        const monthEnd = new Date(year, now.getMonth() + 1, 0).toISOString().split('T')[0];

        const monthTransactions = transactions.filter(t => t.date >= monthStart && t.date <= monthEnd);

        const totalIncome = monthTransactions
            .filter(t => t.direction === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const totalExpense = monthTransactions
            .filter(t => t.direction === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        const netAmount = totalIncome - totalExpense;
        const savingsRate = totalIncome > 0 ? (netAmount / totalIncome) * 100 : 0;

        // budget progress stuff
        const spendingByCategory = {};
        monthTransactions.filter(t => t.direction === 'expense').forEach(t => {
            spendingByCategory[t.category] = (spendingByCategory[t.category] || 0) + t.amount;
        });

        const budgetTotal = budgets.reduce((sum, b) => sum + b.limitAmount, 0);
        const budgetSpent = budgets.reduce((sum, b) => sum + (spendingByCategory[b.category] || 0), 0);
        const budgetPercentage = budgetTotal > 0 ? Math.min(100, (budgetSpent / budgetTotal) * 100) : 0;

        // active subs
        const activeSubscriptions = subscriptions.filter(s => s.status === 'active');
        const monthlySubCost = activeSubscriptions.reduce((sum, s) => {
            let monthly = (s.expectedAmountMin + s.expectedAmountMax) / 2;
            if (s.cadence === 'weekly') monthly *= 4.33;
            else if (s.cadence === 'annual') monthly /= 12;
            else if (s.cadence === 'quarterly') monthly /= 3;
            return sum + monthly;
        }, 0);

        // recent transactions
        const recentTransactions = transactions
            .slice()
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 5);

        container.innerHTML = `
            <div class="view-container animated-glass-bg">
                <!-- header -->
                <div class="view-header animate-fade-in-up">
                    <h1 class="view-title">Welcome back!</h1>
                    <p class="view-subtitle">${monthName} ${year} Overview</p>
                </div>

                <!-- balance hero card -->
                <div class="balance-card animate-fade-in-up" style="animation-delay: 0.1s">
                    <div class="balance-card-label">Monthly Surplus</div>
                    <div class="balance-card-value">${formatCurrency(netAmount)}</div>
                    <div class="balance-card-trend">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            ${netAmount >= 0
                ? '<path d="m18 15-6-6-6 6"/>'
                : '<path d="m18 9-6 6-6-6"/>'}
                        </svg>
                        <span>${savingsRate >= 0 ? '+' : ''}${savingsRate.toFixed(1)}% savings rate this month</span>
                    </div>
                </div>

                <!-- stats cards -->
                <div class="dashboard-grid stagger-children">
                    <!-- income -->
                    <div class="stat-card card-hover">
                        <div class="stat-card-icon" style="background: var(--gradient-success);">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <path d="m18 15-6-6-6 6"/>
                                <path d="M12 9v12"/>
                            </svg>
                        </div>
                        <div class="stat-card-label">Income</div>
                        <div class="stat-card-value">${formatCurrency(totalIncome)}</div>
                        <div class="stat-card-change positive">This month</div>
                    </div>

                    <!-- expenses -->
                    <div class="stat-card card-hover">
                        <div class="stat-card-icon" style="background: var(--gradient-danger);">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <path d="m6 9 6 6 6-6"/>
                                <path d="M12 15V3"/>
                            </svg>
                        </div>
                        <div class="stat-card-label">Expenses</div>
                        <div class="stat-card-value">${formatCurrency(totalExpense)}</div>
                        <div class="stat-card-change">This month</div>
                    </div>

                    <!-- savings rate -->
                    <div class="stat-card card-hover">
                        <div class="stat-card-icon" style="background: var(--gradient-primary);">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2h0V5z"/>
                                <path d="M2 9v1c0 1.1.9 2 2 2h1"/>
                                <path d="M16 11h0"/>
                            </svg>
                        </div>
                        <div class="stat-card-label">Savings Rate</div>
                        <div class="stat-card-value ${savingsRate >= 20 ? 'positive' : savingsRate < 0 ? 'negative' : ''}">${savingsRate.toFixed(1)}%</div>
                        <div class="stat-card-change ${savingsRate >= 20 ? 'positive' : ''}">
                            ${savingsRate >= 20 ? 'Great job!' : savingsRate >= 10 ? 'Good progress' : 'Room to improve'}
                        </div>
                    </div>

                    <!-- subscriptions -->
                    <div class="stat-card card-hover">
                        <div class="stat-card-icon" style="background: var(--gradient-warning);">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                                <path d="M12 18h.01"/>
                            </svg>
                        </div>
                        <div class="stat-card-label">Subscriptions</div>
                        <div class="stat-card-value">${activeSubscriptions.length}</div>
                        <div class="stat-card-change">${formatCurrency(monthlySubCost)}/month</div>
                    </div>
                </div>

                <!-- two column section: budget ring + AI insights -->
                <div class="two-column-grid">
                    <!-- monthly budget progress ring -->
                    <div class="glass-card animate-fade-in-up" style="padding: 1.5rem; animation-delay: 0.3s">
                        <h3 style="margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.5rem;">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/>
                                <path d="M12 6v6l4 2"/>
                            </svg>
                            Monthly Budget
                        </h3>
                        <div style="display: flex; align-items: center; gap: 2rem;">
                            <div class="circular-progress" style="width: 120px; height: 120px;">
                                <svg viewBox="0 0 100 100" width="120" height="120">
                                    <circle class="circular-progress-track" cx="50" cy="50" r="40"/>
                                    <circle class="circular-progress-fill" cx="50" cy="50" r="40"
                                        style="stroke: ${budgetPercentage > 90 ? 'var(--danger-500)' : budgetPercentage > 70 ? 'var(--warning-500)' : 'var(--success-500)'};
                                        stroke-dasharray: ${budgetPercentage * 2.51} 251; stroke-dashoffset: 0;"/>
                                </svg>
                                <span class="circular-progress-text">${Math.round(budgetPercentage)}%</span>
                            </div>
                            <div>
                                <p style="font-size: var(--text-sm); color: var(--text-secondary); margin-bottom: 0.5rem;">
                                    ${formatCurrency(budgetSpent)} of ${formatCurrency(budgetTotal)}
                                </p>
                                <p style="font-size: var(--text-lg); font-weight: var(--font-bold); color: var(--text-primary);">
                                    ${formatCurrency(Math.max(0, budgetTotal - budgetSpent))} remaining
                                </p>
                                ${budgetPercentage > 90 ? `
                                    <p style="font-size: var(--text-xs); color: var(--danger-500); margin-top: 0.5rem;">
                                        ⚠️ Budget nearly exhausted!
                                    </p>
                                ` : ''}
                            </div>
                        </div>
                    </div>

                    <!-- AI insights panel -->
                    <div class="insights-card animate-fade-in-up" style="animation-delay: 0.4s">
                        <div class="insights-header">
                            <div class="insights-icon">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
                                </svg>
                            </div>
                            <h3>AI Insights</h3>
                        </div>
                        <div class="insights-content">
                            ${generateInsights(monthTransactions, budgets, spendingByCategory, savingsRate)}
                        </div>
                        <button class="btn btn-secondary" style="margin-top: 1rem; width: 100%;" onclick="router.navigate('chat')">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                            </svg>
                            Ask AI Assistant
                        </button>
                    </div>
                </div>

                <!-- recent transactions -->
                <div class="card animate-fade-in-up" style="animation-delay: 0.5s">
                    <div class="card-header" style="display: flex; justify-content: space-between; align-items: center;">
                        <h2 class="card-title">Recent Transactions</h2>
                        <button class="btn btn-ghost btn-sm" onclick="router.navigate('transactions')">
                            View All
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M5 12h14M12 5l7 7-7 7"/>
                            </svg>
                        </button>
                    </div>
                    <div class="card-body" style="padding: 0;">
                        ${recentTransactions.length > 0 ? `
                            <div class="transaction-list">
                                ${recentTransactions.map(t => `
                                    <div class="transaction-item">
                                        <div class="transaction-info">
                                            ${renderCategoryIcon(t.category, 18, t.descriptionRaw)}
                                            <div class="transaction-details">
                                                <h4>${t.descriptionRaw.length > 30 ? t.descriptionRaw.substring(0, 30) + '...' : t.descriptionRaw}</h4>
                                                <p>${formatDate(t.date)} • ${t.category}</p>
                                            </div>
                                        </div>
                                        <div class="transaction-amount">
                                            <span class="amount ${t.direction}">${t.direction === 'income' ? '+' : '-'}${formatCurrency(t.amount)}</span>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : `
                            <div class="empty-state">
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="2" y="7" width="20" height="14" rx="2"/>
                                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                                </svg>
                                <h3>No transactions yet</h3>
                                <p>Import a CSV file to begin tracking your finances</p>
                                <button class="btn btn-primary" onclick="openModal('importModal')">Import CSV</button>
                            </div>
                        `}
                    </div>
                </div>

                <!-- download report btn -->
                <div style="margin-top: 1.5rem; text-align: right;">
                    <button class="btn btn-secondary card-hover" onclick="downloadReport()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7 10 12 15 17 10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        Download Report
                    </button>
                </div>
            </div>
        `;

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }

    } catch (error) {
        console.error('dashboard error:', error);
        container.innerHTML = `
            <div class="empty-state">
                <h3>Error loading dashboard</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// generate AI insights based on the data - shows helpful tips
function generateInsights(monthTransactions, budgets, spendingByCategory, savingsRate) {
    const insights = [];

    // savings rate check
    if (savingsRate >= 20) {
        insights.push(`<div class="insight-item"><i data-lucide="trending-up" class="insight-icon" style="color: var(--success-500)"></i> Great job! You are saving ${savingsRate.toFixed(0)}% of your income this month.</div>`);
    } else if (savingsRate < 0) {
        insights.push(`<div class="insight-item"><i data-lucide="alert-circle" class="insight-icon" style="color: var(--danger-500)"></i> You are spending more than you earn. Consider reviewing your expenses.</div>`);
    }

    // budget warnings
    for (const budget of budgets) {
        const spent = spendingByCategory[budget.category] || 0;
        const percentage = (spent / budget.limitAmount) * 100;

        if (percentage > 100) {
            insights.push(`<div class="insight-item"><i data-lucide="x-circle" class="insight-icon" style="color: var(--danger-500)"></i> ${budget.category} budget exceeded by ${formatCurrency(spent - budget.limitAmount)}</div>`);
        } else if (percentage > 80) {
            insights.push(`<div class="insight-item"><i data-lucide="alert-triangle" class="insight-icon" style="color: var(--warning-500)"></i> ${budget.category} budget is at ${percentage.toFixed(0)}% - be careful!</div>`);
        }
    }

    // top spending category
    const topCategory = Object.entries(spendingByCategory)
        .sort((a, b) => b[1] - a[1])[0];

    if (topCategory) {
        insights.push(`<div class="insight-item"><i data-lucide="pie-chart" class="insight-icon" style="color: var(--primary-500)"></i> Your largest expense category is ${topCategory[0]} at ${formatCurrency(topCategory[1])}</div>`);
    }

    if (insights.length === 0) {
        insights.push(`<div class="insight-item"><i data-lucide="sparkles" class="insight-icon" style="color: var(--success-500)"></i> Looking good! Keep up the great work managing your finances.</div>`);
    }

    return insights.slice(0, 3).join('');
}
