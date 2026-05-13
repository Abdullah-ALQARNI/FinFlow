// views/analytics.js - analytics n charts page
// shows spending breakdown n trends using chart.js

async function renderAnalytics() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    const userId = auth.getUserId();
    const transactions = await db.getUserTransactions(userId);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    // this months expenses
    const monthExpenses = transactions.filter(t =>
        t.date >= monthStart && t.date <= monthEnd && t.direction === 'expense'
    );

    const totalExpense = monthExpenses.reduce((s, t) => s + t.amount, 0);

    // spending by category 4 the doughnut chart
    const spendingByCategory = {};
    monthExpenses.forEach(t => {
        spendingByCategory[t.category] = (spendingByCategory[t.category] || 0) + t.amount;
    });

    // sort by amount descending
    const sortedCategories = Object.entries(spendingByCategory)
        .sort((a, b) => b[1] - a[1]);

    // 6 month trend data 4 the line chart
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const mStart = d.toISOString().split('T')[0];
        const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split('T')[0];
        const label = d.toLocaleString('default', { month: 'short' });

        const mExpenses = transactions.filter(t =>
            t.date >= mStart && t.date <= mEnd && t.direction === 'expense'
        ).reduce((s, t) => s + t.amount, 0);

        const mIncome = transactions.filter(t =>
            t.date >= mStart && t.date <= mEnd && t.direction === 'income'
        ).reduce((s, t) => s + t.amount, 0);

        monthlyData.push({ label, expenses: mExpenses, income: mIncome });
    }

    container.innerHTML = `
        <div class="view-container">
            <div class="view-header animate-fade-in-up">
                <h1 class="view-title">Analytics</h1>
                <p class="view-subtitle">Spending insights and trends</p>
            </div>

            <!-- summary stats -->
            <div class="quick-stats animate-fade-in-up" style="animation-delay: 0.1s; margin-bottom: 1.5rem;">
                <div class="stat-card">
                    <div class="stat-card-label">Total Expenses This Month</div>
                    <div class="stat-card-value negative">${formatCurrency(totalExpense)}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-card-label">Categories</div>
                    <div class="stat-card-value">${sortedCategories.length}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-card-label">Avg Per Day</div>
                    <div class="stat-card-value">${formatCurrency(totalExpense / (now.getDate() || 1))}</div>
                </div>
            </div>

            <div class="two-column-grid">
                <!-- doughnut chart - spending by category -->
                <div class="chart-container glass-card animate-fade-in-up" style="animation-delay: 0.15s">
                    <div class="chart-header">
                        <div class="chart-title">Spending by Category</div>
                    </div>
                    <div class="chart-wrapper">
                        <canvas id="categoryChart"></canvas>
                    </div>
                    <!-- category breakdown below chart -->
                    <div class="category-breakdown">
                        ${sortedCategories.map(([cat, amount]) => {
                            const pct = totalExpense > 0 ? (amount / totalExpense * 100).toFixed(1) : 0;
                            return `
                                <div class="category-item">
                                    <div class="category-header">
                                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                                            ${renderCategoryIcon(cat, 14)}
                                            <span class="category-name">${cat}</span>
                                        </div>
                                        <span class="category-value">${formatCurrency(amount)} (${pct}%)</span>
                                    </div>
                                    <div class="progress-bar">
                                        <div class="progress-bar-fill success" style="width: ${pct}%; background: ${getCategoryColor(cat)};"></div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>

                <!-- line chart - 6 month trend -->
                <div class="chart-container glass-card animate-fade-in-up" style="animation-delay: 0.2s">
                    <div class="chart-header">
                        <div class="chart-title">6-Month Trend</div>
                    </div>
                    <div class="chart-wrapper">
                        <canvas id="trendChart"></canvas>
                    </div>
                    <!-- monthly breakdown -->
                    <div style="margin-top: 1.5rem;">
                        ${monthlyData.map(m => `
                            <div class="legend-item">
                                <div style="display: flex; align-items: center; gap: 0.5rem;">
                                    <span style="font-weight: var(--font-medium);">${m.label}</span>
                                </div>
                                <div style="display: flex; gap: 1rem;">
                                    <span style="color: var(--success-500);">+${formatCurrency(m.income)}</span>
                                    <span style="color: var(--danger-500);">-${formatCurrency(m.expenses)}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    // render charts
    renderCategoryChart(sortedCategories);
    renderTrendChart(monthlyData);

    if (typeof lucide !== 'undefined') {
        setTimeout(() => lucide.createIcons(), 50);
    }
}

function renderCategoryChart(categoryData) {
    const canvas = document.getElementById('categoryChart');
    if (!canvas || categoryData.length === 0) return;

    const labels = categoryData.map(c => c[0]);
    const data = categoryData.map(c => c[1]);
    const colors = labels.map(cat => getCategoryColor(cat));

    new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 0,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => {
                            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((ctx.raw / total) * 100).toFixed(1);
                            return `${ctx.label}: £${ctx.raw.toFixed(2)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function renderTrendChart(monthlyData) {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // gradient fill 4 expenses line - looks well nice
    const expenseGradient = ctx.createLinearGradient(0, 0, 0, 300);
    expenseGradient.addColorStop(0, 'rgba(239, 68, 68, 0.2)');
    expenseGradient.addColorStop(1, 'rgba(239, 68, 68, 0)');

    const incomeGradient = ctx.createLinearGradient(0, 0, 0, 300);
    incomeGradient.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
    incomeGradient.addColorStop(1, 'rgba(16, 185, 129, 0)');

    new Chart(canvas, {
        type: 'line',
        data: {
            labels: monthlyData.map(m => m.label),
            datasets: [
                {
                    label: 'Income',
                    data: monthlyData.map(m => m.income),
                    borderColor: '#10b981',
                    backgroundColor: incomeGradient,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 4,
                    pointBackgroundColor: '#10b981'
                },
                {
                    label: 'Expenses',
                    data: monthlyData.map(m => m.expenses),
                    borderColor: '#ef4444',
                    backgroundColor: expenseGradient,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 4,
                    pointBackgroundColor: '#ef4444'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 16,
                        font: { family: 'inherit', size: 12 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: £${ctx.raw.toFixed(2)}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(0,0,0,0.05)' },
                    ticks: {
                        callback: (v) => '£' + v.toFixed(0)
                    }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}
