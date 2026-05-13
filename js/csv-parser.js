// csv-parser.js - CSV Parsing and Transaction Import

const csvParser = {
    // Category keywords for auto-categorization
    categoryKeywords: {
        'Groceries': ['tesco', 'sainsbury', 'asda', 'morrisons', 'aldi', 'lidl', 'waitrose', 'coop', 'co-op', 'grocery', 'supermarket', 'food', 'market'],
        'Transport': ['uber', 'lyft', 'taxi', 'train', 'bus', 'underground', 'tube', 'parking', 'fuel', 'petrol', 'shell', 'bp', 'esso', 'tfl', 'transport'],
        'Dining': ['restaurant', 'cafe', 'coffee', 'starbucks', 'costa', 'pret', 'mcdonald', 'burger', 'pizza', 'subway', 'kfc', 'nando', 'deliveroo', 'uber eats', 'just eat', 'dining'],
        'Entertainment': ['netflix', 'spotify', 'amazon prime', 'disney', 'cinema', 'theatre', 'concert', 'game', 'steam', 'playstation', 'xbox', 'entertainment', 'music', 'movie'],
        'Utilities': ['gas', 'electric', 'water', 'broadband', 'internet', 'phone', 'mobile', 'vodafone', 'ee', 'o2', 'three', 'bt', 'sky', 'virgin', 'utility', 'council tax'],
        'Health': ['pharmacy', 'chemist', 'doctor', 'hospital', 'dentist', 'gym', 'fitness', 'puregym', 'davidlloyd', 'health', 'medical', 'boots'],
        'Subscriptions': ['subscription', 'membership', 'monthly', 'annual', 'renewal', 'premium'],
        'Shopping': ['amazon', 'ebay', 'asos', 'zara', 'h&m', 'primark', 'john lewis', 'argos', 'currys', 'ikea', 'next', 'shop', 'store', 'retail'],
        'Income': ['salary', 'wage', 'payroll', 'income', 'dividend', 'interest', 'refund', 'cashback', 'bonus']
    },

    // Parse CSV text into array of objects
    parseCSV(text) {
        const lines = text.trim().split('\n');
        if (lines.length < 2) {
            throw new Error('CSV file must have at least a header row and one data row');
        }

        // Parse header
        const headers = this.parseCSVLine(lines[0]);

        // Detect column mapping
        const mapping = this.detectColumnMapping(headers);

        if (!mapping.date || !mapping.amount) {
            throw new Error('Could not detect required columns (date and amount)');
        }

        // Parse data rows
        const transactions = [];
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const values = this.parseCSVLine(line);
            const transaction = this.parseRow(values, headers, mapping);

            if (transaction) {
                transactions.push(transaction);
            }
        }

        return transactions;
    },

    // Parse a single CSV line handling quotes and escaped quotes ("")
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    // Escaped quote: "" -> "
                    current += '"';
                    i++; // Skip next quote
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }

        result.push(current.trim());
        return result;
    },

    // Detect column mapping from headers
    detectColumnMapping(headers) {
        const mapping = {};
        const lowerHeaders = headers.map(h => h.toLowerCase());

        // Date column
        const datePatterns = ['date', 'transaction date', 'trans date', 'posted', 'booking date'];
        mapping.date = lowerHeaders.findIndex(h => datePatterns.some(p => h.includes(p)));
        if (mapping.date === -1) mapping.date = 0; // Default to first column

        // Description column
        const descPatterns = ['description', 'merchant', 'payee', 'details', 'memo', 'narrative', 'transaction', 'name'];
        mapping.description = lowerHeaders.findIndex(h => descPatterns.some(p => h.includes(p)));
        if (mapping.description === -1) mapping.description = 1; // Default to second column

        // Amount column(s)
        const amountPatterns = ['amount', 'value', 'sum', 'total'];
        mapping.amount = lowerHeaders.findIndex(h => amountPatterns.some(p => h.includes(p)));

        // Check for separate debit/credit columns
        const debitPatterns = ['debit', 'withdrawal', 'out', 'expense'];
        const creditPatterns = ['credit', 'deposit', 'in', 'income'];

        mapping.debit = lowerHeaders.findIndex(h => debitPatterns.some(p => h.includes(p)));
        mapping.credit = lowerHeaders.findIndex(h => creditPatterns.some(p => h.includes(p)));

        if (mapping.amount === -1 && mapping.debit !== -1) {
            mapping.useSeparateAmounts = true;
        }

        // Category column (optional)
        const categoryPatterns = ['category', 'type', 'class'];
        mapping.category = lowerHeaders.findIndex(h => categoryPatterns.some(p => h.includes(p)));

        return mapping;
    },

    // Parse a single row into a transaction object
    parseRow(values, headers, mapping) {
        try {
            // Parse date
            const dateStr = values[mapping.date];
            const date = this.parseDate(dateStr);
            if (!date) return null;

            // Parse description
            const description = values[mapping.description] || 'Unknown';

            // Parse amount and direction
            let amount, direction;

            if (mapping.useSeparateAmounts) {
                const debit = this.parseAmount(values[mapping.debit]);
                const credit = this.parseAmount(values[mapping.credit]);

                if (credit > 0) {
                    amount = credit;
                    direction = 'income';
                } else {
                    amount = debit;
                    direction = 'expense';
                }
            } else {
                amount = this.parseAmount(values[mapping.amount]);
                direction = amount >= 0 ? 'income' : 'expense';
                amount = Math.abs(amount);
            }

            if (amount === 0) return null;

            // Get category
            let category = mapping.category !== -1 ? values[mapping.category] : null;
            if (!category) {
                category = this.categorize(description);
            }

            // Normalize description
            const normalized = this.normalizeDescription(description);

            return {
                date: date,
                descriptionRaw: description,
                descriptionNorm: normalized.description,
                merchantNorm: normalized.merchant,
                amount: amount,
                direction: direction,
                category: category,
                userId: auth ? auth.getUserId() : null,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
        } catch (e) {
            console.error('Error parsing row:', e);
            return null;
        }
    },

    // Parse date string to ISO format
    parseDate(dateStr) {
        if (!dateStr) return null;

        // Common date formats
        const formats = [
            // ISO
            /^(\d{4})-(\d{2})-(\d{2})$/,
            // UK format
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
            /^(\d{1,2})-(\d{1,2})-(\d{4})$/,
            // US format
            /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/
        ];

        // Try ISO first
        const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (isoMatch) {
            return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
        }

        // Try UK format DD/MM/YYYY
        const ukMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (ukMatch) {
            const day = ukMatch[1].padStart(2, '0');   // DD
            const month = ukMatch[2].padStart(2, '0'); // MM
            return `${ukMatch[3]}-${month}-${day}`;    // YYYY-MM-DD
        }

        // Try parsing with Date constructor
        const parsed = new Date(dateStr);
        if (!isNaN(parsed.getTime())) {
            return parsed.toISOString().split('T')[0];
        }

        return null;
    },

    // Parse amount string to number
    parseAmount(amountStr) {
        if (!amountStr) return 0;

        // Remove currency symbols and whitespace
        const cleaned = amountStr.toString()
            .replace(/[£$€\s]/g, '')
            .replace(/,/g, '');

        const amount = parseFloat(cleaned);
        return isNaN(amount) ? 0 : amount;
    },

    // Normalize description to extract merchant
    normalizeDescription(description) {
        // Remove common prefixes/suffixes
        let normalized = description.toLowerCase()
            .replace(/\*+/g, ' ')
            .replace(/\d{4,}/g, '') // Remove long numbers
            .replace(/[^\w\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        // Extract merchant name (usually first few words)
        const words = normalized.split(' ').filter(w => w.length > 1);
        const merchant = words.slice(0, 2).join(' ');

        return {
            description: normalized,
            merchant: merchant
        };
    },

    // Categorize transaction based on description
    categorize(description) {
        const lower = description.toLowerCase();

        for (const [category, keywords] of Object.entries(this.categoryKeywords)) {
            for (const keyword of keywords) {
                if (lower.includes(keyword)) {
                    return category;
                }
            }
        }

        return 'Other';
    },

    // AI-Powered categorization for "Other" transactions
    async smartCategorize(transactions) {
        const unknownTxns = transactions.filter(t => t.category === 'Other');
        if (unknownTxns.length === 0) return transactions;

        console.log(`[SmartCategorize] Attempting to categorize ${unknownTxns.length} transactions via AI...`);

        try {
            // Group by merchant to save tokens
            const merchants = [...new Set(unknownTxns.map(t => t.descriptionRaw))];
            const availableCategories = Object.keys(this.categoryKeywords).join(', ');

            const prompt = `Categorize the following transaction descriptions into one of these: ${availableCategories}, or Other.
            Format the response as a JSON object where keys are the descriptions and values are the categories.
            Only return the JSON object.
            
            Transactions:
            ${merchants.join('\n')}`;

            const responseText = await aiChat.sendMessage(prompt);
            // Attempt to extract JSON from response
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const mapping = JSON.parse(jsonMatch[0]);

                // Update transactions with AI suggestions
                transactions.forEach(t => {
                    if (t.category === 'Other' && mapping[t.descriptionRaw]) {
                        t.category = mapping[t.descriptionRaw];
                    }
                });
                console.log('[SmartCategorize] AI categorization complete');
            }
        } catch (error) {
            console.error('[SmartCategorize] AI categorization failed:', error);
        }

        return transactions;
    },

    // Import parsed transactions to database
    async importTransactions(transactions) {
        let imported = 0;

        for (const transaction of transactions) {
            try {
                await db.add('transactions', transaction);
                imported++;
            } catch (e) {
                console.error('Error importing transaction:', e);
            }
        }

        return imported;
    }
};
