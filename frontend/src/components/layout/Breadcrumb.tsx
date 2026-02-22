import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav className="flex items-center gap-1 text-sm text-surface-500 dark:text-surface-400">
      <Link href="/" className="flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
        <Home className="h-3.5 w-3.5" />
      </Link>
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 text-surface-300 dark:text-surface-600" />
          {item.href ? (
            <Link href={item.href} className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-surface-900 dark:text-surface-100 font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
