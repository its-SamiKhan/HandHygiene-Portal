import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url)
    const lat = searchParams.get('lat')
    const lon = searchParams.get('lon')

    if (!lat || !lon) {
        return NextResponse.json({ error: 'Missing lat or lon' }, { status: 400 })
    }

    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
            {
                headers: {
                    'User-Agent': 'HandHygienePhotoLog/1.0',
                },
            }
        )

        if (!res.ok) {
            return NextResponse.json(
                { error: 'Failed to fetch location' },
                { status: res.status }
            )
        }

        const data = await res.json()
        return NextResponse.json(data)
    } catch (error) {
        console.error('Geocode error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch location' },
            { status: 500 }
        )
    }
}
