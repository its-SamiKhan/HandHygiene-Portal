import { openDB, DBSchema, IDBPDatabase } from 'idb'

export interface PendingObservation {
    id?: number // Auto-incremented local ID
    user_id: string
    submission_type: 'photo' | 'digital' | 'both'
    created_at?: string // local timestamp
    lat: number
    lng: number
    acc: number
    location_display: string
    facility: string
    notes: string
    photoBlob?: Blob | null // Stored as Blob in IndexedDB
    structured_data?: any | null
}

interface PhotoLogDB extends DBSchema {
    observations: {
        key: number
        value: PendingObservation
    }
}

let dbPromise: Promise<IDBPDatabase<PhotoLogDB>> | null = null

if (typeof window !== 'undefined') {
    dbPromise = openDB<PhotoLogDB>('hand-hygiene-photolog', 1, {
        upgrade(db) {
            db.createObjectStore('observations', {
                keyPath: 'id',
                autoIncrement: true,
            })
        },
    })
}

export async function saveObservationOffline(data: PendingObservation) {
    if (!dbPromise) return
    const db = await dbPromise
    await db.add('observations', {
        ...data,
        created_at: new Date().toISOString(),
    })
}

export async function getPendingObservations(): Promise<PendingObservation[]> {
    if (!dbPromise) return []
    const db = await dbPromise
    return db.getAll('observations')
}

export async function deleteObservationLocally(id: number) {
    if (!dbPromise) return
    const db = await dbPromise
    await db.delete('observations', id)
}
