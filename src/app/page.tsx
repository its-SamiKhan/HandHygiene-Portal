'use client'

import { useState, useEffect } from 'react'
import PhotoForm from '@/components/PhotoForm'
import DigitalForm from '@/components/DigitalForm'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'

export default function Home() {
  const [activeView, setActiveView] = useState<'dashboard' | 'history' | 'profile' | 'digital' | 'photo'>('dashboard')
  const [user, setUser] = useState<User | null>(null)
  const [history, setHistory] = useState<any[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    // Check for authorization errors from middleware
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search)
      if (urlParams.get('error') === 'unauthorized_admin') {
        // Force log out because they attempted to login as an admin but aren't one
        supabase.auth.signOut().then(() => {
          router.replace('/login?message=Access Denied: You must be an administrator to access the Admin Portal.')
        })
        return // Stop the effect here and wait for redirect
      }
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user)
      if (user) {
        fetchHistory(user.id)
      }
    })
  }, [supabase.auth, router])

  const fetchHistory = async (userId: string) => {
    setIsLoadingHistory(true)
    try {
      const { data } = await supabase
        .from('observations')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20)

      if (data) {
        setHistory(data)
      }
    } catch (error) {
      console.error('Error fetching history:', error)
    } finally {
      setIsLoadingHistory(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (['dashboard', 'history', 'profile'].includes(activeView)) {
    return (
      <div className="relative flex min-h-screen w-full flex-col max-w-md mx-auto shadow-2xl bg-background-light dark:bg-background-dark overflow-x-hidden pb-24">
        {/* Header - Only on Dashboard */}
        {activeView === 'dashboard' && (
          <header className="flex items-center justify-between p-6 pt-8">
            <div className="flex items-center gap-4">
              <div className="size-12 overflow-hidden rounded-full border-2 border-primary-custom/20 bg-primary-custom/10 flex items-center justify-center">
                {user?.user_metadata?.avatar_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img className="size-full object-cover" alt="User profile avatar" src={user.user_metadata.avatar_url} />
                ) : (
                  <span className="material-symbols-outlined text-primary-custom">person</span>
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Welcome,</p>
                <h2 className="text-xl font-bold leading-tight tracking-tight">
                  {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Observer'}
                </h2>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors"
              title="Log out"
            >
              <span className="material-symbols-outlined">logout</span>
            </button>
          </header>
        )}

        {/* Main Content */}
        <main className="flex-1 px-6 pt-6">
          {activeView === 'dashboard' && (
            <>
              <div className="mb-8 mt-2">
                <h1 className="text-2xl font-extrabold tracking-tight mb-2">Hygiene Compliance</h1>
                <p className="text-slate-500 dark:text-slate-400">Choose a method to record your hygiene observation.</p>
              </div>

              <div className="space-y-6">
                {/* Digital Entry Card */}
                <div className="group relative overflow-hidden rounded-xl bg-white dark:bg-slate-800 p-1 shadow-sm border border-slate-100 dark:border-slate-700">
                  <div className="flex flex-col @container">
                    <div className="w-full bg-primary-custom/5 dark:bg-primary-custom/10 aspect-[16/9] rounded-lg flex items-center justify-center mb-1">
                      <span className="material-symbols-outlined text-6xl text-primary-custom opacity-80">edit_note</span>
                    </div>
                    <div className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold">Digital Entry</h3>
                        <span className="material-symbols-outlined text-primary-custom">arrow_forward</span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-2"><br /></p>
                      <button
                        onClick={() => setActiveView('digital')}
                        className="w-full bg-primary-custom hover:opacity-90 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 shadow-lg shadow-primary-custom/20 transition-all"
                      >
                        <span className="material-symbols-outlined text-xl">add_circle</span>
                        Start New Entry
                      </button>
                    </div>
                  </div>
                </div>

                {/* Scan & Save Card */}
                <div className="group relative overflow-hidden rounded-xl bg-white dark:bg-slate-800 p-1 shadow-sm border border-slate-100 dark:border-slate-700">
                  <div className="flex flex-col @container">
                    <div className="w-full bg-clinical-blue/5 dark:bg-clinical-blue/10 aspect-[16/9] rounded-lg flex items-center justify-center mb-1">
                      <span className="material-symbols-outlined text-6xl text-clinical-blue opacity-80">document_scanner</span>
                    </div>
                    <div className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold">Scan & Save</h3>
                        <span className="material-symbols-outlined text-clinical-blue">arrow_forward</span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-2"><br /></p>
                      <button
                        onClick={() => setActiveView('photo')}
                        className="w-full bg-clinical-blue hover:opacity-90 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 shadow-lg shadow-clinical-blue/20 transition-all"
                      >
                        <span className="material-symbols-outlined text-xl">photo_camera</span>
                        Open Scanner
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeView === 'history' && (
            <div className="mt-4">
              <h1 className="text-2xl font-extrabold tracking-tight mb-2">My History</h1>
              <p className="text-slate-500 dark:text-slate-400 mb-6">Your recent submissions will appear here.</p>

              {isLoadingHistory ? (
                <div className="flex justify-center py-10">
                  <span className="material-symbols-outlined animate-spin text-primary-custom text-3xl">refresh</span>
                </div>
              ) : history.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-400 bg-white/50 dark:bg-slate-800/50">
                  <span className="material-symbols-outlined text-4xl mb-2 opacity-50">history_toggle_off</span>
                  <p>No recent submissions found.</p>
                  <button
                    onClick={() => setActiveView('dashboard')}
                    className="mt-4 text-sm font-bold text-primary-custom hover:underline"
                  >
                    Start an observation
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {history.map((obs) => (
                    <div key={obs.id} className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`p-2 rounded-lg ${obs.submission_type === 'digital' ? 'bg-primary-custom/10 text-primary-custom' : 'bg-clinical-blue/10 text-clinical-blue'}`}>
                            <span className="material-symbols-outlined text-sm">
                              {obs.submission_type === 'digital' ? 'edit_note' : 'photo_camera'}
                            </span>
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              {obs.submission_type === 'digital' ? 'Digital Observation' : 'Paper Scan'}
                            </h3>
                            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                              {new Date(obs.created_at).toLocaleDateString()} at {new Date(obs.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant="secondary"
                          className={
                            obs.status === 'verified' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' :
                              obs.status === 'rejected' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' :
                                'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
                          }
                        >
                          {obs.status.charAt(0).toUpperCase() + obs.status.slice(1)}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg">
                        <span className="material-symbols-outlined text-[16px] text-slate-400 shrink-0">location_on</span>
                        <span className="truncate">{obs.facility || obs.location_display || 'Unknown Location'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeView === 'profile' && (
            <div className="flex flex-col items-center py-10 mt-4">
              <div className="size-28 overflow-hidden rounded-full border-4 border-primary-custom/20 bg-primary-custom/5 flex items-center justify-center mb-6 shadow-sm">
                {user?.user_metadata?.avatar_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img className="size-full object-cover" alt="User profile avatar" src={user.user_metadata.avatar_url} />
                ) : (
                  <span className="material-symbols-outlined text-5xl text-primary-custom">person</span>
                )}
              </div>
              <h2 className="text-2xl font-bold mb-1 text-slate-900 dark:text-white">
                {user?.user_metadata?.full_name || 'Observer'}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6 font-medium">{user?.email}</p>

              <div className="bg-primary-custom/10 text-primary-custom px-5 py-2 rounded-full font-bold text-sm mb-10 border border-primary-custom/20 uppercase tracking-wide">
                Logged in as User
              </div>

              <button
                onClick={handleLogout}
                className="w-full max-w-[200px] bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/30 dark:hover:bg-red-900/40 dark:text-red-400 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors border border-red-100 dark:border-red-900/30"
              >
                <span className="material-symbols-outlined">logout</span>
                Log Out
              </button>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 max-w-md mx-auto bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-6 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setActiveView('dashboard')}
              className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'dashboard' ? 'text-primary-custom' : 'text-slate-400 hover:text-primary-custom'}`}
            >
              <span className="material-symbols-outlined font-bold" style={{ fontVariationSettings: activeView === 'dashboard' ? "'FILL' 1" : "" }}>home</span>
              <span className="text-[10px] font-bold uppercase tracking-widest">Home</span>
            </button>
            <button
              onClick={() => setActiveView('history')}
              className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'history' ? 'text-primary-custom' : 'text-slate-400 hover:text-primary-custom'}`}
            >
              <span className="material-symbols-outlined font-bold" style={{ fontVariationSettings: activeView === 'history' ? "'FILL' 1" : "" }}>history</span>
              <span className="text-[10px] font-bold uppercase tracking-widest">History</span>
            </button>
            <button
              onClick={() => setActiveView('profile')}
              className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'profile' ? 'text-primary-custom' : 'text-slate-400 hover:text-primary-custom'}`}
            >
              <span className="material-symbols-outlined font-bold" style={{ fontVariationSettings: activeView === 'profile' ? "'FILL' 1" : "" }}>person</span>
              <span className="text-[10px] font-bold uppercase tracking-widest">Profile</span>
            </button>
          </div>
        </nav>
      </div>
    )
  }

  // Active Form Views (Digital or Photo)
  return (
    <div className="min-h-screen w-full flex-col max-w-md mx-auto shadow-2xl bg-background-light dark:bg-background-dark pb-24 font-sans relative overflow-x-hidden">
      <header className="p-6 pt-8 pb-4 flex items-center sticky top-0 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur z-40 border-b border-primary-custom/10">
        <button
          onClick={() => setActiveView('dashboard')}
          className="flex items-center text-slate-800 dark:text-slate-200 font-medium"
        >
          <span className="material-symbols-outlined mr-2">arrow_back</span>
          Back to Dashboard
        </button>
      </header>
      <main className="p-4">
        {activeView === 'photo' && <PhotoForm />}
        {activeView === 'digital' && <DigitalForm />}
      </main>
    </div>
  )
}
