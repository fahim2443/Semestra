import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import ThemeProvider from '@/components/ThemeProvider';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import { SidebarProvider } from '@/components/layout/SidebarContext';
import Footer from '@/components/layout/Footer';
import AcademicFileTree from '@/components/layout/AcademicFileTree';
import VerificationBanner from '@/components/VerificationBanner';
import { AnimatedBackground } from '@/components/ui/background-paths';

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
          <AnimatedBackground />
          <AuthProvider>
            <SidebarProvider>
              <div className="relative z-10 flex flex-col min-h-screen">
                <Navbar />
                <div className="flex flex-1">
                  <Sidebar />
                  <AcademicFileTree />
                  <main className="flex-1 min-w-0 px-4 sm:px-6 py-6">
                    <div className="mx-auto max-w-6xl">
                      <VerificationBanner />
                      {children}
                    </div>
                  </main>
                </div>
                <Footer />
              </div>
            </SidebarProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
