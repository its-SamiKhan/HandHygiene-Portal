'use server'

import { createClient } from '@/utils/supabase/server'

export async function getAdminEmails() {
    const supabase = await createClient()

    // Ensure user is admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()
    if (!adminData) throw new Error('Not authorized')

    const { data, error } = await supabase
        .from('admin_emails')
        .select('*')
        .order('created_at', { ascending: false })

    if (error) {
        console.error('Fetch error', error)
        throw new Error('Failed to fetch admin emails')
    }

    return data
}

export async function addAdminEmail(email: string) {
    const supabase = await createClient()

    // Ensure user is admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()
    if (!adminData) throw new Error('Not authorized')

    const { error } = await supabase
        .from('admin_emails')
        .insert([{ email }])

    if (error) {
        console.error('Insert error', error)
        if (error.code === '23505') throw new Error('Email is already an administrator')
        throw new Error('Failed to add admin email')
    }
}

export async function removeAdminEmail(emailToDelete: string) {
    const supabase = await createClient()

    // Ensure user is admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()
    if (!adminData) throw new Error('Not authorized')

    // Prevent removing yourself to avoid accidental lockouts
    if (user.email === emailToDelete) {
        throw new Error('You cannot remove your own admin privileges')
    }

    const { error } = await supabase
        .from('admin_emails')
        .delete()
        .eq('email', emailToDelete)

    if (error) {
        console.error('Delete error', error)
        throw new Error('Failed to remove admin email')
    }
}
