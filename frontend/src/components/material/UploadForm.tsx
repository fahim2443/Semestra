'use client';

import { useState, useRef } from 'react';
import { api } from '@/lib/api';
import { MaterialType, ExamType, DifficultyLevel, MATERIAL_TYPE_LABELS, EXAM_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types';
import { Upload, X, FileText } from 'lucide-react';

interface UploadFormProps {
  subjectId: string;
  topics: { id: string; name: string }[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function UploadForm({ subjectId, topics, onSuccess, onClose }: UploadFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !form.title || !form.materialType) {
      setError('Please fill in all required fields and select a file');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', form.title);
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
      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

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

          {/* File Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-surface-300 mb-1.5">File *</label>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary w-full justify-start gap-2"
            >
              {selectedFile ? (
                <>
                  <FileText className="h-4 w-4 text-brand-500 dark:text-brand-400" />
                  <span className="truncate">{selectedFile.name}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Choose file
                </>
              )}
            </button>
          </div>

          {/* Title */}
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

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? 'Uploading...' : 'Upload Material'}
          </button>
        </form>
      </div>
    </div>
  );
}
