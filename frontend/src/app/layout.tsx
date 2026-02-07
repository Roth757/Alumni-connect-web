import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import '@/styles/globals.css';
import { Providers } from './providers';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
  preload: true,
});

export const metadata: Metadata = {
  title: {
    default: 'Alumni Connect | AUPP',
    template: '%s | Alumni Connect',
  },
  description:
    'Connect with fellow alumni from American University of Phnom Penh. Network, find opportunities, and stay engaged with the AUPP community.',
  keywords: ['AUPP', 'alumni', 'networking', 'Cambodia', 'university'],
  authors: [{ name: 'AUPP' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Alumni Connect',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/images/aupp-logo.png" as="image" />
      </head>
      <body className={`${spaceGrotesk.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
