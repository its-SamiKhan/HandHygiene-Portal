'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { saveObservationOffline } from '@/lib/offline-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { MapPin, PlusCircle, Trash2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

type Opportunity = {
    id: number
    category: string
    indications: {
        bef_pat: boolean
        bef_asept: boolean
        aft_bf: boolean
        aft_pat: boolean
        aft_surr: boolean
    }
    actions: {
        hr: boolean
        hw: boolean
        missed: boolean
    }
    gloves: boolean
}

type ColumnData = {
    id: number
    profCat: string
    opps: Opportunity[]
}

const CATEGORIES = ['Nurse / Midwife', 'Auxiliary', 'Medical Doctor', 'Other Healthcare Worker']

export default function DigitalForm() {
    // Header
    const [facilityOverride, setFacilityOverride] = useState('')
    const [ward, setWard] = useState('')
    const [department, setDepartment] = useState('')
    const [observer, setObserver] = useState('')
    const [startTime, setStartTime] = useState(new Date().toTimeString().slice(0, 5))
    const [endTime, setEndTime] = useState(new Date().toTimeString().slice(0, 5))

    // 4-Column WHO Layout State
    const [columns, setColumns] = useState<ColumnData[]>([
        { id: 0, profCat: '', opps: [] },
        { id: 1, profCat: '', opps: [] },
        { id: 2, profCat: '', opps: [] },
        { id: 3, profCat: '', opps: [] }
    ])

    // Location / Submission state
    const [location, setLocation] = useState<{ lat: number; lng: number; acc: number } | null>(null)
    const [address, setAddress] = useState<string>('')
    const [autoFacility, setAutoFacility] = useState<string>('')
    const [isLocating, setIsLocating] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        getLocation()
    }, [])

    const getLocation = () => {
        setIsLocating(true)
        if ('geolocation' in navigator) {
            let bestLocation: GeolocationPosition | null = null;
            let watchId: number;
            let timeoutId: NodeJS.Timeout;

            const finalizeLocation = async (position: GeolocationPosition) => {
                navigator.geolocation.clearWatch(watchId);
                clearTimeout(timeoutId);

                const { latitude, longitude, accuracy } = position.coords;
                setLocation({ lat: latitude, lng: longitude, acc: accuracy });

                if (accuracy > 25) {
                    toast.warning(`Settled GPS accuracy (${Math.round(accuracy)}m). Consider stepping closer to a window.`);
                }

                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
                    const data = await res.json();
                    if (data.display_name) setAddress(data.display_name);
                    if (data.address && (data.address.hospital || data.address.clinic)) {
                        setAutoFacility(data.address.hospital || data.address.clinic);
                    }
                } catch (e) { } // Offline safe
                setIsLocating(false);
            };

            watchId = navigator.geolocation.watchPosition(
                (position) => {
                    const acc = position.coords.accuracy;
                    if (!bestLocation || acc < bestLocation.coords.accuracy) {
                        bestLocation = position;
                    }
                    if (acc <= 15) {
                        finalizeLocation(position);
                    }
                },
                (error) => {
                    if (!bestLocation) {
                        setIsLocating(false);
                        clearTimeout(timeoutId);
                        navigator.geolocation.clearWatch(watchId);
                    }
                },
                { enableHighAccuracy: true, maximumAge: 0 }
            );

            timeoutId = setTimeout(() => {
                if (bestLocation) {
                    finalizeLocation(bestLocation);
                } else {
                    navigator.geolocation.clearWatch(watchId);
                    setIsLocating(false);
                }
            }, 10000);

        } else setIsLocating(false)
    }

    // --- Column-based Helpers ---

    const updateProfCat = (colIndex: number, val: string) => {
        setColumns(prev => {
            const next = [...prev]
            next[colIndex].profCat = val
            // Update all child opps to inherit new category
            next[colIndex].opps = next[colIndex].opps.map(o => ({ ...o, category: val }))
            return next
        })
    }

    const addOpportunityToCol = (colIndex: number) => {
        setColumns(prev => {
            const next = [...prev]
            const id = Date.now() + Math.random() // Unique ID
            next[colIndex].opps = [...next[colIndex].opps, {
                id,
                category: next[colIndex].profCat, // Link to column header
                indications: { bef_pat: false, bef_asept: false, aft_bf: false, aft_pat: false, aft_surr: false },
                actions: { hr: false, hw: false, missed: false },
                gloves: false
            }]
            return next
        })
    }

    const updateOppInCol = (colIndex: number, oppId: number, key: keyof Opportunity, val: any) => {
        setColumns(prev => {
            const next = [...prev]
            next[colIndex].opps = next[colIndex].opps.map(o => o.id === oppId ? { ...o, [key]: val } : o)
            return next
        })
    }

    const updateIndicationInCol = (colIndex: number, oppId: number, key: keyof Opportunity['indications'], val: boolean) => {
        setColumns(prev => {
            const next = [...prev]
            next[colIndex].opps = next[colIndex].opps.map(o => {
                if (o.id !== oppId) return o
                return { ...o, indications: { ...o.indications, [key]: val } }
            })
            return next
        })
    }

    const updateActionInCol = (colIndex: number, oppId: number, key: keyof Opportunity['actions'], val: boolean) => {
        setColumns(prev => {
            const next = [...prev]
            next[colIndex].opps = next[colIndex].opps.map(o => {
                if (o.id !== oppId) return o
                const newActions = { ...o.actions, [key]: val }
                if (key === 'missed' && val) { newActions.hr = false; newActions.hw = false }
                if ((key === 'hr' || key === 'hw') && val) { newActions.missed = false }
                return { ...o, actions: newActions }
            })
            return next
        })
    }

    const removeOpportunityFromCol = (colIndex: number, oppId: number) => {
        setColumns(prev => {
            const next = [...prev]
            next[colIndex].opps = next[colIndex].opps.filter(o => o.id !== oppId)
            return next
        })
    }

    // --- Calculation Helpers ---

    const getAllOpps = (): Opportunity[] => {
        return columns.reduce((acc, col) => [...acc, ...col.opps], [] as Opportunity[])
    }

    const submitForm = async () => {
        const allOpps = getAllOpps()

        if (!location) {
            toast.error('Location is required to submit.')
            return
        }
        if (allOpps.length === 0) {
            toast.error('Add at least one opportunity.')
            return
        }

        setIsSubmitting(true)

        // Calculate duration
        let durationMin = 0
        try {
            const start = new Date(`1970/01/01 ${startTime}`)
            const end = new Date(`1970/01/01 ${endTime}`)
            durationMin = Math.round(((end.getTime() - start.getTime()) / 60000))
        } catch (e) { }

        const structuredData = {
            header: {
                facility: facilityOverride || autoFacility,
                ward,
                department,
                observer,
                startTime,
                endTime,
                durationMin,
                date: new Date().toISOString().slice(0, 10)
            },
            columns // Nested structure matching WHO columns
        }

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')

            const compliantCount = allOpps.filter(o => o.actions.hr || o.actions.hw).length;
            const computedCompliance = allOpps.length > 0 ? Math.round((compliantCount / allOpps.length) * 100) : 0;

            const submissionData = {
                user_id: user.id,
                submission_type: 'digital' as const,
                lat: location.lat,
                lng: location.lng,
                acc: location.acc,
                location_display: address,
                facility: facilityOverride || autoFacility,
                notes: `Digital Form: ${allOpps.length} WHO opportunities recorded`,
                structured_data: structuredData,
                compliance_percent: computedCompliance,
                image_path: 'digital_submission' // Bypass DB not-null constraint for legacy schema
            }

            if (!navigator.onLine) {
                await saveObservationOffline(submissionData)
                toast.info('Saved offline. Will sync when reconnected.')
                router.refresh()
                return
            }

            // Online
            const { error: dbError } = await supabase
                .from('observations')
                .insert({
                    ...submissionData,
                    status: 'pending'
                })

            if (dbError) throw dbError

            toast.success('Digital form submitted successfully!')
            setColumns([
                { id: 0, profCat: '', opps: [] },
                { id: 1, profCat: '', opps: [] },
                { id: 2, profCat: '', opps: [] },
                { id: 3, profCat: '', opps: [] }
            ]) // reset
        } catch (error: any) {
            toast.error(error.message || 'Failed to submit digital form.')
        } finally {
            setIsSubmitting(false)
        }
    }

    // Precalc compliance for display
    const flatOpps = getAllOpps()
    const compliantActions = flatOpps.filter(o => o.actions.hr || o.actions.hw).length
    const totalOpps = flatOpps.length
    const pcn = totalOpps > 0 ? Math.round((compliantActions / totalOpps) * 100) : 0

    return (
        <Card className="shadow-lg border-2 border-emerald-100 mb-8 w-full xl:max-w-[1240px] max-w-7xl mx-auto dark:bg-slate-900 border-none">
            <div className="bg-emerald-50 text-emerald-900 px-4 py-3 rounded-t-xl border-b border-emerald-100 font-medium flex justify-between items-center shadow-inner">
                <span className="font-bold flex items-center gap-2"><span className="material-symbols-outlined pb-0.5 text-emerald-600">assignment</span> WHO Official Observation Form</span>
                {totalOpps > 0 && <span className="text-xs bg-emerald-200 border border-emerald-300 text-emerald-900 px-2.5 py-1 rounded-full font-bold shadow-sm">{pcn}% Session Compliance</span>}
            </div>
            <CardContent className="pt-4 p-2 md:p-6 text-sm">
                <ScrollArea className="h-[75vh] pr-4">

                    {/* Header Data (Mimicking WHO PDF top section) */}
                    <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 mb-6 relative overflow-hidden shadow-sm">
                        <div className="absolute top-0 right-0 p-4 opacity-[0.03] dark:opacity-5 pointer-events-none hidden md:block">
                            <span className="material-symbols-outlined text-9xl">health_and_safety</span>
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-2 mb-4 uppercase tracking-wider text-xs flex items-center gap-2">
                            <span className="material-symbols-outlined text-[16px]">feed</span> Session Metadata
                        </h3>
                        <div className="grid grid-cols-1 gap-6 relative z-10 w-full xl:w-10/12">
                            <div className="space-y-4">
                                <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Facility*</Label><Input className="bg-white dark:bg-slate-900 h-9" value={facilityOverride} onChange={e => setFacilityOverride(e.target.value)} placeholder={autoFacility || "Hospital Name"} /></div>
                                <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Service</Label><Input className="bg-white dark:bg-slate-900 h-9" placeholder="e.g. Internal Medicine" /></div>
                            </div>
                            <div className="space-y-4">
                                <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Ward</Label><Input className="bg-white dark:bg-slate-900 h-9" value={ward} onChange={e => setWard(e.target.value)} /></div>
                                <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Department</Label><Input className="bg-white dark:bg-slate-900 h-9" value={department} onChange={e => setDepartment(e.target.value)} /></div>
                            </div>
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Start Time*</Label><Input className="bg-white dark:bg-slate-900 h-9" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
                                    <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">End Time*</Label><Input className="bg-white dark:bg-slate-900 h-9" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
                                </div>
                                <div className="space-y-1.5"><Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Observer (Initials)*</Label><Input className="bg-white dark:bg-slate-900 h-9" value={observer} onChange={e => setObserver(e.target.value)} placeholder="e.g. JD" /></div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-4 mt-4 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                            <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
                            {isLocating ? <span className="font-medium animate-pulse">Acquiring GPS Lock...</span> : location ?
                                <span className={`font-medium ${location.acc > 25 ? 'text-orange-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                    GPS Locked (±{Math.round(location.acc)}m): {address}
                                </span> :
                                <span className="text-red-500 font-medium">No GPS Access</span>
                            }
                        </div>
                    </div>

                    {/* 4-Column WHO Grid Layout (Rendered vertically to match mobile view) */}
                    <div className="grid grid-cols-1 gap-4 mb-6 relative">
                        {columns.map((col, colIndex) => (
                            <div key={col.id} className="flex flex-col bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm relative">

                                {/* Column Header (Prof.cat Code) */}
                                <div className="bg-slate-200 dark:bg-slate-700/80 p-3 pt-3.5 border-b border-slate-300 dark:border-slate-700 rounded-t-xl text-center shadow-inner">
                                    <Label className="text-[10px] uppercase font-extrabold text-slate-600 dark:text-slate-300 tracking-[0.15em] mb-2 block">Prof.cat Code</Label>
                                    <Select value={col.profCat} onValueChange={(val) => updateProfCat(colIndex, val)}>
                                        <SelectTrigger className="h-9 bg-white dark:bg-slate-900 text-xs font-bold border-slate-300 dark:border-slate-600 shadow-sm mx-auto">
                                            <SelectValue placeholder="Select Profession..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {CATEGORIES.map(c => <SelectItem key={c} value={c} className="text-xs font-medium">{c}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Opportunities List for this Column */}
                                <div className="p-3 space-y-4 relative flex-1 min-h-[140px]">
                                    {col.opps.length === 0 && (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center opacity-40 select-none">
                                            <span className="material-symbols-outlined text-4xl mb-2 text-slate-400">group_add</span>
                                            <span className="text-slate-400 text-xs font-medium text-center px-4 max-w-[180px]">Add an opportunity to monitor this profession.</span>
                                        </div>
                                    )}

                                    {col.opps.map((opp, oppIndex) => (
                                        <div key={opp.id} className="bg-white dark:bg-slate-900 border-[1.5px] border-slate-200 dark:border-slate-700 rounded-lg shadow-sm hover:border-slate-300 transition-colors relative group/box">

                                            {/* WHO Style Opp Number Badge */}
                                            <div className="absolute -left-2.5 -top-2.5 bg-slate-700 dark:bg-slate-600 text-white w-6 h-6 rounded shadow-md flex items-center justify-center font-extrabold text-[12px] z-10 border border-slate-800">
                                                {oppIndex + 1}
                                            </div>

                                            {/* Delete Button */}
                                            <button
                                                onClick={() => removeOpportunityFromCol(colIndex, opp.id)}
                                                className="absolute -right-2 -top-2 w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 hover:border-red-300 text-slate-400 hover:text-red-500 flex items-center justify-center shadow-sm hover:bg-red-50 z-10 opacity-0 group-hover/box:opacity-100 transition-all scale-95 group-hover/box:scale-100"
                                                title="Remove"
                                            >
                                                <span className="material-symbols-outlined text-[14px]">close</span>
                                            </button>

                                            <div className="flex flex-col text-[11.5px] pt-1">
                                                {/* Indications Box */}
                                                <div className="p-3 pb-3">
                                                    <div className="font-extrabold text-[10px] uppercase tracking-wider text-slate-400 mb-2.5 border-b border-slate-100 pb-1">Indication</div>
                                                    <div className="flex flex-col gap-2">
                                                        <label className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 -m-1 rounded transition-colors group">
                                                            <Checkbox checked={opp.indications.bef_pat} onCheckedChange={(v) => updateIndicationInCol(colIndex, opp.id, 'bef_pat', !!v)} className="w-[18px] h-[18px] border-slate-300 rounded-[4px] data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 shadow-inner" />
                                                            <span className="group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:font-semibold text-slate-700 dark:text-slate-300 font-medium tracking-tight">bef-pat.</span>
                                                        </label>
                                                        <label className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 -m-1 rounded transition-colors group">
                                                            <Checkbox checked={opp.indications.bef_asept} onCheckedChange={(v) => updateIndicationInCol(colIndex, opp.id, 'bef_asept', !!v)} className="w-[18px] h-[18px] border-slate-300 rounded-[4px] data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 shadow-inner" />
                                                            <span className="group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:font-semibold text-slate-700 dark:text-slate-300 font-medium tracking-tight">bef-asept.</span>
                                                        </label>
                                                        <label className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 -m-1 rounded transition-colors group">
                                                            <Checkbox checked={opp.indications.aft_bf} onCheckedChange={(v) => updateIndicationInCol(colIndex, opp.id, 'aft_bf', !!v)} className="w-[18px] h-[18px] border-slate-300 rounded-[4px] data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 shadow-inner" />
                                                            <span className="group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:font-semibold text-slate-700 dark:text-slate-300 font-medium tracking-tight">aft-b.f.</span>
                                                        </label>
                                                        <label className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 -m-1 rounded transition-colors group">
                                                            <Checkbox checked={opp.indications.aft_pat} onCheckedChange={(v) => updateIndicationInCol(colIndex, opp.id, 'aft_pat', !!v)} className="w-[18px] h-[18px] border-slate-300 rounded-[4px] data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 shadow-inner" />
                                                            <span className="group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:font-semibold text-slate-700 dark:text-slate-300 font-medium tracking-tight">aft-pat.</span>
                                                        </label>
                                                        <label className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1 -m-1 rounded transition-colors group">
                                                            <Checkbox checked={opp.indications.aft_surr} onCheckedChange={(v) => updateIndicationInCol(colIndex, opp.id, 'aft_surr', !!v)} className="w-[18px] h-[18px] border-slate-300 rounded-[4px] data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 shadow-inner" />
                                                            <span className="group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:font-semibold text-slate-700 dark:text-slate-300 font-medium tracking-tight">aft.p.surr.</span>
                                                        </label>
                                                    </div>
                                                </div>

                                                {/* Actions Box */}
                                                <div className="p-3 pt-3 border-t-[1.5px] border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 rounded-b-lg">
                                                    <div className="font-extrabold text-[10px] uppercase tracking-wider text-slate-400 mb-2.5 pb-1">HH Action</div>
                                                    <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                                                        {/* Radio-style Checkboxes for HR/HW */}
                                                        <label className="flex items-center gap-2 cursor-pointer group">
                                                            <div className={`w-[18px] h-[18px] shadow-inner rounded-[4px] border border-slate-300 flex items-center justify-center transition-colors ${opp.actions.hr ? 'bg-emerald-600 border-emerald-600' : 'bg-white dark:bg-slate-900 group-hover:border-emerald-400'}`} onClick={() => updateActionInCol(colIndex, opp.id, 'hr', !opp.actions.hr)}>
                                                                {opp.actions.hr && <span className="material-symbols-outlined text-[14px] text-white font-bold opacity-100" style={{ fontVariationSettings: "'wght' 700" }}>check</span>}
                                                            </div>
                                                            <span className={`font-bold tracking-tight ${opp.actions.hr ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`}>HR</span>
                                                        </label>
                                                        <label className="flex items-center gap-2 cursor-pointer group">
                                                            <div className={`w-[18px] h-[18px] shadow-inner rounded-[4px] border border-slate-300 flex items-center justify-center transition-colors ${opp.actions.hw ? 'bg-emerald-600 border-emerald-600' : 'bg-white dark:bg-slate-900 group-hover:border-emerald-400'}`} onClick={() => updateActionInCol(colIndex, opp.id, 'hw', !opp.actions.hw)}>
                                                                {opp.actions.hw && <span className="material-symbols-outlined text-[14px] text-white font-bold" style={{ fontVariationSettings: "'wght' 700" }}>check</span>}
                                                            </div>
                                                            <span className={`font-bold tracking-tight ${opp.actions.hw ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`}>HW</span>
                                                        </label>

                                                        {/* Missed / Gloves */}
                                                        <div className="col-span-2 flex justify-between items-center mt-1 pt-2.5 border-t border-slate-200 dark:border-slate-700 border-dashed">
                                                            <label className="flex items-center gap-2 cursor-pointer group">
                                                                <div className={`w-[16px] h-[16px] rounded-full border border-slate-300 shadow-inner flex items-center justify-center transition-colors ${opp.actions.missed ? 'bg-red-500 border-red-600' : 'bg-white dark:bg-slate-900 group-hover:border-red-400'}`} onClick={() => updateActionInCol(colIndex, opp.id, 'missed', !opp.actions.missed)}>
                                                                    {opp.actions.missed && <div className="w-1.5 h-1.5 bg-white rounded-full"></div>}
                                                                </div>
                                                                <span className={`font-bold tracking-tight ${opp.actions.missed ? 'text-red-700' : 'text-slate-600'}`}>missed</span>
                                                            </label>
                                                            <label className="flex items-center gap-1.5 cursor-pointer group opacity-70 hover:opacity-100 transition-opacity">
                                                                <Checkbox checked={opp.gloves} onCheckedChange={(v) => updateOppInCol(colIndex, opp.id, 'gloves', !!v)} className="w-[14px] h-[14px] border-slate-400 rounded-[3px] data-[state=checked]:bg-slate-600 data-[state=checked]:border-slate-600" />
                                                                <span className="text-slate-600 text-[10px] font-extrabold tracking-wider">gloves</span>
                                                            </label>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    <Button
                                        variant="outline"
                                        className="w-full text-xs font-bold tracking-wide uppercase h-9 border-dashed border-2 border-slate-300 text-slate-500 hover:text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-all shadow-none relative z-10"
                                        onClick={() => addOpportunityToCol(colIndex)}
                                        disabled={!col.profCat}
                                    >
                                        <PlusCircle className="mr-1.5 w-4 h-4" /> Add
                                    </Button>
                                    {!col.profCat && <p className="text-center text-[10px] font-bold text-orange-500 mt-2 tracking-wide uppercase">Select Category ↑</p>}

                                </div>
                            </div>
                        ))}
                    </div>

                    <Button
                        className="w-full h-[52px] text-md font-bold uppercase tracking-wider hover:scale-[1.01] transition-transform shadow-lg rounded-xl bg-slate-900 text-white hover:bg-emerald-600 dark:bg-slate-100 dark:text-slate-900 border-0"
                        onClick={submitForm}
                        disabled={isSubmitting || totalOpps === 0}
                    >
                        {isSubmitting ? (
                            <span className="flex items-center gap-2">
                                <span className="material-symbols-outlined animate-spin">sync</span>
                                Finalizing Observation...
                            </span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">
                                <Send className="w-5 h-5 mb-0.5" />
                                Save Session ({totalOpps} Opps)
                            </span>
                        )}
                    </Button>
                </ScrollArea>
            </CardContent>
        </Card>
    )
}
