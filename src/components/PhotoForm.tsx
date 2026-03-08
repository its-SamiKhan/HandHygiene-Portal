'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { saveObservationOffline } from '@/lib/offline-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Camera, MapPin, UploadCloud, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

export default function PhotoForm() {
    const [photo, setPhoto] = useState<File | Blob | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const [location, setLocation] = useState<{ lat: number; lng: number; acc: number } | null>(null)
    const [address, setAddress] = useState<string>('')
    const [facility, setFacility] = useState<string>('')
    const [notes, setNotes] = useState('')

    const [isCameraActive, setIsCameraActive] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isLocating, setIsLocating] = useState(false)

    const videoRef = useRef<HTMLVideoElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const streamRef = useRef<MediaStream | null>(null)

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        if (!preview) {
            startCamera()
        }
        return () => stopCamera()
    }, [preview])

    const startCamera = async () => {
        setIsCameraActive(true)
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false
            })
            streamRef.current = stream
            if (videoRef.current) {
                videoRef.current.srcObject = stream
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current?.play()
                }
            }
        } catch (err) {
            console.error("Error accessing camera:", err)
            toast.error("Could not access camera. Please check permissions.")
            setIsCameraActive(false)
        }
    }

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop())
            streamRef.current = null
        }
        setIsCameraActive(false)
    }

    const takePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current
            const canvas = canvasRef.current

            canvas.width = video.videoWidth
            canvas.height = video.videoHeight

            const context = canvas.getContext('2d')
            if (context) {
                context.drawImage(video, 0, 0, canvas.width, canvas.height)

                canvas.toBlob((blob) => {
                    if (blob) {
                        setPhoto(blob)
                        setPreview(URL.createObjectURL(blob))
                        stopCamera()
                        getLocation()
                    }
                }, 'image/jpeg', 0.8)
            }
        }
    }

    const retakePhoto = () => {
        setPreview(null)
        setPhoto(null)
        setLocation(null)
        setAddress('')
        setFacility('')
    }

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
                    const res = await fetch(`/api/geocode?lat=${latitude}&lon=${longitude}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data.display_name) setAddress(data.display_name);
                        if (data.address && (data.address.hospital || data.address.clinic)) {
                            setFacility(data.address.hospital || data.address.clinic);
                        }
                    }
                } catch (error) {
                    console.error('Failed to geocode:', error);
                }
                setIsLocating(false);
            };

            watchId = navigator.geolocation.watchPosition(
                (position) => {
                    const acc = position.coords.accuracy;
                    if (!bestLocation || acc < bestLocation.coords.accuracy) {
                        bestLocation = position;
                    }
                    // Settle immediately if accuracy is excellent (< 15m)
                    if (acc <= 15) {
                        finalizeLocation(position);
                    }
                },
                (error) => {
                    console.error(error);
                    if (!bestLocation) {
                        toast.error('Failed to get GPS location. Please allow location access.');
                        setIsLocating(false);
                        clearTimeout(timeoutId);
                        navigator.geolocation.clearWatch(watchId);
                    }
                },
                { enableHighAccuracy: true, maximumAge: 0 }
            );

            // Wait up to 10 seconds to get the best possible GPS lock
            timeoutId = setTimeout(() => {
                if (bestLocation) {
                    finalizeLocation(bestLocation);
                } else {
                    navigator.geolocation.clearWatch(watchId);
                    setIsLocating(false);
                    toast.error('GPS timeout: Could not acquire location.');
                }
            }, 10000);

        } else {
            toast.error('Geolocation is not supported by your browser.');
            setIsLocating(false);
        }
    }

    const handleSubmit = async () => {
        if (!photo || !location) {
            toast.error('Photo and Location are required.')
            return
        }

        setIsSubmitting(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')
            // const user = { id: 'dev_user_123' }

            const submissionData = {
                user_id: user.id,
                submission_type: 'photo' as const,
                lat: location.lat,
                lng: location.lng,
                acc: location.acc,
                location_display: address,
                facility: facility,
                notes: notes,
            }

            if (!navigator.onLine) {
                await saveObservationOffline({
                    ...submissionData,
                    photoBlob: photo as Blob
                })
                toast.info('Saved offline. Will sync when reconnected.')
                resetForm()
                return
            }

            const fileExt = 'jpg'
            const fileName = `${Date.now()}-${Math.random()}.${fileExt}`
            const datePath = new Date().toISOString().slice(0, 7).replace('-', '/')
            const filePath = `${user.id}/${datePath}/${fileName}`

            const { error: uploadError } = await supabase.storage
                .from('observations')
                .upload(filePath, photo)

            if (uploadError) throw uploadError

            const { error: dbError } = await supabase
                .from('observations')
                .insert({
                    ...submissionData,
                    image_path: filePath,
                    status: 'pending'
                })

            if (dbError) throw dbError

            toast.success('Observation submitted successfully!')
            resetForm()
            router.refresh()
        } catch (error: any) {
            console.error(error)
            toast.error(error.message || 'Failed to submit observation.')
        } finally {
            setIsSubmitting(false)
        }
    }

    const resetForm = () => {
        retakePhoto()
        setNotes('')
        setIsSubmitting(false)
    }

    return (
        <Card className="shadow-lg border-2 border-blue-100">
            <div className="bg-blue-50 text-blue-900 px-4 py-3 rounded-t-lg border-b border-blue-100 font-medium">
                Live Scan Form
            </div>
            <CardContent className="pt-6">
                <p className="text-xs text-orange-600 font-semibold mb-4 text-center bg-orange-50 p-2 rounded">
                    ⚠️ Privacy Notice: Do not photograph patient names or sensitive data.
                </p>

                <div className="space-y-4">
                    {/* Camera or Preview View */}
                    <div className="relative rounded-lg overflow-hidden aspect-[3/4] bg-black">
                        {!preview ? (
                            <>
                                <video
                                    ref={videoRef}
                                    className="object-cover w-full h-full"
                                    playsInline
                                    autoPlay
                                    muted
                                />
                                {isCameraActive && (
                                    <div className="absolute inset-x-0 bottom-6 flex justify-center">
                                        <Button
                                            onClick={takePhoto}
                                            size="lg"
                                            className="rounded-full w-16 h-16 border-4 border-white bg-blue-600/90 hover:bg-blue-500 shadow-xl flex items-center justify-center p-0"
                                        >
                                            <Camera className="w-8 h-8 text-white" />
                                        </Button>
                                    </div>
                                )}
                                {!isCameraActive && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
                                        <Camera className="w-12 h-12 mb-4 opacity-50" />
                                        <p>Camera is starting or permission denied...</p>
                                        <Button onClick={startCamera} variant="secondary" className="mt-4">
                                            <RefreshCw className="mr-2 h-4 w-4" /> Try Again
                                        </Button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={preview} alt="Form preview" className="object-cover w-full h-full" />
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    className="absolute top-2 right-2 shadow-md"
                                    onClick={retakePhoto}
                                >
                                    Retake
                                </Button>
                            </>
                        )}
                    </div>

                    {/* Hidden canvas for capturing the frame */}
                    <canvas ref={canvasRef} className="hidden" />

                    {/* strictly shown after photo is taken */}
                    {preview && (
                        <>
                            {/* Location Section exactly below the picture */}
                            <div className="bg-slate-50 border p-3 rounded-md text-sm space-y-2">
                                <div className="flex items-start gap-2">
                                    <MapPin className="h-4 w-4 mt-0.5 text-blue-500 shrink-0" />
                                    <div>
                                        {isLocating ? (
                                            <span className="text-slate-500">Acquiring high-accuracy GPS...</span>
                                        ) : location ? (
                                            <>
                                                <p className="font-medium text-blue-900">{facility || 'Location Captured at Photo Time'}</p>
                                                <p className="text-xs text-slate-500 break-words mt-1">{address}</p>
                                                <p className={`text-xs mt-1 font-medium ${location.acc > 25 ? 'text-orange-500' : 'text-green-600'}`}>
                                                    ±{Math.round(location.acc)}m accuracy
                                                </p>
                                            </>
                                        ) : (
                                            <div className="flex justify-between items-center w-full min-w-[200px]">
                                                <p className="text-red-500">Location required</p>
                                                <Button variant="outline" size="sm" onClick={getLocation}>Retry GPS</Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Additional Notes (Optional)</label>
                                <Textarea
                                    placeholder="E.g., Form 3 of 5..."
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    rows={2}
                                />
                            </div>

                            <Button
                                className="w-full h-12 text-lg bg-blue-600 hover:bg-blue-700"
                                disabled={!photo || !location || isSubmitting || isLocating}
                                onClick={handleSubmit}
                            >
                                {isSubmitting ? (
                                    'Saving...'
                                ) : (
                                    <>
                                        <UploadCloud className="mr-2 h-5 w-5" />
                                        Submit Photo Log
                                    </>
                                )}
                            </Button>
                        </>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
