// router.js - handles page navigation
// simple hash-based router, nothing too fancy

const router = {
    routes: {},

    // register a route with its render function
    register(path, callback) {
        this.routes[path] = callback;
    },

    // go 2 a specific page
    navigate(path) {
        window.location.hash = path;
    },

    // get current route from the hash
    getCurrentRoute() {
        return window.location.hash.slice(1) || 'dashboard';
    },

    // handle route changes
    async handleRoute() {
        const route = this.getCurrentRoute();
        const renderFn = this.routes[route];

        if (renderFn) {
            try {
                await renderFn();
            } catch (error) {
                console.error('route error:', error);
            }
        } else {
            // fallback 2 dashboard if route doesnt exist
            this.navigate('dashboard');
            return;
        }

        // highlight the active nav link
        this.updateActiveNav(route);
    },

    // update which nav link is highlighted
    updateActiveNav(route) {
        // desktop sidebar nav
        document.querySelectorAll('.nav-link').forEach(link => {
            const linkRoute = link.getAttribute('data-route');
            if (linkRoute === route) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    },

    // set up the router - listen 4 hash changes
    init() {
        window.addEventListener('hashchange', () => this.handleRoute());

        // handle initial route on page load
        if (!window.location.hash) {
            window.location.hash = 'dashboard';
        } else {
            this.handleRoute();
        }
    }
};
