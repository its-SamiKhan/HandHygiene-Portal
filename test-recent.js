require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
supabase.from('observations').select('id, created_at, image_path, submission_type').order('created_at', { ascending: false }).limit(5).then(res => console.log(res.data));
