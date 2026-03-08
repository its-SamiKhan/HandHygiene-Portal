'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/utils/supabase/client'
import { verifyObservation, deleteObservation } from '@/actions/admin'
import { getAdminEmails, addAdminEmail, removeAdminEmail } from '@/actions/admin-management'
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
    Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Filter, UserPlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { User } from '@supabase/supabase-js'

// Dynamically import Map with no SSR
const Map = dynamic(() => import('@/components/Map'), {
    ssr: false,
    loading: () => <div className="h-48 w-full bg-slate-100 animate-pulse flex items-center justify-center rounded-md">Loading Map...</div>
})

type Observation = {
    id: string
    created_at: string
    lat: number
    lng: number
    acc: number
    location_display: string
    facility: string
    notes: string
    image_path: string | null
    image_public_url: string | null
    status: 'pending' | 'verified' | 'rejected'
    submission_type: 'photo' | 'digital' | 'both'
    compliance_percent?: number
    structured_data?: any
    submitter_email?: string
    submitter_name?: string
    submitter_avatar?: string
}

export default function AdminDashboard({ initialData }: { initialData: Observation[] }) {
    const [data, setData] = useState<Observation[]>(initialData)
    const [selectedObs, setSelectedObs] = useState<Observation | null>(null)
    const [isUpdating, setIsUpdating] = useState(false)
    const [user, setUser] = useState<User | null>(null)

    // Admin Management State
    const [showAdminModal, setShowAdminModal] = useState(false)
    const [adminEmails, setAdminEmails] = useState<{ email: string, created_at: string }[]>([])
    const [newAdminEmail, setNewAdminEmail] = useState('')
    const [isLoadingAdmins, setIsLoadingAdmins] = useState(false)

    // Filters
    const [typeFilter, setTypeFilter] = useState<string>('all')
    const [statusFilter, setStatusFilter] = useState<string>('all')

    const router = useRouter()
    const supabase = createClient()

    const handleLogout = async () => {
        setIsUpdating(true)
        try {
            await supabase.auth.signOut()
            router.push('/login')
        } catch (error) {
            toast.error('Failed to log out')
        } finally {
            setIsUpdating(false)
        }
    }

    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => {
            setUser(user)
        })

        // Subscribe to real-time changes
        const channel = supabase.channel('realtime_observations')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'observations' }, (payload) => {
                if (payload.eventType === 'INSERT') {
                    setData(prev => [payload.new as Observation, ...prev])
                    toast.info('New observation received!')
                } else if (payload.eventType === 'UPDATE') {
                    setData(prev => prev.map(obs => obs.id === payload.new.id ? payload.new as Observation : obs))
                } else if (payload.eventType === 'DELETE') {
                    setData(prev => prev.filter(obs => obs.id !== payload.old.id))
                }
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [supabase])

    const getImageUrl = (path: string | null) => {
        if (!path) return null
        return supabase.storage.from('observations').getPublicUrl(path).data.publicUrl
    }

    const handleVerify = async (id: string, newStatus: 'verified' | 'rejected') => {
        setIsUpdating(true)
        try {
            await verifyObservation(id, newStatus)
            toast.success(`Observation marked as ${newStatus}`)
            setSelectedObs(null)
            router.refresh()
        } catch (error) {
            toast.error('Failed to update status')
        } finally {
            setIsUpdating(false)
        }
    }

    const handleDeleteSubmission = async (id: string) => {
        if (!confirm('Are you certain you want to permanently delete this submission? This cannot be undone.')) return
        setIsUpdating(true)
        try {
            await deleteObservation(id)
            toast.success('Observation deleted permanently')
            setSelectedObs(null)
            router.refresh()
        } catch (error) {
            toast.error('Failed to delete observation')
        } finally {
            setIsUpdating(false)
        }
    }

    const filteredData = data.filter((obs: Observation) => {
        if (typeFilter !== 'all' && obs.submission_type !== typeFilter) return false
        if (statusFilter !== 'all' && obs.status !== statusFilter) return false
        return true
    })

    // Admin Management Functions
    const loadAdmins = async () => {
        setIsLoadingAdmins(true)
        try {
            const data = await getAdminEmails()
            setAdminEmails(data)
        } catch (error) {
            toast.error('Failed to load administrators')
        } finally {
            setIsLoadingAdmins(false)
        }
    }

    const handleAddAdmin = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newAdminEmail) return
        setIsUpdating(true)
        try {
            await addAdminEmail(newAdminEmail)
            toast.success(`${newAdminEmail} is now an admin!`)
            setNewAdminEmail('')
            loadAdmins() // refresh list
        } catch (error: any) {
            toast.error(error.message)
        } finally {
            setIsUpdating(false)
        }
    }

    const handleRemoveAdmin = async (email: string) => {
        if (!confirm(`Are you sure you want to remove ${email}?`)) return
        setIsUpdating(true)
        try {
            await removeAdminEmail(email)
            toast.success(`${email} removed successfully.`)
            loadAdmins() // refresh list
        } catch (error: any) {
            toast.error(error.message)
        } finally {
            setIsUpdating(false)
        }
    }

    // Calculate 7-day compliance trend
    const computedData = data.map(obs => {
        if (obs.compliance_percent == null && obs.submission_type === 'digital' && obs.structured_data?.opportunities) {
            const opps = obs.structured_data.opportunities;
            const compliantCount = opps.filter((o: any) => o.actions?.hr || o.actions?.hw).length;
            if (opps.length > 0) {
                return { ...obs, compliance_percent: Math.round((compliantCount / opps.length) * 100) };
            }
        }
        return obs;
    });

    const last7Days = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - (6 - i))
        return d
    })

    const trendData = last7Days.map(date => {
        const dayData = computedData.filter((obs: Observation) => {
            const obsDate = new Date(obs.created_at)
            return obsDate.getDate() === date.getDate() &&
                obsDate.getMonth() === date.getMonth() &&
                obsDate.getFullYear() === date.getFullYear()
        })

        const digitalCount = dayData.filter((d) => d.submission_type === 'digital').length;
        const photoCount = dayData.filter((d) => d.submission_type === 'photo').length;
        const total = digitalCount + photoCount;

        return {
            day: date.toLocaleDateString('en-US', { weekday: 'short' }),
            digitalCount,
            photoCount,
            total,
            hasData: total > 0
        }
    })

    const maxTotal = Math.max(1, ...trendData.map(d => d.total));

    return (
        <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 antialiased">
            {/* Header Section */}
            <header className="sticky top-0 z-10 flex flex-wrap items-center bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md p-4 justify-between border-b border-primary-custom/10">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-custom/10 text-primary-custom">
                        <span className="material-symbols-outlined">health_and_safety</span>
                    </div>
                    <div>
                        <h1 className="text-xl font-bold leading-tight tracking-tight">Admin Overview</h1>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Administrator'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 mt-2 sm:mt-0">
                    <button
                        onClick={handleLogout}
                        disabled={isUpdating}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-custom/5 hover:bg-primary-custom/10 transition-colors text-slate-700 dark:text-slate-300 pointer-events-auto"
                        title="Log out"
                    >
                        <span className="material-symbols-outlined">logout</span>
                    </button>
                    <div className="h-10 w-10 overflow-hidden rounded-full border-2 border-primary-custom/20 bg-primary-custom/10 flex items-center justify-center text-primary-custom">
                        {user?.user_metadata?.avatar_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img alt="Admin Profile" className="h-full w-full object-cover" src={user.user_metadata.avatar_url} />
                        ) : (
                            <span className="material-symbols-outlined">person</span>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex-1 p-4 pb-24 space-y-6">

                {/* Stats row */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2 rounded-xl p-4 bg-white dark:bg-slate-800 shadow-sm border border-primary-custom/5 justify-center">
                        <div className="flex items-center justify-between mb-auto">
                            <span className="material-symbols-outlined text-primary-custom text-xl">assignment_turned_in</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium mt-2">Total Submissions</p>
                        <p className="text-slate-900 dark:text-white text-3xl font-bold tracking-tight">{filteredData.length}</p>
                    </div>

                    <div className="flex flex-col rounded-xl p-4 bg-white dark:bg-slate-800 shadow-sm border border-primary-custom/5">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm">Submission Graph</h3>
                            <div className="flex gap-2 text-[10px] sm:text-xs font-semibold">
                                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm"></span>Digital</span>
                                <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500 shadow-sm"></span>Photo</span>
                            </div>
                        </div>
                        <div className="h-16 w-full flex items-end gap-1 px-1 mt-auto">
                            {trendData.map((d, i) => (
                                <div key={i} className="flex-1 h-full w-full flex flex-col justify-end group relative items-center gap-[1px]">
                                    {d.hasData && (
                                        <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 dark:bg-slate-700 text-white text-[10px] font-bold rounded px-1.5 py-0.5 whitespace-nowrap z-10 pointer-events-none text-center leading-tight shadow-md">
                                            {d.total} Total <br />
                                            <span className="text-emerald-400">{d.digitalCount} D</span> / <span className="text-blue-400">{d.photoCount} P</span>
                                        </div>
                                    )}
                                    {d.hasData ? (
                                        <>
                                            {d.digitalCount > 0 && <div className="w-full bg-emerald-500 rounded-t-sm transition-all" style={{ height: `${Math.max((d.digitalCount / maxTotal) * 100, 5)}%` }}></div>}
                                            {d.photoCount > 0 && <div className={`w-full bg-blue-500 transition-all ${d.digitalCount === 0 ? 'rounded-t-sm' : ''}`} style={{ height: `${Math.max((d.photoCount / maxTotal) * 100, 5)}%` }}></div>}
                                        </>
                                    ) : (
                                        <div className="w-full h-[10%] bg-slate-100 dark:bg-slate-800 rounded-t-sm transition-all"></div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-between mt-1 text-[8px] sm:text-[10px] text-slate-400 uppercase font-bold tracking-wider px-1">
                            {trendData.map((d, i) => <span key={i} className="flex-1 text-center truncate">{d.day.substring(0, 3)}</span>)}
                        </div>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none snap-x">
                    <div className="snap-start shrink-0 bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-primary-custom/5 flex items-center p-1">
                        <button
                            onClick={() => setTypeFilter('all')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${typeFilter === 'all' ? 'bg-primary-custom text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            All Data
                        </button>
                        <button
                            onClick={() => setTypeFilter('photo')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${typeFilter === 'photo' ? 'bg-primary-custom text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            Photos
                        </button>
                        <button
                            onClick={() => setTypeFilter('digital')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${typeFilter === 'digital' ? 'bg-primary-custom text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            Digital
                        </button>
                    </div>

                    <div className="snap-start shrink-0 bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-primary-custom/5 flex items-center p-1">
                        <button
                            onClick={() => setStatusFilter('all')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${statusFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            Any Status
                        </button>
                        <button
                            onClick={() => setStatusFilter('pending')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${statusFilter === 'pending' ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            Pending
                        </button>
                        <button
                            onClick={() => setStatusFilter('verified')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${statusFilter === 'verified' ? 'bg-emerald-500 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                            Verified
                        </button>
                    </div>
                </div>

                {/* Recent Activity Section */}
                <section className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Submissions Queue</h3>
                    </div>

                    <div className="space-y-2">
                        {filteredData.length === 0 ? (
                            <div className="text-center p-8 bg-white dark:bg-slate-800 rounded-xl border border-primary-custom/5 shadow-sm text-slate-500">
                                No submissions match your filters.
                            </div>
                        ) : null}

                        {filteredData.map((obs) => (
                            <div
                                key={obs.id}
                                onClick={() => setSelectedObs(obs)}
                                className="flex flex-col sm:flex-row gap-4 bg-white dark:bg-slate-800 p-3 rounded-xl border border-primary-custom/5 shadow-sm transition-transform active:scale-[0.98] cursor-pointer hover:shadow-md"
                            >
                                {/* Left Profile/Icon Area */}
                                <div className="flex items-center gap-4 w-full sm:w-auto">
                                    <div className="relative shrink-0">
                                        {obs.submission_type === 'photo' ? (
                                            <div className="h-12 w-12 rounded-full overflow-hidden bg-slate-100 border">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={getImageUrl(obs.image_path) || '/placeholder-document.png'} alt="Photo Evidence" className="h-full w-full object-cover" />
                                            </div>
                                        ) : (
                                            <div className="h-12 w-12 rounded-full bg-primary-custom/10 flex items-center justify-center text-primary-custom font-bold text-lg">
                                                {obs.structured_data?.header?.observer?.substring(0, 2).toUpperCase() || 'DG'}
                                            </div>
                                        )}

                                        <div className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white dark:border-slate-800 text-white
                                            ${obs.status === 'verified' ? 'bg-emerald-500' : obs.status === 'rejected' ? 'bg-red-500' : 'bg-amber-500'}
                                        `}>
                                            <span className="material-symbols-outlined text-[12px] font-bold">
                                                {obs.status === 'verified' ? 'check' : obs.status === 'rejected' ? 'close' : 'priority_high'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                            {obs.submission_type === 'photo' ? 'Scanned Paper Form' : `${obs.structured_data?.header?.observer || 'Unknown'} (Digital)`}
                                        </p>
                                        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                                            {obs.facility || <span className="italic">No Facility</span>}
                                            {obs.compliance_percent != null && (
                                                <span className={`ml-2 inline-flex ${obs.compliance_percent >= 80 ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                    - {obs.compliance_percent}% Score
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="hidden sm:block text-right ml-auto">
                                    <p className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">{new Date(obs.created_at).toLocaleDateString()}</p>
                                    <p className="text-[11px] font-semibold text-slate-400">{new Date(obs.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </main>

            {/* Bottom Nav */}
            <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-primary-custom/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg px-4 pb-6 pt-3">
                <div className="mx-auto flex max-w-md items-center justify-around gap-2">
                    <button className="flex flex-1 flex-col items-center gap-1 group">
                        <div className="flex h-10 w-12 items-center justify-center rounded-full bg-primary-custom/10 text-primary-custom transition-all">
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>dashboard</span>
                        </div>
                        <p className="text-[11px] font-bold text-primary-custom">Dashboard</p>
                    </button>
                    <button onClick={() => {
                        setShowAdminModal(true)
                        loadAdmins()
                    }} className="flex flex-1 flex-col items-center gap-1 group">
                        <div className="flex h-10 w-12 items-center justify-center rounded-full text-slate-400 hover:text-primary-custom transition-all">
                            <span className="material-symbols-outlined">manage_accounts</span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Manage Admins</p>
                    </button>
                    <button onClick={handleLogout} className="flex flex-1 flex-col items-center gap-1 group">
                        <div className="flex h-10 w-12 items-center justify-center rounded-full text-slate-400 hover:text-primary-custom transition-all">
                            <span className="material-symbols-outlined">logout</span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Log Out</p>
                    </button>
                </div>
            </nav>


            {/* Detail Modal (Preserved but styled slightly to match) */}
            {/* Detail Modal */}
            <Dialog open={!!selectedObs} onOpenChange={(open) => !open && setSelectedObs(null)}>
                <DialogContent showCloseButton={false} className="sm:max-w-[95vw] md:max-w-4xl lg:max-w-5xl w-[95vw] lg:w-[90vw] max-h-[90vh] p-0 overflow-hidden bg-background-light dark:bg-background-dark font-display rounded-2xl">
                    <ScrollArea className="h-full max-h-[90vh]">
                        {selectedObs && (
                            <div className="flex flex-col relative w-full h-full">

                                {/* Header Area */}
                                <div className="p-5 sm:p-6 pb-4 border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 sticky top-0 z-[9999] backdrop-blur-sm">
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-start justify-between">
                                            <DialogTitle className="text-xl sm:text-2xl font-bold flex flex-wrap items-center gap-3 text-slate-900 dark:text-slate-100">
                                                Review Submission
                                                <Badge variant="outline" className="capitalize text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm">{selectedObs.submission_type}</Badge>
                                                <Badge variant="outline" className="text-xs sm:text-sm border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-800/50 dark:text-emerald-400 font-bold">
                                                    {selectedObs.compliance_percent != null ? `${selectedObs.compliance_percent}% Compliance` : 'No Score'}
                                                </Badge>
                                            </DialogTitle>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 -mt-1 -mr-1"
                                                onClick={() => setSelectedObs(null)}
                                            >
                                                <span className="material-symbols-outlined text-xl">close</span>
                                            </Button>
                                        </div>

                                        {/* Restored Submitter Info */}
                                        <div className="inline-flex items-center gap-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-2 pr-4 rounded-full max-w-fit">
                                            <div className="h-9 w-9 rounded-full overflow-hidden bg-primary-custom/10 flex items-center justify-center shrink-0">
                                                {selectedObs.submitter_avatar ? (
                                                    /* eslint-disable-next-line @next/next/no-img-element */
                                                    <img src={selectedObs.submitter_avatar} alt="Submitter Avatar" className="h-full w-full object-cover" />
                                                ) : (
                                                    <span className="material-symbols-outlined text-primary-custom text-sm">person</span>
                                                )}
                                            </div>
                                            <div className="flex flex-col justify-center">
                                                <span className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-tight">
                                                    {selectedObs.submitter_name || selectedObs.submitter_email?.split('@')[0] || 'Unknown Submitter'}
                                                </span>
                                                <span className="text-xs text-slate-500 dark:text-slate-400 leading-tight flex items-center gap-1.5">
                                                    <span className="material-symbols-outlined text-[12px]">email</span>
                                                    {selectedObs.submitter_email || 'No email attached'}
                                                    <span className="px-1 opacity-50">•</span>
                                                    {new Date(selectedObs.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Main Modal Body */}
                                <div className="p-4 sm:p-6 pb-24 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 bg-white dark:bg-background-dark">

                                    {/* Left Column: Core Data Presentation */}
                                    <div className="lg:col-span-2 space-y-6">

                                        {/* Digital Representation */}
                                        {selectedObs.submission_type !== 'photo' && selectedObs.structured_data && (
                                            <div className="bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-5 rounded-2xl">
                                                <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-4 text-lg flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-primary-custom">fact_check</span>
                                                    Digital Header
                                                </h3>

                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                                                    <div><span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider mb-1">Facility</span><span className="font-semibold text-slate-900 dark:text-slate-200">{selectedObs.structured_data.header?.facility || '-'}</span></div>
                                                    <div><span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider mb-1">Ward</span><span className="font-semibold text-slate-900 dark:text-slate-200">{selectedObs.structured_data.header?.ward || '-'}</span></div>
                                                    <div><span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider mb-1">Observer</span><span className="font-semibold text-slate-900 dark:text-slate-200">{selectedObs.structured_data.header?.observer || '-'}</span></div>
                                                    <div><span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider mb-1">Duration</span><span className="font-semibold text-slate-900 dark:text-slate-200">{selectedObs.structured_data.header?.durationMin} min</span></div>
                                                </div>

                                                {(() => {
                                                    const isWhoGrid = Array.isArray(selectedObs.structured_data.columns);
                                                    const totalOpps = isWhoGrid
                                                        ? selectedObs.structured_data.columns.reduce((acc: number, col: any) => acc + (col.opps?.length || 0), 0)
                                                        : (selectedObs.structured_data.opportunities?.length || 0);

                                                    return (
                                                        <>
                                                            <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center justify-between">
                                                                Observations Logged
                                                                <Badge variant="secondary" className="bg-primary-custom/10 text-primary-custom">{totalOpps} Total</Badge>
                                                            </h4>

                                                            {isWhoGrid ? (
                                                                <div className="space-y-6">
                                                                    {selectedObs.structured_data.columns.map((col: any, colIdx: number) => {
                                                                        if (!col.opps || col.opps.length === 0) return null;
                                                                        return (
                                                                            <div key={colIdx} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
                                                                                <div className="bg-slate-100 dark:bg-slate-800/80 px-4 py-2 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300 text-sm flex items-center gap-2">
                                                                                    <span className="material-symbols-outlined text-[18px] text-slate-400">group</span>
                                                                                    {col.profCat || 'Unknown Category'}
                                                                                    <Badge variant="outline" className="ml-auto text-xs font-normal">{col.opps.length} Opps</Badge>
                                                                                </div>
                                                                                <div className="p-3 space-y-3 bg-white dark:bg-slate-900">
                                                                                    {col.opps.map((opp: any, idx: number) => (
                                                                                        <div key={opp.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-sm flex flex-col md:flex-row gap-3 items-start md:items-center bg-slate-50/50 dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                                                                            <div className="flex items-center gap-3 min-w-[40px]">
                                                                                                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-200 dark:bg-slate-700 text-xs font-extrabold text-slate-600 dark:text-slate-400">
                                                                                                    {idx + 1}
                                                                                                </div>
                                                                                            </div>

                                                                                            <div className="flex-1 flex flex-wrap gap-1.5 text-xs w-full md:w-auto">
                                                                                                {opp.indications?.bef_pat && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Bef. Pat.</Badge>}
                                                                                                {opp.indications?.bef_asept && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Bef. Asept.</Badge>}
                                                                                                {opp.indications?.aft_bf && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. B.F.</Badge>}
                                                                                                {opp.indications?.aft_pat && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. Pat.</Badge>}
                                                                                                {opp.indications?.aft_surr && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. Surr.</Badge>}
                                                                                            </div>

                                                                                            <div className="flex gap-2 min-w-[120px] justify-between md:justify-end font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-md w-full md:w-auto shadow-sm">
                                                                                                <span className="text-xs text-slate-500 uppercase md:hidden flex items-center">Action</span>
                                                                                                {(opp.actions?.hr || opp.actions?.hw) ? (
                                                                                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-xs">
                                                                                                        <span className="material-symbols-outlined text-[16px]">water_drop</span>
                                                                                                        {opp.actions?.hr ? 'HR' : 'HW'}
                                                                                                    </span>
                                                                                                ) : opp.actions?.missed ? (
                                                                                                    <span className="text-red-600 flex items-center gap-1 text-xs">
                                                                                                        <span className="material-symbols-outlined text-[16px]">cancel</span>
                                                                                                        Missed
                                                                                                    </span>
                                                                                                ) : (
                                                                                                    <span className="text-slate-400">-</span>
                                                                                                )}
                                                                                                {opp.gloves && <Badge variant="outline" className="text-[10px] ml-1 h-5 uppercase tracking-wider bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600">Gloves</Badge>}
                                                                                            </div>
                                                                                        </div>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <div className="space-y-3">
                                                                    {/* Legacy Fallback for flat 'opportunities' arrays */}
                                                                    {selectedObs.structured_data.opportunities?.map((opp: any, idx: number) => (
                                                                        <div key={idx} className="border border-slate-200 dark:border-slate-700 rounded-xl p-3 sm:p-4 text-sm flex flex-col md:flex-row gap-3 sm:gap-4 items-start md:items-center bg-white dark:bg-slate-800 shadow-sm transition-all hover:shadow-md hover:border-primary-custom/30 group">
                                                                            <div className="flex items-center gap-3 w-full md:w-auto md:min-w-[140px]">
                                                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400 group-hover:bg-primary-custom/10 group-hover:text-primary-custom transition-colors">
                                                                                    #{idx + 1}
                                                                                </div>
                                                                                <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{opp.category}</div>
                                                                            </div>

                                                                            <div className="flex-1 flex flex-wrap gap-1.5 text-xs w-full md:w-auto">
                                                                                {opp.indications?.bef_pat && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Bef. Pat.</Badge>}
                                                                                {opp.indications?.bef_asept && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Bef. Asept.</Badge>}
                                                                                {opp.indications?.aft_bf && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. B.F.</Badge>}
                                                                                {opp.indications?.aft_pat && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. Pat.</Badge>}
                                                                                {opp.indications?.aft_surr && <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 py-0.5">Aft. Surr.</Badge>}
                                                                            </div>

                                                                            <div className="flex gap-2 min-w-[100px] justify-between md:justify-end font-semibold bg-slate-50 dark:bg-slate-900/50 px-3 py-2 rounded-lg w-full md:w-auto">
                                                                                <span className="text-xs text-slate-500 uppercase md:hidden flex items-center">Action</span>
                                                                                {(opp.actions?.hr || opp.actions?.hw) ? (
                                                                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                                                                        <span className="material-symbols-outlined text-[16px]">water_drop</span>
                                                                                        {opp.actions?.hr ? 'Handrub' : 'Handwash'}
                                                                                    </span>
                                                                                ) : opp.actions?.missed ? (
                                                                                    <span className="text-red-500 flex items-center gap-1">
                                                                                        <span className="material-symbols-outlined text-[16px]">cancel</span>
                                                                                        Missed
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="text-slate-400">-</span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        )}

                                        {/* Photo Evidence */}
                                        {selectedObs.submission_type !== 'digital' && selectedObs.image_path && (
                                            <div className="bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-4 rounded-xl">
                                                <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-3 text-lg border-b border-slate-100 dark:border-slate-700 pb-2">Photo Evidence</h3>
                                                <div className="rounded-lg overflow-hidden bg-black/5 dark:bg-black/20 mx-auto flex justify-center">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={getImageUrl(selectedObs.image_path) || ''}
                                                        alt="Hand Hygiene form"
                                                        className="w-full h-auto object-contain max-h-[600px] rounded-lg"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Right Column: Meta & Actions */}
                                    <div className="space-y-6">

                                        <div className="bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-4 sm:p-5 rounded-2xl">
                                            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-3 text-lg flex items-center gap-2">
                                                <span className="material-symbols-outlined text-amber-500">my_location</span>
                                                Location Data
                                            </h3>
                                            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-inner">
                                                <Map lat={selectedObs.lat} lng={selectedObs.lng} />
                                            </div>
                                            <div className="mt-4 space-y-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
                                                <p className="flex justify-between items-start gap-4">
                                                    <strong className="text-slate-900 dark:text-slate-100 shrink-0">Detected</strong>
                                                    <span className="text-right text-xs font-medium">{selectedObs.location_display}</span>
                                                </p>
                                                <div className="h-px bg-slate-200 dark:bg-slate-800 w-full"></div>
                                                <p className="flex justify-between items-center">
                                                    <strong className="text-slate-900 dark:text-slate-100 shrink-0">GPS</strong>
                                                    <code className="text-[10px] font-bold text-slate-600 bg-white dark:bg-slate-800 dark:text-slate-400 px-2 py-1 rounded shadow-sm border border-slate-200 dark:border-slate-700">{selectedObs.lat.toFixed(5)}, {selectedObs.lng.toFixed(5)}</code>
                                                </p>
                                                <p className="flex justify-between items-center">
                                                    <strong className="text-slate-900 dark:text-slate-100 shrink-0">Accuracy</strong>
                                                    <span className={`font-bold ${selectedObs.acc > 25 ? 'text-orange-500' : 'text-emerald-500'}`}>
                                                        ±{Math.round(selectedObs.acc)}m
                                                    </span>
                                                </p>
                                            </div>
                                        </div>

                                        {selectedObs.notes && (
                                            <div className="bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 p-4 sm:p-5 rounded-2xl relative overflow-hidden">
                                                <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-2 text-lg flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-indigo-500">notes</span>
                                                    Observer Notes
                                                </h3>
                                                <p className="text-sm p-4 text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 rounded-xl leading-relaxed italic border border-slate-100 dark:border-slate-800 relative z-10">
                                                    "{selectedObs.notes}"
                                                </p>
                                            </div>
                                        )}

                                        <div className="bg-primary-custom/5 dark:bg-primary-custom/10 p-5 rounded-2xl border border-primary-custom/20 shadow-sm flex flex-col gap-3 sticky top-[100px]">
                                            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-2 text-md flex items-center justify-center gap-2">
                                                <span className="material-symbols-outlined text-primary-custom">verified_user</span>
                                                Verification Decision
                                            </h3>
                                            <Button
                                                className="w-full h-12 text-md font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md dark:shadow-none"
                                                disabled={isUpdating || selectedObs.status === 'verified'}
                                                onClick={() => handleVerify(selectedObs.id, 'verified')}
                                            >
                                                {selectedObs.status === 'verified' ? '✓ Currently Approved' : 'Approve Submission'}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="w-full h-12 text-md font-bold bg-white border-amber-200 text-amber-600 hover:bg-amber-50 dark:bg-slate-800 dark:border-amber-900/50 dark:hover:bg-amber-900/20 transition-all shadow-sm"
                                                disabled={isUpdating || selectedObs.status === 'rejected'}
                                                onClick={() => handleVerify(selectedObs.id, 'rejected')}
                                            >
                                                {selectedObs.status === 'rejected' ? '✗ Currently Rejected' : 'Reject Submission'}
                                            </Button>

                                            <div className="border-t border-slate-200 dark:border-slate-700 pt-4 mt-2">
                                                <Button
                                                    variant="ghost"
                                                    className="w-full h-10 text-sm font-bold text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all"
                                                    disabled={isUpdating}
                                                    onClick={() => handleDeleteSubmission(selectedObs.id)}
                                                >
                                                    <Trash2 className="w-4 h-4 mr-2" />
                                                    Permanently Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </ScrollArea>
                </DialogContent>
            </Dialog>

            {/* Admin Management Modal */}
            <Dialog open={showAdminModal} onOpenChange={setShowAdminModal}>
                <DialogContent className="max-w-md w-[95vw] bg-white dark:bg-slate-900 font-display rounded-2xl border border-primary-custom/10">
                    <DialogHeader>
                        <DialogTitle className="text-xl flex items-center gap-2 text-slate-900 dark:text-slate-100">
                            <span className="material-symbols-outlined text-primary-custom">manage_accounts</span>
                            Manage Administrators
                        </DialogTitle>
                        <DialogDescription className="text-sm dark:text-slate-400">
                            Grant or revoke access to the Admin Dashboard.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="mt-4 space-y-6">
                        {/* Invite Form */}
                        <form onSubmit={handleAddAdmin} className="flex gap-2">
                            <Input
                                type="email"
                                placeholder="clinician@example.com"
                                value={newAdminEmail}
                                onChange={(e) => setNewAdminEmail(e.target.value)}
                                className="flex-1 bg-slate-50 dark:bg-slate-800"
                                required
                            />
                            <Button type="submit" disabled={isUpdating || !newAdminEmail} className="bg-primary-custom hover:bg-primary-custom/90 text-white">
                                <UserPlus className="w-4 h-4 mr-2" /> Invite
                            </Button>
                        </form>

                        {/* List of Admins */}
                        <div className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden">
                            <div className="bg-slate-50 dark:bg-slate-800/50 px-4 py-2 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase">
                                Authorized Emails
                            </div>
                            <ScrollArea className="h-[250px]">
                                {isLoadingAdmins ? (
                                    <div className="p-8 text-center text-sm text-slate-500">Loading administrators...</div>
                                ) : adminEmails.length === 0 ? (
                                    <div className="p-8 text-center text-sm text-slate-500">No administrators found.</div>
                                ) : (
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {adminEmails.map((admin) => (
                                            <div key={admin.email} className="flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-8 w-8 rounded-full bg-primary-custom/10 text-primary-custom flex items-center justify-center font-bold text-xs uppercase">
                                                        {admin.email.substring(0, 2)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{admin.email}</p>
                                                        <p className="text-[10px] text-slate-400">Added {new Date(admin.created_at).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                                {admin.email !== user?.email && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleRemoveAdmin(admin.email)}
                                                        disabled={isUpdating}
                                                        className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 h-8 w-8 p-0 shrink-0"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                )}
                                                {admin.email === user?.email && (
                                                    <Badge variant="outline" className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500">You</Badge>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </ScrollArea>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
