// ai-chat.js - Groq AI Integration

const aiChat = {
    // Groq API configuration
    apiEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',

    // Message history for context
    messageHistory: [],

    // Get API key from settings
    async getApiKey() {
        const stored = await db.getSetting('groq_api_key');
        if (stored && stored.length > 5) return stored;

        // Fallback to provided key for "ready to run" experience
        return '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';
    },

    // Save API key to settings
    async setApiKey(key) {
        return await db.setSetting('groq_api_key', key);
    },

    // Check if API key is configured
    async hasApiKey() {
        const key = await this.getApiKey();
        return key && key.length > 0;
    },

    // Get financial context for AI
    async getFinancialContext() {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

        // Get transactions
        const userId = auth.getUserId();
        const transactions = await db.getUserTransactions(userId);
        const monthTransactions = transactions.filter(t => t.date >= monthStart && t.date <= monthEnd);

        // Calculate stats
        const totalIncome = monthTransactions
            .filter(t => t.direction === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const totalExpense = monthTransactions
            .filter(t => t.direction === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        // Get spending by category
        const spending = {};
        monthTransactions
            .filter(t => t.direction === 'expense')
            .forEach(t => {
                spending[t.category] = (spending[t.category] || 0) + t.amount;
            });

        // Get budgets
        const budgets = await db.getUserBudgets(userId);
        const budgetStatus = budgets.map(b => ({
            category: b.category,
            limit: b.limitAmount,
            spent: spending[b.category] || 0,
            remaining: b.limitAmount - (spending[b.category] || 0),
            percentUsed: Math.round(((spending[b.category] || 0) / b.limitAmount) * 100)
        }));

        // Get subscriptions
        const subscriptions = await db.getUserSubscriptions(userId);
        const activeSubscriptions = subscriptions.filter(s => s.status === 'active');

        // Recent transactions
        const recentTransactions = transactions
            .slice()
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 10);

        return {
            currentMonth: now.toLocaleString('default', { month: 'long', year: 'numeric' }),
            summary: {
                totalIncome: totalIncome.toFixed(2),
                totalExpense: totalExpense.toFixed(2),
                netAmount: (totalIncome - totalExpense).toFixed(2),
                savingsRate: totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome * 100).toFixed(1) : '0'
            },
            spendingByCategory: Object.entries(spending)
                .map(([category, amount]) => `${category}: £${amount.toFixed(2)}`)
                .join('\n'),
            budgetStatus: budgetStatus
                .map(b => `${b.category}: £${b.spent.toFixed(2)} of £${b.limit} (${b.percentUsed}%)`)
                .join('\n'),
            activeSubscriptions: activeSubscriptions.length,
            recentTransactions: recentTransactions
                .map(t => `${t.date}: ${t.descriptionRaw} - ${t.direction === 'income' ? '+' : '-'}£${t.amount.toFixed(2)}`)
                .join('\n')
        };
    },

    // Build system prompt with financial context
    async buildSystemPrompt() {
        const context = await this.getFinancialContext();

        return `You are FinFlow AI, a helpful personal finance assistant. You have access to the user's financial data and should provide personalized advice and insights.

Current Financial Summary for ${context.currentMonth}:
- Total Income: £${context.summary.totalIncome}
- Total Expenses: £${context.summary.totalExpense}
- Net Amount: £${context.summary.netAmount}
- Savings Rate: ${context.summary.savingsRate}%

Spending by Category this month:
${context.spendingByCategory || 'No spending data yet'}

Budget Status:
${context.budgetStatus || 'No budgets set'}

Active Subscriptions: ${context.activeSubscriptions}

Recent Transactions:
${context.recentTransactions || 'No recent transactions'}

Guidelines:
- Be concise but helpful
- Use the actual numbers from the data when answering questions
- Provide actionable advice when appropriate
- If asked about specific categories or transactions, reference the actual data
- Always use £ for currency
- Be encouraging about positive financial habits
- Gently suggest improvements when there are concerning patterns`;
    },

    // Send message and get response
    async sendMessage(userMessage, systemPrompt = null) {
        const apiKey = await this.getApiKey();

        if (!apiKey) {
            throw new Error('API key not configured. Please add your Groq API key in Settings.');
        }

        // Add user message to history
        this.messageHistory.push({
            role: 'user',
            content: userMessage
        });

        // Build messages array
        let messages;
        if (systemPrompt) {
            // If custom system prompt is provided, use it and don't include history (stateless mode)
            messages = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessage }
            ];
        } else {
            // Default behavior: use financial context and history
            const defaultSystemPrompt = await this.buildSystemPrompt();
            messages = [
                { role: 'system', content: defaultSystemPrompt },
                ...this.messageHistory.slice(-10) // Keep last 10 messages for context
            ];
        }

        try {
            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: this.model,
                    messages: messages,
                    temperature: 0.5, // Lower temperature for more consistent data extraction
                    max_tokens: 8192
                })
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                if (response.status === 401) {
                    throw new Error('Invalid API key. Please check your Groq API key in Settings.');
                }
                throw new Error(error.error?.message || `API error: ${response.status}`);
            }

            const data = await response.json();
            const assistantMessage = data.choices[0]?.message?.content || 'Sorry, I could not generate a response.';

            // Add assistant response to history
            this.messageHistory.push({
                role: 'assistant',
                content: assistantMessage
            });

            return assistantMessage;

        } catch (error) {
            // Remove the failed user message from history
            this.messageHistory.pop();
            throw error;
        }
    },

    // Clear message history
    clearHistory() {
        this.messageHistory = [];
    },

    // Suggested questions
    suggestedQuestions: [
        { text: 'How much did I spend on groceries this month?', icon: 'shopping-cart' },
        { text: 'What are my biggest expenses?', icon: 'trending-up' },
        { text: 'Am I on track with my budgets?', icon: 'target' },
        { text: 'How can I save more money?', icon: 'piggy-bank' }
    ]
};
