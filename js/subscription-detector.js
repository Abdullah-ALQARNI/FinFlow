// subscription-detector.js - Subscription Detection Algorithm

const subscriptionDetector = {
    // Detect subscriptions from transaction patterns
    async detectSubscriptions() {
        console.log('[Subscriptions] Starting detection...');

        // Get all expense transactions
        const userId = auth.getUserId();
        const transactions = await db.getUserExpenseTransactions(userId);

        if (transactions.length < 2) {
            console.log('[Subscriptions] Not enough transactions for detection');
            return [];
        }

        // Group by normalized merchant
        const merchantGroups = new Map();

        transactions.forEach(tx => {
            // Use canonical name for grouping to catch variations (e.g., "PureGym Membership" vs "PureGym London")
            const canonical = this.getCanonicalName(tx.descriptionRaw);
            const amountBucket = Math.round(tx.amount * 2) / 2;
            const key = `${canonical}_${amountBucket}`;

            if (!merchantGroups.has(key)) {
                merchantGroups.set(key, []);
            }
            merchantGroups.get(key).push(tx);
        });

        // Analyze each merchant group
        const subscriptions = [];

        for (const [key, txs] of merchantGroups.entries()) {
            // Priority 1: Check if any transaction in this group is manually flagged as recurring
            const manualRecurring = txs.find(t => t.isRecurring);

            if (manualRecurring) {
                // If manually flagged, create with high confidence immediately
                const subscription = {
                    merchantNorm: key.split('_')[0], // Extract merchant from key
                    canonicalName: this.getCanonicalName(manualRecurring.descriptionRaw),
                    expectedAmountMin: Math.min(...txs.map(t => t.amount)),
                    expectedAmountMax: Math.max(...txs.map(t => t.amount)),
                    cadence: manualRecurring.cadence || 'monthly',
                    intervalDays: 30, // Default to monthly if manual
                    nextDueDate: this.predictNextDueDate(new Date(manualRecurring.date), 30),
                    confidenceScore: 100, // Manual flag = 100% confidence
                    lastSeenDate: txs.sort((a, b) => new Date(b.date) - new Date(a.date))[0].date,
                    status: 'active',
                    userOverride: true,
                    occurrenceCount: txs.length,
                    userId: userId,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };
                subscriptions.push(subscription);
                continue;
            }

            // Priority 2: Standard pattern analysis
            if (txs.length < 2) continue;

            const analysis = this.analyzePattern(txs);

            if (analysis.confidenceScore >= 50) {
                const subscription = {
                    merchantNorm: key.split('_')[0],
                    canonicalName: this.getCanonicalName(txs[0].descriptionRaw),
                    expectedAmountMin: analysis.minAmount,
                    expectedAmountMax: analysis.maxAmount,
                    cadence: analysis.cadence,
                    intervalDays: analysis.avgInterval,
                    nextDueDate: analysis.nextDueDate,
                    confidenceScore: analysis.confidenceScore,
                    lastSeenDate: analysis.lastSeenDate,
                    status: 'active',
                    userOverride: false,
                    occurrenceCount: txs.length,
                    userId: userId,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };

                subscriptions.push(subscription);
            }
        }

        // Clear only THIS USER's existing subscriptions before re-detecting
        // Prevents duplicates while keeping other users' data intact
        const existingSubs = await db.getUserSubscriptions(userId);
        for (const sub of existingSubs) {
            await db.delete('subscriptions', sub.id);
        }

        // Add detected subscriptions
        for (const sub of subscriptions) {
            await db.add('subscriptions', sub);
        }

        console.log(`[Subscriptions] Detected ${subscriptions.length} subscriptions`);
        return subscriptions;
    },

    // Analyze transaction pattern for a merchant
    analyzePattern(transactions) {
        // Sort by date
        const sorted = transactions.slice().sort((a, b) =>
            new Date(a.date).getTime() - new Date(b.date).getTime()
        );

        // Calculate amounts
        const amounts = sorted.map(t => t.amount);
        const minAmount = Math.min(...amounts);
        const maxAmount = Math.max(...amounts);
        const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;

        // Calculate intervals between transactions
        const intervals = [];
        for (let i = 1; i < sorted.length; i++) {
            const prev = new Date(sorted[i - 1].date).getTime();
            const curr = new Date(sorted[i].date).getTime();
            const days = (curr - prev) / (1000 * 60 * 60 * 24);
            intervals.push(days);
        }

        const avgInterval = intervals.length > 0
            ? intervals.reduce((a, b) => a + b, 0) / intervals.length
            : 0;

        // Determine cadence
        const cadence = this.determineCadence(avgInterval);

        // Calculate confidence score
        const confidenceScore = this.calculateConfidence(
            sorted.length,
            amounts,
            avgAmount,
            intervals,
            avgInterval
        );

        // Predict next due date
        const lastDate = new Date(sorted[sorted.length - 1].date);
        const nextDueDate = this.predictNextDueDate(lastDate, avgInterval);

        return {
            minAmount,
            maxAmount,
            avgInterval: Math.round(avgInterval),
            cadence,
            confidenceScore: Math.round(confidenceScore),
            lastSeenDate: sorted[sorted.length - 1].date,
            nextDueDate
        };
    },

    // Determine cadence from average interval
    determineCadence(avgInterval) {
        if (avgInterval <= 10) return 'weekly';
        if (avgInterval <= 20) return 'biweekly';
        if (avgInterval <= 45) return 'monthly';
        if (avgInterval <= 100) return 'quarterly';
        if (avgInterval <= 400) return 'annual';
        return 'unknown';
    },

    // Calculate confidence score (0-100)
    calculateConfidence(occurrences, amounts, avgAmount, intervals, avgInterval) {
        let score = 0;

        // Occurrence score (max 30 points)
        // More occurrences = higher confidence
        if (occurrences >= 6) score += 30;
        else if (occurrences >= 4) score += 25;
        else if (occurrences >= 3) score += 20;
        else if (occurrences >= 2) score += 15;

        // Amount consistency score (max 30 points)
        // Low variance in amounts = higher confidence
        if (amounts.length >= 2) {
            const variance = amounts.reduce((sum, a) => sum + Math.pow(a - avgAmount, 2), 0) / amounts.length;
            const stdDev = Math.sqrt(variance);
            const coeffVariation = stdDev / avgAmount;

            if (coeffVariation <= 0.05) score += 30; // Very consistent (within 5%)
            else if (coeffVariation <= 0.10) score += 25;
            else if (coeffVariation <= 0.15) score += 20;
            else if (coeffVariation <= 0.25) score += 10;
        }

        // Interval regularity score (max 40 points)
        // Consistent intervals = higher confidence
        if (intervals.length >= 1) {
            const intervalVariance = intervals.reduce((sum, i) => sum + Math.pow(i - avgInterval, 2), 0) / intervals.length;
            const intervalStdDev = Math.sqrt(intervalVariance);
            const intervalCV = avgInterval > 0 ? intervalStdDev / avgInterval : 1;

            if (intervalCV <= 0.1) score += 40; // Very regular
            else if (intervalCV <= 0.2) score += 30;
            else if (intervalCV <= 0.3) score += 20;
            else if (intervalCV <= 0.5) score += 10;
        }

        return Math.min(score, 100);
    },

    // Predict next due date
    predictNextDueDate(lastDate, avgInterval) {
        if (!avgInterval || avgInterval <= 0) return null;

        const next = new Date(lastDate);
        next.setDate(next.getDate() + Math.round(avgInterval));

        // If in the past, project forward
        const now = new Date();
        while (next < now) {
            next.setDate(next.getDate() + Math.round(avgInterval));
        }

        return next.toISOString().split('T')[0];
    },

    // Get canonical name from description
    getCanonicalName(description) {
        // Known subscription services
        const knownServices = {
            'netflix': 'Netflix',
            'spotify': 'Spotify',
            'amazon prime': 'Amazon Prime',
            'disney': 'Disney+',
            'apple': 'Apple',
            'google': 'Google',
            'microsoft': 'Microsoft',
            'adobe': 'Adobe',
            'dropbox': 'Dropbox',
            'hulu': 'Hulu',
            'youtube': 'YouTube',
            'leetcode': 'Leetcode',
            'gym': 'Gym',
            'puregym': 'PureGym',
            'david lloyd': 'David Lloyd',
            'virgin': 'Virgin',
            'sky': 'Sky',
            'bt': 'BT',
            'vodafone': 'Vodafone',
            'ee': 'EE',
            'o2': 'O2',
            'three': 'Three'
        };

        const lower = description.toLowerCase();

        for (const [key, name] of Object.entries(knownServices)) {
            // Use regex for whole-word matching to avoid partial matches (e.g., 'ee' in 'leetcode')
            const regex = new RegExp(`\\b${key}\\b`, 'i');
            if (regex.test(lower)) {
                return name;
            }
        }

        // Capitalize first letter of each word
        return description
            .replace(/[^\w\s]/g, '')
            .split(' ')
            .filter(w => w.length > 0)
            .slice(0, 2)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
    }
};
