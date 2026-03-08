'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getPendingObservations, deleteObservationLocally } from '@/lib/offline-store'
import { toast } from 'sonner'

export function SyncProvider({ children }: { children: React.ReactNode }) {
    const [isSyncing, setIsSyncing] = useState(false)
    const supabase = createClient()

    useEffect(() => {
        const handleOnline = async () => {
            // Small delay to ensure true connectivity
            setTimeout(() => {
                syncData()
            }, 1000)
        }

        window.addEventListener('online', handleOnline)

        // Attempt sync on initial load if online
        if (typeof window !== 'undefined' && navigator.onLine) {
            handleOnline()
        }

        return () => {
            window.removeEventListener('online', handleOnline)
        }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    const syncData = async () => {
        if (isSyncing) return
        setIsSyncing(true)

        try {
            const pending = await getPendingObservations()
            if (pending.length === 0) {
                setIsSyncing(false)
                return
            }

            toast.info(`Syncing ${pending.length} offline observation(s)...`)
            let successCount = 0

            for (const item of pending) {
                if (!item.id) continue

                let imagePath = null
                if (item.photoBlob) {
                    const fileExt = item.photoBlob.type.split('/')[1] || 'jpeg'
                    const fileName = `${Date.now()}-${Math.random()}.${fileExt}`
                    const datePath = new Date().toISOString().slice(0, 7).replace('-', '/') // YYYY/MM
                    imagePath = `${item.user_id}/${datePath}/${fileName}`

                    const { error: uploadError } = await supabase.storage
                        .from('observations')
                        .upload(imagePath, item.photoBlob)

                    if (uploadError) {
                        console.error('Failed to upload photo for cached observation:', uploadError)
                        continue // Skip to next item, do not delete from idb
                    }
                }

                const { error: dbError } = await supabase
                    .from('observations')
                    .insert({
                        user_id: item.user_id,
                        submission_type: item.submission_type,
                        image_path: imagePath,
                        lat: item.lat,
                        lng: item.lng,
                        acc: item.acc,
                        location_display: item.location_display,
                        facility: item.facility,
                        notes: item.notes,
                        structured_data: item.structured_data,
                        status: 'pending',
                        created_at: item.created_at // Preserve original offline capture time!
                    })

                if (!dbError) {
                    await deleteObservationLocally(item.id)
                    successCount++
                } else {
                    console.error('Failed to insert cached observation:', dbError)
                }
            }

            if (successCount > 0) {
                toast.success(`Successfully synced ${successCount} observation(s) to server.`)
            }

        } catch (error) {
            console.error('Sync process failed:', error)
        } finally {
            setIsSyncing(false)
        }
    }

    return (
        <>
            {children}
            {isSyncing && (
                <div className="fixed bottom-4 left-4 right-4 md:left-auto md:w-80 bg-blue-600 text-white p-3 rounded-lg shadow-lg z-50 flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">Syncing offline data...</span>
                </div>
            )}
        </>
    )
}
