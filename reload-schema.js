require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

async function reload() {
    const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    // You can't run NOTIFY from the REST API directly unless you have an RPC that executes arbitrary SQL.
    // The easiest way is to push the schema again or use the real DB connection.
    // Let's create another RPC that reloads the cache. Actually, if it's local we just restart.
    // Let's print the supabase URL to see if it's local.
    console.log(process.env.NEXT_PUBLIC_SUPABASE_URL);
}
reload().catch(console.error);
