// views/chat.js - AI chat view
// this is the dedicated chat page, no popup yet

let isChatLoading = false;

async function renderChat() {
    const container = document.getElementById('mainContent');
    if (!container) return;

    const hasApiKey = await aiChat.hasApiKey();

    container.innerHTML = `
        <div class="view-container">
            <div class="view-header">
                <h1 class="view-title" style="display: flex; align-items: center; gap: 0.5rem;">
                    <span style="background: linear-gradient(135deg, #a855f7 0%, #ec4899 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">
                        ✨
                    </span>
                    FinFlow AI
                </h1>
                <p class="view-subtitle">Ask questions about your finances</p>
            </div>

            ${!hasApiKey ? `
                <div class="alert alert-warning" style="margin-bottom: 1.5rem;">
                    <svg class="alert-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <div>
                        <strong>API Key Required</strong>
                        <p style="margin: 0.25rem 0 0 0;">
                            Please add your Groq API key in <a href="#settings" style="color: var(--warning-700); text-decoration: underline;">Settings</a> to use the AI assistant.
                        </p>
                    </div>
                </div>
            ` : ''}

            <!-- chat box -->
            <div class="chat-container">
                <div class="chat-messages" id="chatMessages">
                    ${aiChat.messageHistory.length === 0 ? `
                        <div class="chat-empty">
                            <div class="chat-empty-icon">
                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
                                </svg>
                            </div>
                            <h3>How can I help you today?</h3>
                            <p>Ask me anything about your finances - spending habits, budget advice, or savings tips.</p>

                            <div class="suggested-questions">
                                ${aiChat.suggestedQuestions.map(q => `
                                    <button class="suggested-question" onclick="askSuggestedQuestion('${q.text.replace(/'/g, "\\'")}')">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            ${getQuestionIcon(q.icon)}
                                        </svg>
                                        <span>${q.text}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                    ` : renderChatHistory()}
                </div>

                <div class="chat-input-container">
                    <input type="text" class="chat-input" id="chatInput"
                        placeholder="${hasApiKey ? 'Ask a question about your finances...' : 'Add API key in Settings to chat'}"
                        ${!hasApiKey ? 'disabled' : ''}
                        onkeydown="handleChatKeydown(event)">
                    <button class="chat-send-btn" id="chatSendBtn" onclick="sendChatMessage()" ${!hasApiKey ? 'disabled' : ''}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="m22 2-7 20-4-9-9-4 20-7Z"/>
                            <path d="M22 2 11 13"/>
                        </svg>
                    </button>
                </div>
            </div>

            <!-- privacy notice -->
            <div class="privacy-notice" style="margin-top: 1.5rem;">
                <div class="privacy-icon">🔒</div>
                <div>
                    <h4>Privacy Protected</h4>
                    <p>Financial context is sent to Groq for AI analysis. Your raw data remains on your device.</p>
                </div>
            </div>
        </div>
    `;
}

function renderChatHistory() {
    return aiChat.messageHistory.map(msg => `
        <div class="message ${msg.role}">
            <div class="message-bubble">
                ${formatChatMessage(msg.content)}
            </div>
        </div>
    `).join('');
}

function formatChatMessage(content) {
    return content
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`(.*?)`/g, '<code>$1</code>')
        .replace(/\n/g, '<br>');
}

function getQuestionIcon(icon) {
    const icons = {
        'shopping-cart': '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
        'trending-up': '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
        'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
        'piggy-bank': '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2h0V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h0"/>'
    };
    return icons[icon] || icons['target'];
}

async function askSuggestedQuestion(question) {
    const input = document.getElementById('chatInput');
    if (input) {
        input.value = question;
        await sendChatMessage();
    }
}

function handleChatKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendChatMessage();
    }
}

async function sendChatMessage() {
    if (isChatLoading) return;

    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSendBtn');
    const messagesContainer = document.getElementById('chatMessages');

    if (!input || !messagesContainer) return;

    const message = input.value.trim();
    if (!message) return;

    input.value = '';
    input.disabled = true;
    sendBtn.disabled = true;
    isChatLoading = true;

    // clear empty state
    const emptyState = messagesContainer.querySelector('.chat-empty');
    if (emptyState) emptyState.remove();

    // add user msg
    messagesContainer.innerHTML += `
        <div class="message user">
            <div class="message-bubble">${escapeHtml(message)}</div>
        </div>
    `;

    // typing dots
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'message assistant';
    typingIndicator.id = 'typingIndicator';
    typingIndicator.innerHTML = `
        <div class="typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    messagesContainer.appendChild(typingIndicator);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    try {
        const response = await aiChat.sendMessage(message);
        typingIndicator.remove();

        messagesContainer.innerHTML += `
            <div class="message assistant">
                <div class="message-bubble">${formatChatMessage(response)}</div>
            </div>
        `;

        messagesContainer.scrollTop = messagesContainer.scrollHeight;

    } catch (error) {
        console.error('chat error:', error);
        typingIndicator.remove();

        messagesContainer.innerHTML += `
            <div class="message assistant">
                <div class="message-bubble" style="background: var(--danger-50); color: var(--danger-700);">
                    Sorry something went wrong: ${escapeHtml(error.message)}
                </div>
            </div>
        `;

        showToast(error.message, 'error');
    } finally {
        input.disabled = false;
        sendBtn.disabled = false;
        isChatLoading = false;
        input.focus();
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
