import Image from 'next/image';
import Link from 'next/link';
import { Instagram, Facebook, Mail, Github } from 'lucide-react';

function XIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.75l7.73-8.835L1.254 2.25H8.08l4.259 5.622 5.905-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.75a8.18 8.18 0 0 0 4.81 1.54V6.82a4.85 4.85 0 0 1-1.04-.13z" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/velox_studio_26?igsh=bGFncjViYTdnd3Vz',
    icon: Instagram,
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61586575063794',
    icon: Facebook,
  },
  {
    label: 'Email',
    href: 'mailto:semestra.edu@gmail.com',
    icon: Mail,
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/velox_studio_26?s=21',
    icon: XIcon,
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@velox_studio_26',
    icon: TikTokIcon,
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 mt-auto">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">

        {/* Main grid */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-3">

          {/* Brand */}
          <div>
            <p className="text-sm font-semibold text-surface-800 dark:text-surface-200">Semestra</p>
            <p className="mt-1 text-xs text-surface-500 dark:text-surface-400 leading-relaxed">
              Academic material sharing — built for students, by students.
            </p>

            {/* Social Icons */}
            <div className="mt-4 flex items-center gap-2">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith('mailto') ? undefined : '_blank'}
                  rel={href.startsWith('mailto') ? undefined : 'noopener noreferrer'}
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-surface-400 hover:bg-surface-100 hover:text-surface-700 dark:hover:bg-surface-800 dark:hover:text-surface-200 transition-colors"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-surface-400 dark:text-surface-500 mb-3">
              Quick Links
            </p>
            <nav className="flex flex-col gap-2 text-xs text-surface-500 dark:text-surface-400">
              <Link href="/about" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit">
                About
              </Link>
              <Link href="/universities" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit">
                Universities
              </Link>
              <Link href="/search" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit">
                Search
              </Link>
              <Link href="/leaderboard" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit">
                Leaderboard
              </Link>
              <Link href="/privacy" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit">
                Privacy Policy
              </Link>
              <a
                href="mailto:semestra.edu@gmail.com"
                className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors w-fit"
              >
                Contact
              </a>
            </nav>
          </div>

          {/* About the Developer */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-surface-400 dark:text-surface-500 mb-3">
              About the Developer
            </p>
            <div className="flex items-start gap-3">
              <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl border border-surface-200 dark:border-surface-700">
                <Image
                  src="/Fahim.png"
                  alt="Fahim — Head of Developer, Velox Studio"
                  fill
                  className="object-cover"
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-surface-800 dark:text-surface-200">Fahim</p>
                <p className="mt-0.5 text-xs text-surface-500 dark:text-surface-400 leading-relaxed">
                  Head of Developer<br />
                  <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-500 hover:text-brand-600 transition-colors">Velox Studio</a>
                </p>
                <Link
                  href="/about"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-colors"
                >
                  View profile →
                </Link>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom bar */}
        <div className="mt-8 border-t border-surface-100 dark:border-surface-800/60 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-surface-400 dark:text-surface-500">
          <p>© {year} Semestra · Powered by <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-medium hover:text-surface-600 dark:hover:text-surface-300 transition-colors">Velox Studio</a></p>
          <p>Built by <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="hover:text-surface-600 dark:hover:text-surface-300 transition-colors">Velox Studio</a> Developer Team</p>
        </div>
      </div>
    </footer>
  );
}
