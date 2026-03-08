import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const supabase = createClient(supabaseUrl, supabaseKey)

async function run() {
    const { data, error } = await supabase.auth.admin.listUsers()
    if (error) {
        console.error("Error fetching users:", error)
        return
    }

    const emails = data.users.map(u => u.email)
    console.log("Found emails:", emails)
}
run()
