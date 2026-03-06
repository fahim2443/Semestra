'use client';

import { useState, useRef, useCallback } from 'react';
import { api } from '@/lib/api';
import { MaterialType, ExamType, DifficultyLevel, MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types';
import { Upload, X, FileText, Trash2, Files, CheckSquare, Square } from 'lucide-react';
import { ShimmerButton } from '@/components/ui/shimmer-button';

interface UploadFormProps {
  subjectId: string;
  topics: { id: string; name: string }[];
  onSuccess: () => void;
  onClose: () => void;
  /** Pre-loaded files from drag-and-drop outside the modal */
  initialFiles?: File[];
}

interface FileEntry {
  file: File;
  title: string;
  id: string;
}

let fileIdCounter = 0;

function createFileEntry(file: File): FileEntry {
  return {
    file,
    title: file.name.replace(/\.[^.]+$/, ''),
    id: `file-${++fileIdCounter}`,
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UploadForm({ subjectId, topics, onSuccess, onClose, initialFiles }: UploadFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Multi-file mode toggle
  const [multiMode, setMultiMode] = useState((initialFiles?.length ?? 0) > 1);
  const [files, setFiles] = useState<FileEntry[]>(
    initialFiles?.map(createFileEntry) ?? []
  );

  // Drag-and-drop state
  const [dragActive, setDragActive] = useState(false);

  // Shared metadata
  const [form, setForm] = useState({
    title: '',
    description: '',
    materialType: '' as MaterialType | '',
    examYear: '',
    examType: '' as ExamType | '',
    difficultyLevel: '' as DifficultyLevel | '',
    isImportant: false,
    chapters: '',
    topicIds: [] as string[],
  });

  // Apply shared title to all files
  const [applySharedTitle, setApplySharedTitle] = useState(false);

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles);
    if (!multiMode && arr.length === 1 && files.length === 0) {
      setFiles([createFileEntry(arr[0])]);
    } else {
      if (arr.length > 1 || files.length > 0) setMultiMode(true);
      setFiles(prev => [...prev, ...arr.map(createFileEntry)]);
    }
  }, [multiMode, files.length]);

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const updateFileTitle = (id: string, title: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, title } : f));
  };

  // Drag & drop handlers
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (files.length === 0) {
      setError('Please select at least one file');
      return;
    }
    if (!form.materialType) {
      setError('Please select a material type');
      return;
    }
    if (files.length === 1 && !form.title && !files[0].title) {
      setError('Please enter a title');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (files.length === 1) {
        // Single file upload
        setProgress('Uploading file...');
        const formData = new FormData();
        formData.append('file', files[0].file);
        formData.append('title', form.title || files[0].title);
        formData.append('subjectId', subjectId);
        formData.append('materialType', form.materialType);

        if (form.description) formData.append('description', form.description);
        if (form.examYear) formData.append('examYear', form.examYear);
        if (form.examType) formData.append('examType', form.examType);
        if (form.difficultyLevel) formData.append('difficultyLevel', form.difficultyLevel);
        formData.append('isImportant', String(form.isImportant));

        if (form.chapters) {
          formData.append('chapters', JSON.stringify(form.chapters.split(',').map(c => c.trim())));
        }
        if (form.topicIds.length > 0) {
          formData.append('topicIds', JSON.stringify(form.topicIds));
        }

        await api.materials.upload(formData);
      } else {
        // Multi-file batch upload
        setProgress(`Uploading ${files.length} files...`);
        const formData = new FormData();

        for (const entry of files) {
          formData.append('files', entry.file);
        }

        const titles = files.map(f => applySharedTitle && form.title ? form.title : f.title);
        formData.append('titles', JSON.stringify(titles));
        formData.append('subjectId', subjectId);
        formData.append('materialType', form.materialType);

        if (form.description) formData.append('description', form.description);
        if (form.examYear) formData.append('examYear', form.examYear);
        if (form.examType) formData.append('examType', form.examType);
        if (form.difficultyLevel) formData.append('difficultyLevel', form.difficultyLevel);
        formData.append('isImportant', String(form.isImportant));

        if (form.chapters) {
          formData.append('chapters', JSON.stringify(form.chapters.split(',').map(c => c.trim())));
        }
        if (form.topicIds.length > 0) {
          formData.append('topicIds', JSON.stringify(form.topicIds));
        }

        const result = await api.materials.batchUpload(formData);
        if (result.failed > 0) {
          setError(`${result.uploaded} uploaded, ${result.failed} failed: ${result.errors.map(e => e.filename).join(', ')}`);
          if (result.uploaded === 0) {
            setLoading(false);
            return;
          }
        }
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setProgress('');
    }
  };

  const totalSize = files.reduce((sum, f) => sum + f.file.size, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-surface-900 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-surface-200 dark:border-surface-700 px-6 py-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-surface-50">Upload Material</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-surface-100 dark:hover:bg-surface-800">
            <X className="h-5 w-5 text-gray-500 dark:text-surface-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          {/* Multi-file toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !multiMode;
              setMultiMode(next);
              if (!next && files.length > 1) {
                setFiles([files[0]]);
              }
            }}
            className="flex items-center gap-1.5 text-sm select-none"
          >
            {multiMode ? (
              <CheckSquare className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            ) : (
              <Square className="h-4 w-4 text-gray-400 dark:text-surface-500" />
            )}
            <span className={`font-medium ${multiMode ? 'text-brand-600 dark:text-brand-400' : 'text-gray-600 dark:text-surface-400'}`}>
              Upload multiple files
            </span>
          </button>

          {/* Drop zone + File picker */}
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`relative rounded-xl border-2 border-dashed transition-colors ${
              dragActive
                ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-950/30'
                : 'border-surface-300 dark:border-surface-600 hover:border-surface-400 dark:hover:border-surface-500'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              multiple={multiMode}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  if (multiMode) {
                    addFiles(e.target.files);
                  } else {
                    setFiles([createFileEntry(e.target.files[0])]);
                  }
                }
                e.target.value = '';
              }}
            />

            {files.length === 0 ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-8 flex flex-col items-center gap-2 text-gray-500 dark:text-surface-400"
              >
                <div className="h-12 w-12 rounded-full bg-surface-100 dark:bg-surface-800 flex items-center justify-center">
                  <Upload className="h-6 w-6 text-gray-400 dark:text-surface-500" />
                </div>
                <div className="text-sm font-medium">
                  {multiMode ? 'Drop files here or click to browse' : 'Drop a file here or click to browse'}
                </div>
                <div className="text-xs text-gray-400 dark:text-surface-500">
                  PDF, Word, PowerPoint, Excel, Images, ZIP &bull; Max 50 MB each
                </div>
              </button>
            ) : (
              <div className="p-3 space-y-2">
                {files.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-2 rounded-lg bg-surface-50 dark:bg-surface-800 p-2.5 group"
                  >
                    <FileText className="h-4 w-4 text-brand-500 dark:text-brand-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      {multiMode ? (
                        <input
                          type="text"
                          value={entry.title}
                          onChange={(e) => updateFileTitle(entry.id, e.target.value)}
                          className="w-full text-sm bg-transparent border-none outline-none text-gray-900 dark:text-surface-100 placeholder-gray-400"
                          placeholder="Title for this file..."
                        />
                      ) : (
                        <p className="text-sm text-gray-900 dark:text-surface-100 truncate">{entry.file.name}</p>
                      )}
                      <p className="text-xs text-gray-400 dark:text-surface-500">
                        {entry.file.name} &bull; {formatFileSize(entry.file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(entry.id)}
                      className="p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-500 transition-opacity"
                      title="Remove file"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 flex items-center gap-1"
                  >
                    <Files className="h-3.5 w-3.5" />
                    {multiMode ? 'Add more files' : 'Change file'}
                  </button>
                  <span className="text-xs text-gray-400 dark:text-surface-500">
                    {files.length} file{files.length !== 1 ? 's' : ''} &bull; {formatFileSize(totalSize)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Title */}
          {files.length <= 1 ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Title *</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g., Data Structures Final Exam 2024"
                value={form.title}
                onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300">
                  Shared Title
                </label>
                <label className="flex items-center gap-1 cursor-pointer text-xs text-gray-500 dark:text-surface-400">
                  <input
                    type="checkbox"
                    className="rounded border-surface-300 dark:border-surface-600 text-brand-600 focus:ring-brand-500 h-3 w-3"
                    checked={applySharedTitle}
                    onChange={(e) => setApplySharedTitle(e.target.checked)}
                  />
                  Apply to all files
                </label>
              </div>
              <input
                type="text"
                className="input-field"
                placeholder={applySharedTitle ? 'This title will be used for all files' : 'Optional — individual titles set above'}
                value={form.title}
                onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
              />
              {!applySharedTitle && (
                <p className="text-xs text-gray-400 dark:text-surface-500 mt-1">
                  Each file uses its own title (editable in the file list above).
                </p>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Description</label>
            <textarea
              className="input-field"
              rows={2}
              placeholder="Brief description of the material..."
              value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>

          {/* Material Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Type *</label>
            <select
              className="input-field"
              value={form.materialType}
              onChange={(e) => setForm(f => ({ ...f, materialType: e.target.value as MaterialType }))}
            >
              <option value="">Select type...</option>
              {Object.entries(MATERIAL_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Question Paper Fields */}
          {form.materialType === 'QUESTION_PAPER' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Year</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="2024"
                  value={form.examYear}
                  onChange={(e) => setForm(f => ({ ...f, examYear: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Exam Type</label>
                <select
                  className="input-field"
                  value={form.examType}
                  onChange={(e) => setForm(f => ({ ...f, examType: e.target.value as ExamType }))}
                >
                  <option value="">Select...</option>
                  {Object.entries(EXAM_TYPE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Difficulty */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Difficulty Level</label>
            <select
              className="input-field"
              value={form.difficultyLevel}
              onChange={(e) => setForm(f => ({ ...f, difficultyLevel: e.target.value as DifficultyLevel }))}
            >
              <option value="">Select...</option>
              {Object.entries(DIFFICULTY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Chapters */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Chapters / Tags</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g., Trees, Graphs, Sorting (comma separated)"
              value={form.chapters}
              onChange={(e) => setForm(f => ({ ...f, chapters: e.target.value }))}
            />
          </div>

          {/* Topics */}
          {topics.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">Topics</label>
              <div className="flex flex-wrap gap-2">
                {topics.map(topic => (
                  <button
                    key={topic.id}
                    type="button"
                    className={`badge cursor-pointer transition-all ${
                      form.topicIds.includes(topic.id)
                        ? 'bg-brand-100 text-brand-700 ring-1 ring-brand-300 dark:bg-brand-900/50 dark:text-brand-300 dark:ring-brand-700'
                        : 'bg-surface-100 text-gray-600 hover:bg-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:hover:bg-surface-700'
                    }`}
                    onClick={() => setForm(f => ({
                      ...f,
                      topicIds: f.topicIds.includes(topic.id)
                        ? f.topicIds.filter(id => id !== topic.id)
                        : [...f.topicIds, topic.id],
                    }))}
                  >
                    {topic.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Important */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-surface-300 dark:border-surface-600 text-brand-600 dark:text-brand-400 focus:ring-brand-500"
              checked={form.isImportant}
              onChange={(e) => setForm(f => ({ ...f, isImportant: e.target.checked }))}
            />
            <span className="text-sm text-gray-700 dark:text-surface-300">Mark as important chapter material</span>
          </label>

          <ShimmerButton
            type="submit"
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <span className="flex items-center gap-2 justify-center">
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                {progress || 'Uploading...'}
              </span>
            ) : files.length > 1 ? (
              `Upload ${files.length} Files`
            ) : (
              'Upload Material'
            )}
          </ShimmerButton>
        </form>
      </div>
    </div>
  );
}
