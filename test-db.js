require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function run() {
    const { data: obs, error: obsError } = await supabase.from('observations').select('*');
    console.log("Total observations (Service Role):", obs?.length);
    console.log("First observation:", obs && obs.length > 0 ? obs[0] : null);
    
    const { data: users } = await supabase.auth.admin.listUsers();
    console.log("User email:", users.users[0]?.email);
    
    // Test the normal user client
    const supabaseNormal = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    // login
    // we can't login easily with google here, but we can just use the DB
}
run();
