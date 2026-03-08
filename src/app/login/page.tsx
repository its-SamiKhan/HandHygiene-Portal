'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { toast } from 'sonner'
import { Suspense } from 'react'

function LoginForm() {
    const [loginType, setLoginType] = useState<'user' | 'admin'>('user')
    const [isLoading, setIsLoading] = useState(false)
    const router = useRouter()
    const searchParams = useSearchParams()
    const errorMessage = searchParams.get('message')
    const supabase = createClient()

    // Display error if any using useEffect for Next.js app router searchParams
    useEffect(() => {
        if (errorMessage) toast.error(errorMessage)
    }, [errorMessage])

    // We perform client-side auth so we can route appropriately depending on role and bypass if needed.
    // We can also route to `/admin` manually.

    const handleGoogleLogin = async () => {
        setIsLoading(true)
        try {
            const nextUrl = loginType === 'admin' ? '/admin' : '/'
            // Save intended destination in a cookie to prevent query params getting stripped
            document.cookie = `auth-return-to=${nextUrl}; path=/; max-age=300; SameSite=Lax`

            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: `${window.location.origin}/auth/callback?next=${nextUrl}`
                }
            })
            if (error) throw error
            // Supabase redirects automatically
        } catch (error: any) {
            toast.error(error.message || 'Google Authentication Failed')
            setIsLoading(false)
        }
    }

    return (
        <div className="bg-medical-blue dark:bg-background-dark font-display min-h-screen flex items-center justify-center p-4">
            <div className="w-full max-w-[440px] bg-white dark:bg-slate-900 shadow-xl rounded-xl overflow-hidden border border-primary-custom/10">

                {/* Header/Logo Section */}
                <div className="pt-10 pb-6 flex flex-col items-center">
                    <div className="size-16 bg-primary-custom/10 rounded-full flex items-center justify-center mb-4 text-primary-custom">
                        <span className="material-symbols-outlined !text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>clean_hands</span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Hand Hygiene Portal</h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Clinical Safety Management System</p>
                </div>

                <div className="px-8 pb-10">

                    {/* User/Admin Toggle */}
                    <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-8">
                        <label className="flex-1">
                            <input
                                checked={loginType === 'user'}
                                onChange={() => setLoginType('user')}
                                className="hidden peer"
                                name="login-type"
                                type="radio"
                                value="user"
                            />
                            <div className="py-2.5 text-center cursor-pointer rounded-md text-sm font-semibold transition-all peer-checked:bg-white dark:peer-checked:bg-slate-700 peer-checked:text-primary-custom peer-checked:shadow-sm text-slate-500 dark:text-slate-400">
                                User
                            </div>
                        </label>
                        <label className="flex-1">
                            <input
                                checked={loginType === 'admin'}
                                onChange={() => setLoginType('admin')}
                                className="hidden peer"
                                name="login-type"
                                type="radio"
                                value="admin"
                            />
                            <div className="py-2.5 text-center cursor-pointer rounded-md text-sm font-semibold transition-all peer-checked:bg-white dark:peer-checked:bg-slate-700 peer-checked:text-primary-custom peer-checked:shadow-sm text-slate-500 dark:text-slate-400">
                                Admin
                            </div>
                        </label>
                    </div>

                    {/* Error Message Display */}
                    {errorMessage && (
                        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm font-medium mb-6 border border-red-200 dark:border-red-900/50 flex items-center gap-2">
                            <span className="material-symbols-outlined text-[20px]">error</span>
                            {errorMessage}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={isLoading}
                        className="w-full mt-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold py-3.5 rounded-lg transition-all flex items-center justify-center gap-3 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                        </svg>
                        Sign in with Google
                    </button>

                    {/* Secondary Action */}
                    <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Trouble logging in? <a className="text-primary-custom font-semibold hover:underline" href="#">Contact Support</a>
                        </p>
                    </div>
                </div>

                {/* System Status Footer */}
                <div className="bg-slate-50 dark:bg-slate-800/50 px-8 py-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <div className="size-2 bg-emerald-500 rounded-full animate-pulse"></div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">System Online</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">v4.2.0-clinical</span>
                </div>

            </div>
        </div>
    )
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
            <LoginForm />
        </Suspense>
    )
}
