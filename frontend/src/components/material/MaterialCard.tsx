import Link from 'next/link';
import { FileText, Download, ThumbsUp, Clock, Star, BadgeCheck } from 'lucide-react';
import { Material, MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types';
import { formatFileSize, formatRelativeTime } from '@/lib/utils';

export default function MaterialCard({ material, basePath }: { material: Material; basePath?: string }) {
  const href = basePath
    ? `${basePath}/material/${material.id}`
    : `/material/${material.id}`;

  return (
    <Link href={href} className="card group block">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="badge-primary">
              {MATERIAL_TYPE_LABELS[material.materialType]}
            </span>
            {material.isImportant && (
              <span className="badge-warning flex items-center gap-0.5">
                <Star className="h-3 w-3" /> Important
              </span>
            )}
            {material.difficultyLevel && (
              <span className={`badge ${
                material.difficultyLevel === 'EASY' ? 'bg-green-100 text-green-700' :
                material.difficultyLevel === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' :
                'bg-red-100 text-red-700'
              }`}>
                {DIFFICULTY_LABELS[material.difficultyLevel]}
              </span>
            )}
          </div>

          <h3 className="font-semibold text-gray-900 group-hover:text-brand-600 transition-colors truncate">
            {material.title}
          </h3>

          {material.description && (
            <p className="mt-1 text-sm text-gray-500 line-clamp-2">{material.description}</p>
          )}

          {material.examType && material.examYear && (
            <p className="mt-1 text-xs text-brand-600 font-medium">
              {EXAM_TYPE_LABELS[material.examType]} {material.examYear}
            </p>
          )}

          {material.chapters.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {material.chapters.slice(0, 4).map((ch, i) => (
                <span key={i} className="badge bg-surface-100 text-gray-600">{ch}</span>
              ))}
              {material.chapters.length > 4 && (
                <span className="badge bg-surface-100 text-gray-400">+{material.chapters.length - 4}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex-shrink-0 text-right">
          <FileText className="h-8 w-8 text-brand-200 mb-2" />
          <p className="text-xs text-gray-400">{formatFileSize(material.fileSize)}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-surface-100 pt-3">
        <div className="flex items-center gap-1 text-xs text-gray-500">
          <span className="font-medium text-gray-700">{material.uploader.displayName}</span>
          {material.uploader.isVerifiedUploader && (
            <BadgeCheck className="h-3.5 w-3.5 text-brand-500" />
          )}
          <span className="text-gray-300 mx-1">·</span>
          <Clock className="h-3 w-3" />
          {formatRelativeTime(material.createdAt)}
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span className="flex items-center gap-1">
            <ThumbsUp className="h-3 w-3" /> {material.upvoteCount}
          </span>
          <span className="flex items-center gap-1">
            <Download className="h-3 w-3" /> {material.downloadCount}
          </span>
          <span className="text-gray-300">v{material.currentVersion}</span>
        </div>
      </div>
    </Link>
  );
}
