import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function GET(request: Request) {
    const requestUrl = new URL(request.url)
    const code = requestUrl.searchParams.get('code')
    let next = requestUrl.searchParams.get('next') || '/'
    const cookieStore = await cookies()

    // Fallback to cookie if query param was stripped
    if (next === '/') {
        const cookieNext = cookieStore.get('auth-return-to')?.value
        if (cookieNext) {
            next = cookieNext
        }
    }

    if (code) {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

        const supabase = createServerClient(supabaseUrl, supabaseKey, {
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch (error) {
                        // The `setAll` method is called by Supabase's `exchangeCodeForSession`
                        // and `auth.getSession`. If it fails, it means the cookies couldn't be set,
                        // which might happen in a redirect context where headers are already sent.
                        // We can safely ignore this error as the redirect will handle the session.
                    }
                },
            },
        })

        const { error } = await supabase.auth.exchangeCodeForSession(code)

        if (!error) {
            // Clear the cookie after use
            const response = NextResponse.redirect(new URL(next, requestUrl.origin))
            response.cookies.delete('auth-return-to')
            return response
        }
    }

    // return the user to an error page with instructions
    return NextResponse.redirect(new URL('/login?message=Could not login with Google', request.url))
}
