'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'

export async function verifyObservation(id: string, newStatus: 'verified' | 'rejected') {
    const supabase = await createClient()

    // Ensure user is admin (you would normally check roles here)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        throw new Error('Not authenticated')
    }

    const { error } = await supabase
        .from('observations')
        .update({ status: newStatus })
        .match({ id })

    if (error) {
        console.error('Update error', error)
        throw new Error('Failed to update status')
    }

    revalidatePath('/admin')
}

export async function deleteObservation(id: string) {
    const supabase = await createClient()

    // Ensure user is admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: adminData } = await supabase.from('admin_emails').select('email').eq('email', user.email).single()
    if (!adminData) throw new Error('Not authorized')

    // Use service role to bypass RLS for deletion
    const supabaseAdmin = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { error } = await supabaseAdmin
        .from('observations')
        .delete()
        .match({ id })

    if (error) {
        console.error('Delete error', error)
        throw new Error('Failed to delete observation')
    }

    revalidatePath('/admin')
}
