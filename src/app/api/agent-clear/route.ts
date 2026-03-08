import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Secret key to verify the Activepieces Agent is the one calling this endpoint
const AGENT_SECRET = process.env.AGENT_SECRET || 'secret-agent-key-123'

export async function POST(request: NextRequest) {
    try {
        // 1. Authenticate the Agent
        const authHeader = request.headers.get('authorization')
        if (authHeader !== `Bearer ${AGENT_SECRET}`) {
            return NextResponse.json({ error: 'Unauthorized Agent' }, { status: 401 })
        }

        // 2. Init Supabase Admin Client
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

        const supabase = createServerClient(supabaseUrl, supabaseKey, {
            cookies: { getAll() { return [] }, setAll() { } },
        })

        // 3. Find all rows we are about to delete so we know which images to delete from Storage first
        const { data: observations, error: fetchError } = await supabase
            .from('observations')
            .select('id, image_path, submission_type')
            .eq('status', 'pending')

        if (fetchError) throw fetchError

        if (!observations || observations.length === 0) {
            return NextResponse.json({ message: 'No pending observations to clear.' })
        }

        // 4. Delete the Photos from the Storage Bucket
        const imagePathsToDelete = observations
            .filter(obs => obs.image_path)
            .map(obs => obs.image_path)

        if (imagePathsToDelete.length > 0) {
            const { error: storageError } = await supabase.storage
                .from('observations')
                .remove(imagePathsToDelete)

            if (storageError) {
                console.error("Storage Deletion Warning:", storageError)
                // We might proceed anyway to clear the DB, but logging is vital
            }
        }

        // 5. Delete the Rows from the Database
        const idsToDelete = observations.map(obs => obs.id)

        const { error: dbDeleteError } = await supabase
            .from('observations')
            .delete()
            .in('id', idsToDelete)

        if (dbDeleteError) throw dbDeleteError

        return NextResponse.json({
            success: true,
            message: `Successfully deleted ${observations.length} observations and ${imagePathsToDelete.length} photos.`
        })

    } catch (error: any) {
        console.error('Clear Error:', error)
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
    }
}
