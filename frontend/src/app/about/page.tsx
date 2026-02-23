import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Github, Mail, Instagram, Facebook, ExternalLink, Code2, Layers, Cpu } from 'lucide-react';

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

export const metadata: Metadata = {
  title: 'About — Semestra',
  description: 'Meet the developer behind Semestra — built by Velox Studio.',
};

const SOCIAL_LINKS = [
  {
    label: 'GitHub',
    href: 'https://github.com/fahim2443',
    icon: Github,
    handle: 'fahim2443',
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/velox_studio_26?igsh=bGFncjViYTdnd3Vz',
    icon: Instagram,
    handle: '@velox_studio_26',
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61586575063794',
    icon: Facebook,
    handle: 'Velox Studio',
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/velox_studio_26?s=21',
    icon: XIcon,
    handle: '@velox_studio_26',
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@velox_studio_26',
    icon: TikTokIcon,
    handle: '@velox_studio_26',
  },
  {
    label: 'Email',
    href: 'mailto:semestra.edu@gmail.com',
    icon: Mail,
    handle: 'semestra.edu@gmail.com',
  },
];

const TECH_STACK = [
  { icon: Code2, label: 'Frontend', items: ['Next.js 14', 'TypeScript', 'Tailwind CSS', 'React'] },
  { icon: Layers, label: 'Backend', items: ['Node.js', 'Express.js', 'Prisma ORM', 'PostgreSQL'] },
  { icon: Cpu, label: 'Infrastructure', items: ['Supabase', 'Cloudflare R2', 'GitHub', 'Vercel'] },
];

export default function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">

      {/* Back link */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors mb-10"
      >
        ← Back to home
      </Link>

      {/* Hero card */}
      <div className="rounded-2xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900 overflow-hidden">

        {/* Banner */}
        <div className="h-28 bg-gradient-to-r from-brand-600 via-brand-500 to-brand-400" />

        {/* Profile */}
        <div className="px-6 pb-6">
          <div className="relative -mt-12 mb-4 flex items-end justify-between">
            <div className="relative h-24 w-24 rounded-2xl overflow-hidden border-4 border-white dark:border-surface-900 shadow-lg">
              <Image
                src="/Fahim.png"
                alt="Fahim"
                fill
                className="object-cover"
                priority
              />
            </div>
            <a
              href="https://github.com/fahim2443"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 px-3 py-1.5 text-xs font-medium text-surface-700 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-700 transition-colors"
            >
              <Github className="h-3.5 w-3.5" />
              Follow on GitHub
              <ExternalLink className="h-3 w-3 text-surface-400" />
            </a>
          </div>

          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-50">Fahim</h1>
          <p className="mt-0.5 text-sm font-medium text-brand-500">Head of Developer ·{' '}
            <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="hover:underline">Velox Studio</a>
          </p>

          <p className="mt-4 text-sm text-surface-600 dark:text-surface-400 leading-relaxed">
            I&apos;m the Head of Developer at <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-semibold text-surface-800 dark:text-surface-200 hover:underline">Velox Studio</a> —
            a passionate full-stack developer who designed and built Semestra from the ground up.
            My goal is to ship clean, scalable products that make a real difference for students and learners everywhere.
          </p>
        </div>
      </div>

      {/* Tech Stack */}
      <div className="mt-8">
        <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-4">Tech Stack</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {TECH_STACK.map(({ icon: Icon, label, items }) => (
            <div
              key={label}
              className="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900 p-4"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950 text-brand-500">
                  <Icon className="h-4 w-4" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-widest text-surface-400 dark:text-surface-500">
                  {label}
                </p>
              </div>
              <ul className="space-y-1.5">
                {items.map((item) => (
                  <li key={item} className="text-xs text-surface-600 dark:text-surface-400 flex items-center gap-1.5">
                    <span className="h-1 w-1 rounded-full bg-brand-400 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* About the project */}
      <div className="mt-8 rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900 p-6">
        <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">About Semestra</h2>
        <p className="text-sm text-surface-600 dark:text-surface-400 leading-relaxed">
          Semestra is a comprehensive academic material sharing platform built for university students.
          It brings together lecture notes, question papers, assignments, and more — all organised by
          university, major, semester, and subject. With role-based access, a contribution leaderboard,
          and collaborative features like Q&amp;A and material requests, Semestra is designed to make
          studying easier and more connected.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <Link
            href="/universities"
            className="rounded-lg bg-brand-600 hover:bg-brand-700 px-4 py-2 text-xs font-medium text-white transition-colors"
          >
            Browse Universities
          </Link>
          <a
            href="https://github.com/fahim2443/Semestra"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 px-4 py-2 text-xs font-medium text-surface-700 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-700 transition-colors"
          >
            <Github className="h-3.5 w-3.5" />
            View Source
          </a>
        </div>
      </div>

      {/* Connect */}
      <div className="mt-8">
        <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-4">Connect</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SOCIAL_LINKS.map(({ label, href, icon: Icon, handle }) => (
            <a
              key={label}
              href={href}
              target={href.startsWith('mailto') ? undefined : '_blank'}
              rel={href.startsWith('mailto') ? undefined : 'noopener noreferrer'}
              className="flex items-center gap-3 rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900 px-4 py-3 text-sm text-surface-700 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors group"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 group-hover:text-brand-500 transition-colors">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400">{label}</p>
                <p className="text-xs text-surface-700 dark:text-surface-200 truncate">{handle}</p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 text-surface-300 dark:text-surface-600 ml-auto flex-shrink-0" />
            </a>
          ))}
        </div>
      </div>

      {/* Footer credit */}
      <p className="mt-10 text-center text-xs text-surface-400 dark:text-surface-500">
        © {new Date().getFullYear()} Semestra · Built with ♥ by{' '}
        <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-medium text-surface-500 dark:text-surface-400 hover:underline">Velox Studio</a>
      </p>
    </div>
  );
}
