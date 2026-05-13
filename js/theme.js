// theme.js - dark/light mode toggle
// uses class-based theming with system preference detection

const themeManager = {
    // get current theme from storage or system preference
    getTheme() {
        const saved = localStorage.getItem('finflow_theme');
        if (saved) return saved;

        // check system preference if nothing saved
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    },

    // apply theme 2 the page
    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('finflow_theme', theme);

        // update icon on the toggle button
        this.updateToggleIcon(theme);
    },

    // switch between light n dark
    toggle() {
        const current = this.getTheme();
        const newTheme = current === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme);
    },

    // update the icon on the theme toggle btn
    updateToggleIcon(theme) {
        const btn = document.getElementById('themeToggle') || document.getElementById('themeToggleDesktop');
        if (!btn) return;

        if (theme === 'dark') {
            btn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="5"/>
                    <line x1="12" y1="1" x2="12" y2="3"/>
                    <line x1="12" y1="21" x2="12" y2="23"/>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                    <line x1="1" y1="12" x2="3" y2="12"/>
                    <line x1="21" y1="12" x2="23" y2="12"/>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>`;
        } else {
            btn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>`;
        }
    },

    // listen 4 system preference changes
    watchSystemPreference() {
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                // only auto-switch if user hasnt manually set a preference
                if (!localStorage.getItem('finflow_theme')) {
                    this.setTheme(e.matches ? 'dark' : 'light');
                }
            });
        }
    },

    // set it all up
    init() {
        const theme = this.getTheme();
        this.setTheme(theme);
        this.watchSystemPreference();

        // attach click listener 2 the toggle btn
        const btn = document.getElementById('themeToggle');
        if (btn) {
            btn.addEventListener('click', () => this.toggle());
        }
    }
};
