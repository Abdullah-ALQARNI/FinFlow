// views/subscriptions.js - Subscriptions View

async function renderSubscriptions() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    // Load subscriptions
    const userId = auth.getUserId();
    const subscriptions = await db.getUserSubscriptions(userId);

    // Sort by confidence score (higher first)
    subscriptions.sort((a, b) => b.confidenceScore - a.confidenceScore);

    // Calculate totals
    const activeSubscriptions = subscriptions.filter(s => s.status === 'active');
    const totalMonthlyCost = activeSubscriptions.reduce((sum, s) => {
        let monthly = (s.expectedAmountMin + s.expectedAmountMax) / 2;
        if (s.cadence === 'weekly') monthly *= 4.33;
        else if (s.cadence === 'annual') monthly /= 12;
        else if (s.cadence === 'quarterly') monthly /= 3;
        return sum + monthly;
    }, 0);

    const lowConfidence = subscriptions.filter(s => s.confidenceScore < 70);

    container.innerHTML = `
        <div class="view-container">
            <!-- Header -->
            <div class="view-header animate-fade-in-up" style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h1 class="view-title">Subscriptions</h1>
                    <p class="view-subtitle">Auto-detected recurring payments</p>
                </div>
                <button class="btn btn-secondary btn-sm" onclick="refreshSubscriptions()" id="refreshSubsBtn">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 0.5rem;">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                        <path d="M16 16h5v5"/>
                    </svg>
                    Refresh List
                </button>
            </div>

            <!-- Summary Cards -->
            <div class="quick-stats animate-fade-in-up" style="animation-delay: 0.1s; margin-bottom: 1.5rem;">
                <div class="stat-card glass-card-primary">
                    <div class="stat-card-icon" style="background: var(--gradient-primary);">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                            <path d="M12 18h.01"/>
                        </svg>
                    </div>
                    <div class="stat-card-label">Total Monthly Cost</div>
                    <div class="stat-card-value">${formatCurrency(totalMonthlyCost)}</div>
                    <div class="stat-card-change">${activeSubscriptions.length} active subscriptions</div>
                </div>

                ${lowConfidence.length > 0 ? `
                    <div class="stat-card glass-card-warning">
                        <div class="stat-card-icon" style="background: var(--gradient-warning);">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                                <path d="M12 9v4M12 17h.01"/>
                            </svg>
                        </div>
                        <div class="stat-card-label">Low Confidence</div>
                        <div class="stat-card-value">${lowConfidence.length}</div>
                        <div class="stat-card-change">May need review</div>
                    </div>
                ` : ''}
            </div>

            <!-- Info Notice -->
            <div class="alert alert-info animate-fade-in-up" style="animation-delay: 0.15s; margin-bottom: 1.5rem;">
                <svg class="alert-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 16v-4M12 8h.01"/>
                </svg>
                <div>
                    <strong>Automatic Detection</strong>
                    <p style="margin: 0; opacity: 0.9;">Subscriptions are detected by analyzing recurring payment patterns in your transactions. 
                    The confidence score indicates how certain we are about the detection.</p>
                </div>
            </div>

            <!-- Subscriptions Grid -->
            ${subscriptions.length > 0 ? `
                <div class="subscription-grid animate-fade-in-up" style="animation-delay: 0.2s">
                    ${subscriptions.map(s => {
        const avgAmount = (s.expectedAmountMin + s.expectedAmountMax) / 2;
        let monthlyAmount = avgAmount;
        if (s.cadence === 'weekly') monthlyAmount *= 4.33;
        else if (s.cadence === 'annual') monthlyAmount /= 12;
        else if (s.cadence === 'quarterly') monthlyAmount /= 3;

        const isLowConfidence = s.confidenceScore < 70;
        const confidenceClass = s.confidenceScore >= 80 ? 'badge-green' :
            s.confidenceScore >= 60 ? 'badge-yellow' : 'badge-orange';

        return `
                            <div class="subscription-card ${isLowConfidence ? 'low-confidence' : ''}">
                                <div class="subscription-header">
                                    <div class="subscription-info">
                                        ${renderCategoryIcon('Subscriptions', 24, s.canonicalName)}
                                        <div>
                                            <div class="subscription-name">${s.canonicalName}</div>
                                            <div class="subscription-cadence">${s.cadence}</div>
                                        </div>
                                    </div>
                                    <span class="badge ${confidenceClass}">
                                        ${s.confidenceScore}%
                                    </span>
                                </div>
                                
                                <div class="subscription-details">
                                    <div class="subscription-detail">
                                        <span class="label">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                <line x1="12" y1="1" x2="12" y2="23"/>
                                                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                                            </svg>
                                            Estimated Cost
                                        </span>
                                        <span class="value">
                                            ${s.expectedAmountMin === s.expectedAmountMax
                ? formatCurrency(s.expectedAmountMin)
                : `${formatCurrency(s.expectedAmountMin)} - ${formatCurrency(s.expectedAmountMax)}`}
                                        </span>
                                    </div>
                                    <div class="subscription-detail">
                                        <span class="label">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                                                <line x1="16" y1="2" x2="16" y2="6"/>
                                                <line x1="8" y1="2" x2="8" y2="6"/>
                                                <line x1="3" y1="10" x2="21" y2="10"/>
                                            </svg>
                                            Next Due
                                        </span>
                                        <span class="value">
                                            ${s.nextDueDate ? formatDate(s.nextDueDate) : 'Unknown'}
                                        </span>
                                    </div>
                                    <div class="subscription-detail">
                                        <span class="label">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                <circle cx="12" cy="12" r="10"/>
                                                <path d="m16 12-4-4-4 4M12 16V8"/>
                                            </svg>
                                            Monthly Equiv.
                                        </span>
                                        <span class="value">${formatCurrency(monthlyAmount)}/mo</span>
                                    </div>
                                </div>

                                <div class="subscription-meta" style="margin-top: 1rem;">
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                                        </svg>
                                        ${s.occurrenceCount} occurrences detected
                                    </div>
                                    ${s.lastSeenDate ? `
                                        <div style="margin-top: 0.25rem;">
                                            Last seen: ${formatDate(s.lastSeenDate)}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        `;
    }).join('')}
                </div>
            ` : `
                <div class="card animate-fade-in-up" style="animation-delay: 0.2s">
                    <div class="empty-state">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                            <path d="M12 18h.01"/>
                        </svg>
                        <h3>No subscriptions detected</h3>
                        <p>Import more transactions to detect recurring payments automatically</p>
                        <button class="btn btn-primary" onclick="openModal('importModal')">Import Transactions</button>
                    </div>
                </div>
            `}
        </div>
    `;

    // Re-initialize Lucide icons
    if (typeof lucide !== 'undefined') {
        setTimeout(() => {
            lucide.createIcons();
            console.log('[Subscriptions] Icons re-initialized');
        }, 50);
    }
}

async function refreshSubscriptions() {
    const btn = document.getElementById('refreshSubsBtn');
    const originalHTML = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `
            <div class="loading-spinner" style="width: 14px; height: 14px; border-width: 2px; display: inline-block; vertical-align: middle; margin-right: 0.5rem;"></div>
            Refreshing...`;
    }

    try {
        showToast('Scanning transactions...', 'info');
        await subscriptionDetector.detectSubscriptions();
        await renderSubscriptions();
        showToast('Subscriptions updated', 'success');
    } catch (error) {
        console.error('Error refreshing subscriptions:', error);
        showToast('Error refreshing subscriptions', 'error');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalHTML;
        }
    }
}
