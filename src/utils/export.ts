import { Parser } from 'json2csv'
import { saveAs } from 'file-saver'

export function exportToCsv(data: any[], filename: string) {
    try {
        const flattenedData = data.map(obs => {
            const base = {
                ID: obs.id,
                Date: new Date(obs.created_at).toLocaleString(),
                Type: obs.submission_type,
                Status: obs.status,
                Facility: obs.facility,
                Location: obs.location_display,
                Latitude: obs.lat,
                Longitude: obs.lng,
                Accuracy_Meters: obs.acc,
                Notes: obs.notes,
                Compliance_Percent: obs.compliance_percent || '',
                Photo_URL: obs.image_public_url || ''
            }

            // If it's a digital form, we might want to deeply flatten opportunities
            // For a simple summary, we leave it as stringified JSON if they want the raw data,
            // or we just rely on the Compliance % and the core metadata for the main CSV.

            // We will include the raw JSON string so admins can parse it if needed.
            return {
                ...base,
                Structured_Data: obs.structured_data ? JSON.stringify(obs.structured_data) : ''
            }
        })

        const parser = new Parser()
        const csv = parser.parse(flattenedData)

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        saveAs(blob, `${filename}-${new Date().toISOString().slice(0, 10)}.csv`)
    } catch (err) {
        console.error('Error generating CSV:', err)
    }
}
