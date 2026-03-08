import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import JSZip from 'jszip'

// Secret key to verify the Activepieces Agent is the one calling this endpoint
const AGENT_SECRET = process.env.AGENT_SECRET || 'secret-agent-key-123'

export async function GET(request: NextRequest) {
    try {
        // 1. Authenticate the Agent
        const authHeader = request.headers.get('authorization')
        if (authHeader !== `Bearer ${AGENT_SECRET}`) {
            return NextResponse.json({ error: 'Unauthorized Agent' }, { status: 401 })
        }

        // 2. Init Supabase Admin Client (so we can bypass RLS to get ALL data)
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        // We use the service_role key to bypass RLS, if not available fallback to anon
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

        const supabase = createServerClient(supabaseUrl, supabaseKey, {
            cookies: {
                getAll() { return [] },
                setAll() { },
            },
        })

        // 3. Fetch all pending observations
        const { data: observations, error: dbError } = await supabase
            .from('observations')
            .select('*')
            .eq('status', 'pending')
            .order('created_at', { ascending: true })

        if (dbError) throw dbError
        if (!observations || observations.length === 0) {
            return NextResponse.json({ message: 'No new observations to export.' })
        }

        // 4. Create a new ZIP file
        const zip = new JSZip()
        const photosFolder = zip.folder('photos')

        // 5. Add the JSON Data to the ZIP
        // We clean up the data so the AI gets a perfect structured file
        const exportData = observations.map(obs => ({
            id: obs.id,
            timestamp: obs.created_at,
            user_id: obs.user_id,
            type: obs.submission_type,
            gps: {
                lat: obs.lat,
                lng: obs.lng,
                accuracy_m: obs.acc,
            },
            location_detected: {
                facility: obs.facility,
                address: obs.location_display
            },
            notes: obs.notes,
            compliance_percent: obs.compliance_percent,
            form_data: obs.structured_data,
            photo_filename: obs.submission_type !== 'digital' ? obs.image_path.split('/').pop() : null
        }))

        zip.file('observations_data.json', JSON.stringify(exportData, null, 2))

        // 6. Download and Add Photos to the ZIP
        let photoCount = 0;
        for (const obs of observations) {
            if (obs.image_path && (obs.submission_type === 'photo' || obs.submission_type === 'both')) {
                const { data: fileData, error: downloadError } = await supabase.storage
                    .from('observations')
                    .download(obs.image_path)

                if (fileData && !downloadError) {
                    // Extract just the filename from the path
                    const filename = obs.image_path.split('/').pop() || `photo_${obs.id}.jpg`
                    photosFolder?.file(filename, fileData)
                    photoCount++
                } else {
                    console.error(`Failed to download image ${obs.image_path}:`, downloadError)
                }
            }
        }

        // 7. Generate the final ZIP as a standard Uint8Array (Web standard)
        const zipContent = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
        const zipBlob = new Blob([zipContent as any], { type: 'application/zip' })

        // 8. Return the ZIP stream to Activepieces
        return new NextResponse(zipBlob, {
            status: 200,
            headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': `attachment; filename="hand_hygiene_export_${new Date().toISOString().slice(0, 10)}.zip"`
            }
        })

    } catch (error: any) {
        console.error('Export Error:', error)
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
    }
}
