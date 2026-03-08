import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from '@/components/ui/sonner' // or standard toast if installed

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Hand Hygiene PhotoLog',
  description: 'Upload WHO Hand Hygiene Observation forms quickly and easily.',
  generator: 'Next.js',
  manifest: '/manifest.json', // if using public/manifest.json, otherwise handled by app/manifest.ts
  authors: [{ name: 'Observer' }],
}

export const viewport = {
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#000000' }],
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  viewportFit: 'cover',
  userScalable: true,
}

import { SyncProvider } from '@/components/SyncProvider'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght@100..700,0..1&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />
      </head>
      <body className={inter.className + " bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100"}>
        <SyncProvider>
          {children}
        </SyncProvider>
        <Toaster />
      </body>
    </html>
  )
}
