require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkStorage() {
    console.log("Testing connection...");
    const { data: buckets, error: bError } = await supabase.storage.listBuckets();
    console.log("Buckets:", buckets ? buckets.map(b => b.name) : 'none', "Error:", bError);

    const { data: files, error: fError } = await supabase.storage.from('observations').list();
    console.log("Files at root of observations:", files, "Error:", fError);

    const { data: obs, error: obsError } = await supabase.from('observations').select('*').eq('submission_type', 'photo');
    console.log("Photo DB records:", obs ? obs.length : 'none', "Error:", obsError);
}

checkStorage().catch(console.error);
