'use client';

import { useEffect, useState, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { FileTree, type FileNode } from '@/components/ui/file-tree';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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

export default function AcademicFileTree() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [hierarchy, setHierarchy] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);

  // Extract university slug from path: /university/[slug]/...
  const universitySlug = useMemo(() => {
    const match = pathname.match(/^\/university\/([^/]+)/);
    return match ? match[1] : null;
  }, [pathname]);

  // Fetch hierarchy when on a university page
  useEffect(() => {
    if (!universitySlug || authLoading) return;

    // If slug changed, re-fetch
    if (universitySlug !== slug) {
      setSlug(universitySlug);
      setLoading(true);
      api.universities.getBySlug(universitySlug)
        .then((uni) => {
          if (uni?.id) {
            return api.structure.getHierarchy(uni.id);
          }
          return [];
        })
        .then((data) => {
          setHierarchy(data || []);
        })
        .catch(() => {
          setHierarchy(null);
        })
        .finally(() => setLoading(false));
    }
  }, [universitySlug, authLoading, slug]);

  // Don't render if not on university pages
  if (!universitySlug) return null;

  const treeData = hierarchy ? buildTree(hierarchy, universitySlug) : [];

  const handleNodeClick = (node: FileNode) => {
    if (node.href) {
      router.push(node.href);
    }
  };

  return (
    <div className="hidden xl:flex relative flex-shrink-0 sticky top-14 h-[calc(100vh-3.5rem)]">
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
