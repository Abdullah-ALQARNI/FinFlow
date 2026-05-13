// auth.js - handles login n register using supabase auth
// way simpler than the old sha-256 + indexeddb approach
// supabase handles sessions automatically so no more manual sessionStorage stuff

const auth = {
    // keep the current user in memory so we dont have 2 hit the api every time
    _currentUser: null,

    // create a new account
    async register(displayName, email, password) {
        if (!displayName || !email || !password) {
            throw new Error('All fields are required');
        }

        if (password.length < 6) {
            throw new Error('Password must be at least 6 characters');
        }

        // supabase handles the actual signup
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                // store the display name in the user metadata
                data: {
                    display_name: displayName,
                    username: displayName.toLowerCase()
                }
            }
        });

        if (error) {
            // make the supabase error messages a bit friendlier
            if (error.message.includes('already registered')) {
                throw new Error('Email already registered');
            }
            throw new Error(error.message);
        }

        // save who just logged in
        this._currentUser = this._formatUser(data.user);
        console.log('[Auth] registered new user:', email);
        return this._currentUser;
    },

    // log in with email n password
    async login(email, password) {
        if (!email || !password) {
            throw new Error('Email and password are required');
        }

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        // dont give away too much info if it fails
        if (error) throw new Error('Invalid email or password');

        this._currentUser = this._formatUser(data.user);
        console.log('[Auth] logged in:', email);
        return this._currentUser;
    },

    // log out - supabase clears the session token
    async logout() {
        await supabaseClient.auth.signOut();
        this._currentUser = null;
        console.log('[Auth] logged out');
    },

    // get whos currently logged in
    getCurrentUser() {
        return this._currentUser;
    },

    // quick check if somebodys logged in
    isLoggedIn() {
        return this._currentUser !== null;
    },

    // shortcut 2 get the user id (its a uuid string now instead of an int)
    getUserId() {
        return this._currentUser ? this._currentUser.id : null;
    },

    // restore session on page load - supabase keeps the token in localStorage automatically
    // returns true if they were already logged in, false if they need 2 log in
    async restoreSession() {
        const { data: { session } } = await supabaseClient.auth.getSession();

        if (session?.user) {
            this._currentUser = this._formatUser(session.user);
            return true;
        }

        return false;
    },

    // turn a supabase user object into our simpler format
    _formatUser(user) {
        if (!user) return null;
        return {
            id:          user.id,
            username:    user.user_metadata?.username    || user.email,
            displayName: user.user_metadata?.display_name || user.email.split('@')[0],
            email:       user.email
        };
    }
};
