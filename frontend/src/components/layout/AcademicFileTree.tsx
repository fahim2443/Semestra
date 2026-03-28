'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { FileTree, type FileNode } from '@/components/ui/file-tree';
import { ChevronLeft, ChevronRight, RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Converts a material type string to a file extension for icon mapping.
 */
function materialTypeToExtension(type: string): string {
  const map: Record<string, string> = {
    NOTES: 'notes',
    QUESTION_PAPER: 'question',
    SLIDES: 'slides',
    BOOK: 'book',
    ASSIGNMENT: 'assignment',
    LAB_REPORT: 'lab',
    SOLUTION: 'notes',
    OTHER: 'default',
  };
  return map[type] || 'default';
}

/**
 * Converts the API hierarchy into FileNode[] for the FileTree component.
 */
function buildTree(
  majors: any[],
  slug: string,
): FileNode[] {
  return majors.map((major) => ({
    name: major.name,
    type: 'folder' as const,
    href: `/university/${slug}/${major.id}`,
    children: (major.semesters || []).map((sem: any) => ({
      name: sem.name,
      type: 'folder' as const,
      href: `/university/${slug}/${major.id}/${sem.id}`,
      children: (sem.subjects || []).map((subj: any) => ({
        name: subj.name,
        type: 'file' as const,
        href: `/university/${slug}/${major.id}/${sem.id}/${subj.id}`,
        extension: subj._count?.materials > 0 ? 'notes' : 'default',
      })),
    })),
  }));
}

// ─── In-memory cache for hierarchy data ──────────────────────────────
// Prevents duplicate fetches when navigating within the same university.
const HIERARCHY_CACHE_TTL = 60_000; // 60 seconds
const hierarchyCache = new Map<string, { data: any[]; uniId: string; expiresAt: number }>();

function getCachedHierarchy(slug: string) {
  const entry = hierarchyCache.get(slug);
  if (entry && entry.expiresAt > Date.now()) return entry;
  if (entry) hierarchyCache.delete(slug);
  return null;
}

function setCachedHierarchy(slug: string, data: any[], uniId: string) {
  hierarchyCache.set(slug, { data, uniId, expiresAt: Date.now() + HIERARCHY_CACHE_TTL });
}

// ─── Fetch with timeout ──────────────────────────────────────────────
const FETCH_TIMEOUT_MS = 15_000; // Increased for slow database connections

function withTimeout<T>(promise: Promise<T>, ms = FETCH_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Request timed out')), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export default function AcademicFileTree() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, session, loading: authLoading } = useAuth();
  const [hierarchy, setHierarchy] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const fetchIdRef = useRef(0);

  // Extract university slug from path: /university/[slug]/...
  const universitySlug = useMemo(() => {
    const match = pathname.match(/^\/university\/([^/]+)/);
    return match ? match[1] : null;
  }, [pathname]);

  const fetchHierarchy = useCallback(async (slug: string) => {
    const fetchId = ++fetchIdRef.current;
    setLoading(true);
    setError(null);

    // Check cache first
    const cached = getCachedHierarchy(slug);
    if (cached) {
      setHierarchy(cached.data);
      setLoading(false);
      return;
    }

    try {
      const uni = await withTimeout(api.universities.getBySlug(slug));
      if (fetchId !== fetchIdRef.current) return; // Stale request

      if (!uni?.id) {
        setHierarchy([]);
        setLoading(false);
        return;
      }

      const data = await withTimeout(api.structure.getHierarchy(uni.id));
      if (fetchId !== fetchIdRef.current) return; // Stale request

      const result = data || [];
      setCachedHierarchy(slug, result, uni.id);
      setHierarchy(result);
    } catch (err: any) {
      if (fetchId !== fetchIdRef.current) return; // Stale request
      const msg = err?.message?.includes('timed out')
        ? 'Loading took too long. Please retry.'
        : 'Failed to load file tree.';
      console.error('AcademicFileTree fetch error:', err?.message || err);
      setError(msg);
      setHierarchy(null);
    } finally {
      if (fetchId === fetchIdRef.current) setLoading(false);
    }
  }, []);

  // Fetch hierarchy when on a university page
  useEffect(() => {
    if (!universitySlug || authLoading || !session?.access_token) return;
    fetchHierarchy(universitySlug);
  }, [universitySlug, authLoading, session?.access_token, fetchHierarchy]);

  // Don't render if not on university pages
  if (!universitySlug) return null;

  const treeData = hierarchy ? buildTree(hierarchy, universitySlug) : [];

  const handleNodeClick = (node: FileNode) => {
    if (node.href) {
      router.push(node.href);
    }
  };

  const handleRetry = () => {
    if (universitySlug) {
      // Clear stale cache for this slug before retrying
      hierarchyCache.delete(universitySlug);
      fetchHierarchy(universitySlug);
    }
  };

  return (
    <div className="hidden lg:flex relative flex-shrink-0 sticky top-14 h-[calc(100vh-3.5rem)]">
      {/* File tree panel */}
      <div
        className={cn(
          "flex flex-col h-full border-r border-surface-200 dark:border-surface-800 bg-white dark:bg-surface-950 transition-all duration-200 ease-in-out overflow-hidden",
          collapsed ? "w-0 border-r-0" : "w-64",
        )}
      >
        {/* Tree content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 min-w-[256px]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-8 px-3 gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <p className="text-xs text-surface-500 dark:text-surface-400 text-center">{error}</p>
              <button
                onClick={handleRetry}
                className="flex items-center gap-1.5 text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition-colors mt-1"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          ) : treeData.length === 0 ? (
            <p className="text-xs text-surface-400 dark:text-surface-500 text-center py-8 px-2">
              No structure yet.
            </p>
          ) : (
            <FileTree
              data={treeData}
              className="border-0 p-0 bg-transparent"
              onNodeClick={handleNodeClick}
            />
          )}
        </div>
      </div>

      {/* Expand/collapse toggle — always visible outside the overflow-hidden panel */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={cn(
          "absolute top-2 z-30 h-7 w-7 flex items-center justify-center rounded-md",
          "bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700",
          "text-surface-400 hover:text-surface-600 dark:hover:text-surface-300",
          "hover:bg-surface-200 dark:hover:bg-surface-700 transition-all shadow-sm",
          collapsed ? "left-1" : "-right-4",
        )}
        title={collapsed ? "Expand file tree" : "Collapse file tree"}
      >
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
