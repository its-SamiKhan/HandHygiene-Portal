require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: obs } = await supabase.from('observations').select('created_at, compliance_percent, submission_type');
    console.log("Stats count:", obs?.length);
    console.log("Compliance percent values:", obs?.filter(o => o.compliance_percent !== null).map(o => o.compliance_percent));
}
check();
