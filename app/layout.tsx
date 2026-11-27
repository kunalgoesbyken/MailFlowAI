import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/theme-provider';
import { AppErrorBoundary } from './AppErrorBoundary';
import { ServiceWorkerRegistrar } from '@/features/pwa/ServiceWorkerRegistrar';
import { APP_ICONS, APP_NAME, THEME_COLOR_DARK, THEME_COLOR_LIGHT } from '@/features/pwa/app-meta';
import './globals.css';

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'AI-powered email client',
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: 'default' },
  icons: { icon: APP_ICONS.favicon, apple: APP_ICONS.apple },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR_LIGHT },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR_DARK },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AppErrorBoundary>
            {children}
          </AppErrorBoundary>
        </ThemeProvider>
        <Toaster />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
