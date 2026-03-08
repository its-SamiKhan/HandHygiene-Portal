require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: obs, error } = await supabase.from('observations').select('created_at, compliance_percent, submission_type, structured_data');
    if (error) { console.error(error); return; }

    console.log("Found:", obs.length, "observations");
    obs.forEach(o => {
        const date = new Date(o.created_at);
        console.log(`Type: ${o.submission_type}, Date: ${date.toLocaleDateString()}, HasStructured: ${!!o.structured_data}, %: ${o.compliance_percent}`);
    });
}
check();
