'use server'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export async function loginAdmin(formData: FormData) {
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const supabase = await createClient()

    const { error, data } = await supabase.auth.signInWithPassword({
        email,
        password,
    })

    if (error) {
        return redirect('/admin-login?message=Could not authenticate admin')
    }

    // Check role in user_metadata
    if (data.user?.user_metadata?.role !== 'admin') {
        await supabase.auth.signOut()
        return redirect('/admin-login?message=Access Denied. You are not an admin.')
    }

    return redirect('/admin')
}
