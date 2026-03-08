import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET() {
    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Test what data is physically in the DB
    const { data: numObs } = await supabase.from('observations').select('*')
    // Test the admin emails
    const { data: admins } = await supabase.from('admin_emails').select('*')

    return NextResponse.json({
        totalObservationsInDB: numObs?.length,
        admins: admins
    })
}
