// pdf-parser.js - PDF Parsing using AI extraction

const pdfParser = {
    // Extract transactions from a PDF file
    async parsePDF(file) {
        console.log('[PDFParser] Starting extraction...');

        try {
            // Load PDF
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

            let fullText = '';

            // Extract text from all pages with layout preservation
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();

                // Sort items by vertical position (top to bottom) then horizontal (left to right)
                // pdf.js coords: (0,0) is bottom-left. y increases upwards.
                const items = textContent.items.map(item => ({
                    str: item.str,
                    x: item.transform[4],
                    y: item.transform[5],
                    hasEOL: item.hasEOL
                }));

                // Sort by Y (descending), then X (ascending)
                items.sort((a, b) => {
                    if (Math.abs(a.y - b.y) > 5) { // 5px tolerance for same line
                        return b.y - a.y; // Higher Y first
                    }
                    return a.x - b.x; // Lower X first
                });

                // Join text
                let pageText = '';
                let lastY = items[0]?.y || 0;

                for (const item of items) {
                    if (Math.abs(item.y - lastY) > 5) {
                        pageText += '\n'; // New line
                        lastY = item.y;
                    } else if (pageText.length > 0 && !pageText.endsWith('\n')) {
                        pageText += ' '; // Space between words on same line
                    }
                    pageText += item.str;
                }

                fullText += `--- Page ${i} ---\n${pageText}\n\n`;

                // Limit pages to avoid token limits (adjust as needed)
                if (i >= 3) break;
            }

            if (!fullText.trim()) {
                throw new Error('No text could be extracted from the PDF.');
            }

            console.log('[PDFParser] Text extracted (preview):\n', fullText.substring(0, 500));
            console.log('[PDFParser] Sending to AI for structuring...');

            // Use AI to extract transactions
            const transactions = await this.extractWithAI(fullText);

            if (!transactions || transactions.length === 0) {
                throw new Error('AI found no transactions. The file might not be a bank statement.');
            }

            return transactions;

        } catch (error) {
            console.error('[PDFParser] Error:', error);
            throw error;
        }
    },

    // Send raw text to Groq AI to get structured JSON
    async extractWithAI(text) {
        const systemPrompt = `You are a strict Data Extraction Engine.
        Your ONLY purpose is to extract financial transaction data from text and output it as a valid JSON array.
        
        Rules:
        1. Output MUST be a valid JSON array of objects.
        2. Do NOT include markdown formatting (like \`\`\`json).
        3. Do NOT include any conversational text.
        4. If a field is missing, make a reasonable guess or use null.
        5. Filter out headers, footers, balances, and legal text. FOCUS ON TRANSACTIONS.
        
        Schema:
        [
            {
                "d": "YYYY-MM-DD",
                "desc": "string",
                "amt": number (positive),
                "dir": "in" | "out",
                "cat": "Groceries" | "Transport" | "Dining" | "Entertainment" | "Utilities" | "Subscriptions" | "Health" | "Shopping" | "Income" | "Other"
            }
        ]`;

        const userPrompt = `Extract transactions from this text. Maximize items.
        
        RETURN ONLY JSON ARRAY. NO MARKDOWN.

        ${text.substring(0, 15000)}`;

        const responseText = await aiChat.sendMessage(userPrompt, systemPrompt);
        console.log('[PDFParser] Raw AI Response:', responseText);

        try {
            // Clean response (remove markdown if AI ignored instructions)
            const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();

            // Extract JSON array
            const jsonMatch = cleanJson.match(/\[\s*\{[\s\S]*\}\s*\]/);

            if (!jsonMatch) {
                console.error('[PDFParser] Invalid JSON format:', cleanJson);
                throw new Error('AI output was not a valid transaction list.');
            }

            const rawTransactions = JSON.parse(jsonMatch[0]);

            // Final normalization
            return rawTransactions.map(t => {
                const normalized = csvParser.normalizeDescription(t.desc || t.description || 'Unknown Transaction');
                return {
                    date: t.d || t.date || new Date().toISOString().split('T')[0],
                    descriptionRaw: t.desc || t.description || 'Unknown',
                    descriptionNorm: normalized.description,
                    merchantNorm: normalized.merchant,
                    amount: Math.abs(parseFloat(t.amt || t.amount)) || 0,
                    direction: (t.dir || t.direction || '').toLowerCase().includes('in') ? 'income' : 'expense',
                    category: t.cat || t.category || 'Other',
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };
            });

        } catch (e) {
            console.error('[PDFParser] JSON Parse Error:', e);
            throw new Error('Failed to parse AI response. See console for details.');
        }
    }
};
