import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import AdminDashboard from './client-page'

export default async function AdminPage() {
    const supabase = await createClient()

    // Get user session
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Fetch observations alongside the submitter's email and name 
    const { data: observations, error } = await supabase
        .rpc('get_admin_observations')

    if (error) {
        console.error('Error fetching observations', error)
    }

    return <AdminDashboard initialData={observations || []} />
}
