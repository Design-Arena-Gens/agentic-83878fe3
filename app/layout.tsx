import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'محلل اللوتو - Loto Analyzer',
  description: 'تحليل دقيق لسحوبات اللوتو',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  )
}
