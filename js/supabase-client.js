// supabase-client.js - sets up the connection 2 supabase
// this needs 2 load before everything else so the rest of the app can use supabaseClient

const SUPABASE_URL = 'https://ukzubrbcspjkozycbekj.supabase.co';
const SUPABASE_KEY = 'sb_publishable_fqrcefFCpQPvVHz3LYSglw_h3JjzaUp';

// create the client - this is what talks 2 the database
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

console.log('[Supabase] client ready');
