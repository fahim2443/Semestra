import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import ThemeProvider from '@/components/ThemeProvider';
import Navbar from '@/components/layout/Navbar';
import VerificationBanner from '@/components/VerificationBanner';

export const metadata: Metadata = {
  title: 'Semestra - Academic Material Sharing Platform',
  description: 'Share and discover academic materials organized by university, major, semester, and subject.',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-white dark:bg-surface-950 transition-colors">
        <ThemeProvider>
          <AuthProvider>
            <div className="relative min-h-screen">
              <Navbar />
              <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
                <VerificationBanner />
                {children}
              </main>
            </div>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
