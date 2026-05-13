// db.js - database layer using supabase
// replaced the old indexedDB stuff with proper cloud storage
// same method names as before so all the views n stuff just work

class Database {
    constructor() {
        // nothing 2 set up, supabase client handles the connection
    }

    // no-op now - supabase is ready from when the page loads
    async init() {
        console.log('[DB] supabase connected ok');
    }

    // ---- helper methods 2 convert between our camelCase n supabase snake_case ----

    // turn a db row into what the rest of the app expects
    _toTransaction(row) {
        if (!row) return null;
        return {
            id:              row.id,
            date:            row.date,
            descriptionRaw:  row.description_raw,
            descriptionNorm: row.description_norm,
            merchantNorm:    row.merchant_norm,
            amount:          parseFloat(row.amount),
            direction:       row.direction,
            category:        row.category,
            isRecurring:     row.is_recurring || false,
            cadence:         row.cadence,
            sourceFileId:    row.source_file_id,
            userId:          row.user_id,
            createdAt:       row.created_at,
            updatedAt:       row.updated_at
        };
    }

    // turn our transaction object into a db row
    _fromTransaction(data) {
        return {
            user_id:          data.userId,
            date:             data.date,
            description_raw:  data.descriptionRaw,
            description_norm: data.descriptionNorm,
            merchant_norm:    data.merchantNorm,
            amount:           data.amount,
            direction:        data.direction,
            category:         data.category,
            is_recurring:     data.isRecurring || false,
            cadence:          data.cadence || null,
            source_file_id:   data.sourceFileId || null,
            created_at:       data.createdAt,
            updated_at:       data.updatedAt
        };
    }

    _toBudget(row) {
        if (!row) return null;
        return {
            id:          row.id,
            category:    row.category,
            limitAmount: parseFloat(row.limit_amount),
            period:      row.period,
            userId:      row.user_id,
            createdAt:   row.created_at,
            updatedAt:   row.updated_at
        };
    }

    _fromBudget(data) {
        return {
            user_id:      data.userId,
            category:     data.category,
            limit_amount: data.limitAmount,
            period:       data.period || 'monthly',
            created_at:   data.createdAt,
            updated_at:   data.updatedAt
        };
    }

    _toSubscription(row) {
        if (!row) return null;
        return {
            id:                 row.id,
            merchantNorm:       row.merchant_norm,
            canonicalName:      row.canonical_name,
            expectedAmountMin:  parseFloat(row.expected_amount_min),
            expectedAmountMax:  parseFloat(row.expected_amount_max),
            cadence:            row.cadence,
            intervalDays:       row.interval_days,
            nextDueDate:        row.next_due_date,
            confidenceScore:    row.confidence_score,
            lastSeenDate:       row.last_seen_date,
            status:             row.status,
            userOverride:       row.user_override,
            occurrenceCount:    row.occurrence_count,
            userId:             row.user_id,
            createdAt:          row.created_at,
            updatedAt:          row.updated_at
        };
    }

    _fromSubscription(data) {
        return {
            user_id:              data.userId,
            merchant_norm:        data.merchantNorm,
            canonical_name:       data.canonicalName,
            expected_amount_min:  data.expectedAmountMin,
            expected_amount_max:  data.expectedAmountMax,
            cadence:              data.cadence,
            interval_days:        data.intervalDays,
            next_due_date:        data.nextDueDate,
            confidence_score:     data.confidenceScore,
            last_seen_date:       data.lastSeenDate,
            status:               data.status,
            user_override:        data.userOverride,
            occurrence_count:     data.occurrenceCount,
            created_at:           data.createdAt,
            updated_at:           data.updatedAt
        };
    }

    // ---- generic CRUD - used by the views ----

    // add a record 2 a table, returns the new id
    async add(storeName, data) {
        let row;

        if (storeName === 'transactions') {
            row = this._fromTransaction(data);
        } else if (storeName === 'budgets') {
            row = this._fromBudget(data);
        } else if (storeName === 'subscriptions') {
            row = this._fromSubscription(data);
        } else {
            throw new Error(`[DB] dunno what table: ${storeName}`);
        }

        const { data: inserted, error } = await supabaseClient
            .from(storeName)
            .insert(row)
            .select()
            .single();

        if (error) throw error;
        return inserted.id;
    }

    // get a single record by its id
    async get(storeName, id) {
        const { data, error } = await supabaseClient
            .from(storeName)
            .select('*')
            .eq('id', id)
            .single();

        if (error) return null;

        if (storeName === 'transactions') return this._toTransaction(data);
        if (storeName === 'budgets')      return this._toBudget(data);
        if (storeName === 'subscriptions') return this._toSubscription(data);
        return data;
    }

    // update an existing record
    async update(storeName, data) {
        let row;

        if (storeName === 'transactions') {
            row = this._fromTransaction(data);
        } else if (storeName === 'budgets') {
            row = this._fromBudget(data);
        } else if (storeName === 'subscriptions') {
            row = this._fromSubscription(data);
        } else {
            throw new Error(`[DB] dunno what table: ${storeName}`);
        }

        const { error } = await supabaseClient
            .from(storeName)
            .update(row)
            .eq('id', data.id);

        if (error) throw error;
    }

    // delete a record by id
    async delete(storeName, id) {
        const { error } = await supabaseClient
            .from(storeName)
            .delete()
            .eq('id', id);

        if (error) throw error;
    }

    // ---- user-scoped helpers ----

    // get all transactions 4 the current user
    async getUserTransactions(userId) {
        const { data, error } = await supabaseClient
            .from('transactions')
            .select('*')
            .eq('user_id', userId);

        if (error) throw error;
        return (data || []).map(r => this._toTransaction(r));
    }

    // just the expenses (used by subscription detector)
    async getUserExpenseTransactions(userId) {
        const { data, error } = await supabaseClient
            .from('transactions')
            .select('*')
            .eq('user_id', userId)
            .eq('direction', 'expense');

        if (error) throw error;
        return (data || []).map(r => this._toTransaction(r));
    }

    // get all budgets 4 the current user
    async getUserBudgets(userId) {
        const { data, error } = await supabaseClient
            .from('budgets')
            .select('*')
            .eq('user_id', userId);

        if (error) throw error;
        return (data || []).map(r => this._toBudget(r));
    }

    // get all subscriptions 4 the current user
    async getUserSubscriptions(userId) {
        const { data, error } = await supabaseClient
            .from('subscriptions')
            .select('*')
            .eq('user_id', userId);

        if (error) throw error;
        return (data || []).map(r => this._toSubscription(r));
    }

    // ---- settings helpers ----

    async getSetting(key) {
        const { data, error } = await supabaseClient
            .from('settings')
            .select('value')
            .eq('key', key)
            .single();

        if (error) return null;
        return data?.value || null;
    }

    async setSetting(key, value) {
        const { error } = await supabaseClient
            .from('settings')
            .upsert({ key, value }, { onConflict: 'key' });

        if (error) throw error;
    }

    // export all the user's data as a nice object 4 downloading
    async exportAllData() {
        const userId = auth.getUserId();
        const transactions  = await this.getUserTransactions(userId);
        const budgets       = await this.getUserBudgets(userId);
        const subscriptions = await this.getUserSubscriptions(userId);
        return {
            transactions,
            budgets,
            subscriptions,
            exportDate: new Date().toISOString(),
            version: '1.0.0'
        };
    }

    // nuke all the data 4 the current user
    async clearAllData() {
        // settings.js handles this record by record, so just here 4 completeness
    }

    // seed demo data so new accounts dont look empty
    async initializeDemoData(userId) {
        if (!userId) return false;

        // check if they already got stuff
        const existing = await this.getUserTransactions(userId);
        if (existing.length > 0) {
            console.log('[DB] user already has data, skipping demo');
            return false;
        }

        console.log('[DB] loading demo data for user', userId);

        const now = Date.now();
        const today = new Date();
        const currentMonth = today.toISOString().split('T')[0].substring(0, 7);

        const getPreviousMonthDate = (monthsBack, day) => {
            const date = new Date();
            date.setMonth(date.getMonth() - monthsBack);
            const year  = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const dayStr = String(day).padStart(2, '0');
            return `${year}-${month}-${dayStr}`;
        };

        const demoTransactions = [
            { date: `${currentMonth}-24`, descriptionRaw: 'TESCO STORES 3547',      descriptionNorm: 'tesco stores',        merchantNorm: 'tesco',            amount: 45.32,   direction: 'expense', category: 'Groceries',     userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-23`, descriptionRaw: 'UBER *TRIP',             descriptionNorm: 'uber trip',           merchantNorm: 'uber',             amount: 12.50,   direction: 'expense', category: 'Transport',     userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-23`, descriptionRaw: 'NETFLIX.COM',            descriptionNorm: 'netflix',             merchantNorm: 'netflix',          amount: 15.99,   direction: 'expense', category: 'Subscriptions', userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-22`, descriptionRaw: 'SALARY - ACME CORP',     descriptionNorm: 'salary acme corp',    merchantNorm: 'acme corp',        amount: 4500.00, direction: 'income',  category: 'Income',        userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-22`, descriptionRaw: 'THE ITALIAN RESTAURANT', descriptionNorm: 'the italian restaurant', merchantNorm: 'italian restaurant', amount: 65.00, direction: 'expense', category: 'Dining',     userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-21`, descriptionRaw: 'BRITISH GAS ENERGY',     descriptionNorm: 'british gas energy',  merchantNorm: 'british gas',      amount: 85.00,   direction: 'expense', category: 'Utilities',     userId, createdAt: now,                updatedAt: now },
            { date: getPreviousMonthDate(1, 23), descriptionRaw: 'NETFLIX.COM',     descriptionNorm: 'netflix',             merchantNorm: 'netflix',          amount: 15.99,   direction: 'expense', category: 'Subscriptions', userId, createdAt: now - 2592000000,   updatedAt: now - 2592000000 },
            { date: getPreviousMonthDate(2, 23), descriptionRaw: 'NETFLIX.COM',     descriptionNorm: 'netflix',             merchantNorm: 'netflix',          amount: 15.99,   direction: 'expense', category: 'Subscriptions', userId, createdAt: now - 5184000000,   updatedAt: now - 5184000000 },
            { date: `${currentMonth}-15`, descriptionRaw: 'SPOTIFY PREMIUM',        descriptionNorm: 'spotify premium',     merchantNorm: 'spotify',          amount: 9.99,    direction: 'expense', category: 'Subscriptions', userId, createdAt: now,                updatedAt: now },
            { date: getPreviousMonthDate(1, 15), descriptionRaw: 'SPOTIFY PREMIUM', descriptionNorm: 'spotify premium',     merchantNorm: 'spotify',          amount: 9.99,    direction: 'expense', category: 'Subscriptions', userId, createdAt: now - 2592000000,   updatedAt: now - 2592000000 },
            { date: `${currentMonth}-20`, descriptionRaw: 'SAINSBURYS',             descriptionNorm: 'sainsburys',          merchantNorm: 'sainsburys',       amount: 52.18,   direction: 'expense', category: 'Groceries',     userId, createdAt: now,                updatedAt: now },
            { date: `${currentMonth}-18`, descriptionRaw: 'AMAZON.CO.UK',           descriptionNorm: 'amazon',              merchantNorm: 'amazon',           amount: 34.99,   direction: 'expense', category: 'Shopping',      userId, createdAt: now,                updatedAt: now }
        ];

        // stick em in one by one (bulk insert could fail if there's a bad row)
        for (const t of demoTransactions) {
            try { await this.add('transactions', t); }
            catch (e) { console.error('[DB] demo tx error:', e.message); }
        }

        // default budgets
        const demoBudgets = [
            { category: 'Groceries',    limitAmount: 400, period: 'monthly', userId, createdAt: now, updatedAt: now },
            { category: 'Transport',    limitAmount: 150, period: 'monthly', userId, createdAt: now, updatedAt: now },
            { category: 'Dining',       limitAmount: 200, period: 'monthly', userId, createdAt: now, updatedAt: now },
            { category: 'Entertainment',limitAmount: 100, period: 'monthly', userId, createdAt: now, updatedAt: now },
            { category: 'Utilities',    limitAmount: 200, period: 'monthly', userId, createdAt: now, updatedAt: now }
        ];

        for (const b of demoBudgets) {
            try { await this.add('budgets', b); }
            catch (e) { console.error('[DB] demo budget error:', e.message); }
        }

        console.log('[DB] demo data loaded for user', userId);
        return true;
    }
}

// global db instance
const db = new Database();
