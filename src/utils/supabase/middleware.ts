import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    // refresh session if expired - required for Server Components
    const {
        data: { user },
    } = await supabase.auth.getUser()

    // protected routes configuration
    const isLoginRoute = request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/admin-login')
    const isCallbackRoute = request.nextUrl.pathname.startsWith('/auth/callback')
    const isAdminRoute = request.nextUrl.pathname.startsWith('/admin') && !request.nextUrl.pathname.startsWith('/admin-login')

    if (!user && !isLoginRoute && !isCallbackRoute) {
        // block unauthenticated users from all other routes
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    if (user && isLoginRoute) {
        // redirect authenticated users away from auth pages (but explicitly let them pass into the callback route if they ended up there)
        const url = request.nextUrl.clone()

        // Securely check database for role instead of metadata
        const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()

        if (adminData) {
            url.pathname = '/admin'
        } else {
            url.pathname = '/'
        }
        return NextResponse.redirect(url)
    }

    if (user && isAdminRoute) {
        // block non-admins from /admin by verifying against the database
        const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()
        if (!adminData) {
            const url = request.nextUrl.clone()
            url.pathname = '/'
            url.search = '?error=unauthorized_admin'
            return NextResponse.redirect(url)
        }
    }

    return supabaseResponse
}
