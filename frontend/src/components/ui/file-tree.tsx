"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

interface FileNode {
  name: string
  type: "file" | "folder"
  children?: FileNode[]
  extension?: string
  href?: string
}

interface FileTreeProps {
  data: FileNode[]
  className?: string
  onNodeClick?: (node: FileNode) => void
}

interface FileItemProps {
  node: FileNode
  depth: number
  isLast: boolean
  parentPath: boolean[]
  onNodeClick?: (node: FileNode) => void
}

const getFileIcon = (extension?: string) => {
  const iconMap: Record<string, { color: string; icon: string }> = {
    tsx: { color: "text-brand-400", icon: "⚛" },
    ts: { color: "text-brand-500", icon: "◆" },
    jsx: { color: "text-brand-300", icon: "⚛" },
    js: { color: "text-amber-400", icon: "◆" },
    css: { color: "text-purple-400", icon: "◈" },
    json: { color: "text-amber-300", icon: "{}" },
    md: { color: "text-surface-400", icon: "◊" },
    svg: { color: "text-emerald-400", icon: "◐" },
    png: { color: "text-emerald-500", icon: "◑" },
    pdf: { color: "text-red-400", icon: "◈" },
    doc: { color: "text-blue-400", icon: "◈" },
    ppt: { color: "text-orange-400", icon: "◈" },
    notes: { color: "text-yellow-400", icon: "✎" },
    question: { color: "text-red-400", icon: "?" },
    slides: { color: "text-orange-400", icon: "▦" },
    book: { color: "text-emerald-400", icon: "◈" },
    assignment: { color: "text-blue-400", icon: "✓" },
    lab: { color: "text-purple-400", icon: "⚗" },
    default: { color: "text-surface-400", icon: "◇" },
  }
  return iconMap[extension || "default"] || iconMap.default
}

function FileItem({ node, depth, isLast, parentPath, onNodeClick }: FileItemProps) {
  const [isOpen, setIsOpen] = useState(depth < 1)
  const [isHovered, setIsHovered] = useState(false)

  const isFolder = node.type === "folder"
  const hasChildren = isFolder && node.children && node.children.length > 0
  const fileIcon = getFileIcon(node.extension)

  // Clicking the row navigates (for both files and folders)
  const handleRowClick = () => {
    onNodeClick?.(node)
  }

  // Clicking the chevron toggles open/close (folders only)
  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsOpen(!isOpen)
  }

  return (
    <div className="select-none">
      <div
        className={cn(
          "group relative flex items-center gap-2 py-1 px-2 rounded-md cursor-pointer",
          "transition-all duration-200 ease-out",
          isHovered && "bg-surface-100 dark:bg-surface-800/60",
        )}
        onClick={handleRowClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {/* Tree lines */}
        {depth > 0 && (
          <div className="absolute left-0 top-0 bottom-0 flex" style={{ left: `${(depth - 1) * 16 + 16}px` }}>
            <div className={cn("w-px transition-colors duration-200", isHovered ? "bg-brand-400/40" : "bg-surface-300/50 dark:bg-surface-700/50")} />
          </div>
        )}

        {/* Folder/File indicator (chevron toggles children) */}
        <div
          className={cn(
            "flex items-center justify-center w-4 h-4 transition-transform duration-200 ease-out",
            isFolder && isOpen && "rotate-90",
            isFolder && "hover:scale-125",
          )}
          onClick={isFolder ? handleToggle : undefined}
        >
          {isFolder ? (
            <svg
              width="6"
              height="8"
              viewBox="0 0 6 8"
              fill="none"
              className={cn("transition-colors duration-200", isHovered ? "text-brand-500" : "text-surface-400 dark:text-surface-500")}
            >
              <path
                d="M1 1L5 4L1 7"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <span className={cn("text-xs transition-opacity duration-200", fileIcon.color)}>{fileIcon.icon}</span>
          )}
        </div>

        {/* Icon */}
        <div
          className={cn(
            "flex items-center justify-center w-5 h-5 rounded transition-all duration-200",
            isFolder
              ? isHovered
                ? "text-amber-500 scale-110"
                : "text-amber-500/80"
              : isHovered
                ? cn(fileIcon.color, "scale-110")
                : cn(fileIcon.color, "opacity-70"),
          )}
        >
          {isFolder ? (
            <svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor">
              <path d="M1.5 1C0.671573 1 0 1.67157 0 2.5V11.5C0 12.3284 0.671573 13 1.5 13H14.5C15.3284 13 16 12.3284 16 11.5V4.5C16 3.67157 15.3284 3 14.5 3H8L6.5 1H1.5Z" />
            </svg>
          ) : (
            <svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor" opacity="0.8">
              <path d="M1.5 0C0.671573 0 0 0.671573 0 1.5V14.5C0 15.3284 0.671573 16 1.5 16H12.5C13.3284 16 14 15.3284 14 14.5V4.5L9.5 0H1.5Z" />
              <path d="M9 0V4.5H14" fill="currentColor" fillOpacity="0.5" />
            </svg>
          )}
        </div>

        {/* Name */}
        <span
          className={cn(
            "text-sm transition-colors duration-200 truncate",
            isFolder
              ? isHovered
                ? "text-surface-900 dark:text-surface-50 font-medium"
                : "text-surface-700 dark:text-surface-300 font-medium"
              : isHovered
                ? "text-surface-900 dark:text-surface-100"
                : "text-surface-500 dark:text-surface-400",
          )}
        >
          {node.name}
        </span>

        {/* Hover indicator */}
        <div
          className={cn(
            "absolute right-2 w-1.5 h-1.5 rounded-full bg-brand-500 transition-all duration-200",
            isHovered ? "opacity-100 scale-100" : "opacity-0 scale-0",
          )}
        />
      </div>

      {/* Children with animated height */}
      {hasChildren && (
        <div
          className={cn(
            "overflow-hidden transition-all duration-300 ease-out",
            isOpen ? "opacity-100" : "opacity-0 h-0",
          )}
          style={{
            maxHeight: isOpen ? `${node.children!.length * 100}px` : "0px",
          }}
        >
          {node.children!.map((child, index) => (
            <FileItem
              key={child.name + index}
              node={child}
              depth={depth + 1}
              isLast={index === node.children!.length - 1}
              parentPath={[...parentPath, !isLast]}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export type { FileNode }

export function FileTree({ data, className, onNodeClick }: FileTreeProps) {
  return (
    <div
      className={cn(
        "bg-white dark:bg-surface-950 rounded-lg border border-surface-200 dark:border-surface-800 p-3",
        className,
      )}
    >
      {/* Tree */}
      <div className="space-y-0.5">
        {data.map((node, index) => (
          <FileItem
            key={node.name + index}
            node={node}
            depth={0}
            isLast={index === data.length - 1}
            parentPath={[]}
            onNodeClick={onNodeClick}
          />
        ))}
      </div>
    </div>
  )
}
