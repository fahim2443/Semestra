import Link from 'next/link';
import { Instagram, Facebook, Mail, Twitter, Music2 } from 'lucide-react';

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
    href: 'mailto:theveloxstudio@gmail.com',
    icon: Mail,
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/velox_studio_26?s=21',
    icon: Twitter,
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@velox_studio_26',
    icon: Music2,
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 mt-auto">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">

          {/* Brand */}
          <div className="text-center sm:text-left">
            <p className="text-sm font-semibold text-surface-800 dark:text-surface-200">Semestra</p>
            <p className="mt-0.5 text-xs text-surface-500 dark:text-surface-400">
              Academic material sharing — built for students, by students.
            </p>
          </div>

          {/* Links */}
          <nav className="flex items-center flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-surface-500 dark:text-surface-400">
            <Link href="/privacy" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/universities" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors">
              Universities
            </Link>
            <Link href="/search" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors">
              Search
            </Link>
            <Link href="/leaderboard" className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors">
              Leaderboard
            </Link>
            <a
              href="mailto:theveloxstudio@gmail.com"
              className="hover:text-surface-900 dark:hover:text-surface-100 transition-colors"
            >
              Contact
            </a>
          </nav>

          {/* Social Icons */}
          <div className="flex items-center gap-3">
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

        {/* Bottom bar */}
        <div className="mt-6 border-t border-surface-100 dark:border-surface-800/60 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-surface-400 dark:text-surface-500">
          <p>© {year} Semestra · Powered by <span className="font-medium">Velox Studio</span></p>
          <p>Built with ❤️ for the student community</p>
        </div>
      </div>
    </footer>
  );
}
