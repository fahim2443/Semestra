'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import {
  Loader2, ChevronRight, ChevronLeft, Copy, Check,
  Download, RotateCcw, GraduationCap, PenTool, Sparkles,
  FileText, BookOpen, ClipboardList, Wand2, CheckCircle2,
  FileDown, Calendar, Languages,
} from 'lucide-react';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType,
} from 'docx';
import { saveAs } from 'file-saver';

/* ─── Types ──────────────────────────────────────────────────────── */

type Step = 'details' | 'questions' | 'generating' | 'result';

interface FormData {
  subject: string;
  topic: string;
  academicLevel: 'high_school' | 'undergraduate' | 'masters' | 'phd';
  wordCount: number;
  citationStyle: string;
  language: string;
  templateType: 'general' | 'academic_report' | 'custom';
  customSections: string;
  teacherInstructions: string;
  deadline: string;
}

interface QuestionData {
  questions: string[];
  answers: string[];
}

interface Result {
  raw: string;
  humanized: string;
  metadata: { wordCount: number; generatedAt: string; sections: string[] };
}

/* ─── Constants ──────────────────────────────────────────────────── */

const ACADEMIC_LEVELS = [
  { value: 'high_school', label: 'High School' },
  { value: 'undergraduate', label: 'Undergraduate' },
  { value: 'masters', label: 'Masters' },
  { value: 'phd', label: 'PhD' },
] as const;

const CITATION_STYLES = ['APA', 'MLA', 'Chicago', 'IEEE', 'Harvard'];

const TEMPLATES = [
  {
    value: 'general',
    label: 'General Academic',
    desc: 'Intro, Literature Review, Discussion, Conclusion',
    icon: BookOpen,
  },
  {
    value: 'academic_report',
    label: 'Technical Report',
    desc: 'Requirement Analysis, System Design, Implementation, Results',
    icon: ClipboardList,
  },
  {
    value: 'custom',
    label: 'Custom Sections',
    desc: 'Define your own section structure',
    icon: PenTool,
  },
] as const;

const STEP_CONFIG = [
  { key: 'details' as Step, label: 'Details', icon: FileText },
  { key: 'questions' as Step, label: 'Questions', icon: Sparkles },
  { key: 'generating' as Step, label: 'Generate', icon: Wand2 },
  { key: 'result' as Step, label: 'Result', icon: CheckCircle2 },
];

/* ─── Helpers ────────────────────────────────────────────────────── */

function markdownToPlainText(md: string): string {
  return md
    .replace(/^#{1,6}\s+(.+)$/gm, '\n$1\n')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n');
}

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function markdownToDocxParagraphs(md: string): Paragraph[] {
  const lines = md.split('\n');
  const paragraphs: Paragraph[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const h1Match = trimmed.match(/^#\s+(.+)$/);
    const h2Match = trimmed.match(/^##\s+(.+)$/);
    const h3Match = trimmed.match(/^###\s+(.+)$/);

    if (h1Match) {
      paragraphs.push(new Paragraph({
        heading: HeadingLevel.HEADING_1,
        children: parseInlineFormatting(h1Match[1]),
      }));
    } else if (h2Match) {
      paragraphs.push(new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: parseInlineFormatting(h2Match[1]),
      }));
    } else if (h3Match) {
      paragraphs.push(new Paragraph({
        heading: HeadingLevel.HEADING_3,
        children: parseInlineFormatting(h3Match[1]),
      }));
    } else {
      paragraphs.push(new Paragraph({
        children: parseInlineFormatting(trimmed),
        spacing: { after: 200 },
      }));
    }
  }

  return paragraphs;
}

function parseInlineFormatting(text: string): TextRun[] {
  const runs: TextRun[] = [];
  // Match **bold**, *italic*, or plain text segments
  const regex = /\*\*(.+?)\*\*|\*(.+?)\*|([^*]+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match[1]) {
      runs.push(new TextRun({ text: match[1], bold: true }));
    } else if (match[2]) {
      runs.push(new TextRun({ text: match[2], italics: true }));
    } else if (match[3]) {
      runs.push(new TextRun({ text: match[3] }));
    }
  }
  if (runs.length === 0) {
    runs.push(new TextRun({ text }));
  }
  return runs;
}

/* ─── Page Component ─────────────────────────────────────────────── */

export default function AssignmentPage() {
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState<Step>('details');
  const [form, setForm] = useState<FormData>({
    subject: '',
    topic: '',
    academicLevel: 'undergraduate',
    wordCount: 1200,
    citationStyle: 'APA',
    language: 'English',
    templateType: 'general',
    customSections: '',
    teacherInstructions: '',
    deadline: '',
  });
  const [questionData, setQuestionData] = useState<QuestionData>({ questions: [], answers: [] });
  const [result, setResult] = useState<Result | null>(null);
  const [viewMode, setViewMode] = useState<'humanized' | 'raw'>('humanized');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);

  const updateForm = useCallback((key: keyof FormData, value: any) => {
    setForm((p) => ({ ...p, [key]: value }));
  }, []);

  /* ── Step 1 → 2: Question Engine ─────────────────────────── */
  const handleNext = async () => {
    if (!form.subject.trim() || !form.topic.trim()) {
      setError('Subject and Topic are required.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.assignment.getQuestions(form.subject, form.topic, form.templateType);
      setQuestionData({ questions: res.questions, answers: new Array(res.questions.length).fill('') });
      setStep('questions');
    } catch (err: any) {
      setError(err.message || 'Failed to generate questions.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Step 2 → 3 → 4: Generate ───────────────────────────── */
  const handleGenerate = async () => {
    setError('');
    setLoading(true);
    setStep('generating');

    // Simulate phase updates
    setLoadingPhase('Building prompt...');
    const phaseTimer1 = setTimeout(() => setLoadingPhase('Generating content with AI...'), 3000);
    const phaseTimer2 = setTimeout(() => setLoadingPhase('Formatting structure...'), 15000);
    const phaseTimer3 = setTimeout(() => setLoadingPhase('Humanizing writing style...'), 30000);
    const phaseTimer4 = setTimeout(() => setLoadingPhase('Polishing final output...'), 45000);

    try {
      const qaText = questionData.questions
        .map((q, i) => (questionData.answers[i]?.trim() ? `Q: ${q}\nA: ${questionData.answers[i].trim()}` : ''))
        .filter(Boolean)
        .join('\n\n');

      const customSections = form.customSections
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.assignment.generate({
        subject: form.subject,
        topic: form.topic,
        academicLevel: form.academicLevel,
        wordCount: form.wordCount,
        citationStyle: form.citationStyle,
        language: form.language,
        templateType: form.templateType,
        customSections: customSections.length ? customSections : undefined,
        teacherInstructions: form.teacherInstructions,
        questionAnswers: qaText,
        deadline: form.deadline || undefined,
      });

      setResult(res);
      setStep('result');
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setError('Generation timed out. The AI models may be busy — please try again.');
      } else {
        setError(err.message || 'Generation failed. Please try again.');
      }
      setStep('questions');
    } finally {
      clearTimeout(phaseTimer1);
      clearTimeout(phaseTimer2);
      clearTimeout(phaseTimer3);
      clearTimeout(phaseTimer4);
      setLoading(false);
      setLoadingPhase('');
    }
  };

  /* ── Export handlers ─────────────────────────────────────── */
  const getText = () => (viewMode === 'raw' ? result?.raw : result?.humanized) || '';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(getText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportMarkdown = () => {
    downloadFile(getText(), `${form.topic.replace(/\s+/g, '_')}.md`, 'text/markdown');
  };

  const handleExportTxt = () => {
    downloadFile(markdownToPlainText(getText()), `${form.topic.replace(/\s+/g, '_')}.txt`, 'text/plain');
  };

  const handleExportDocx = async () => {
    const doc = new Document({
      sections: [{
        children: markdownToDocxParagraphs(getText()),
      }],
    });
    const blob = await Packer.toBlob(doc);
    saveAs(blob, `${form.topic.replace(/\s+/g, '_')}.docx`);
  };

  const handleReset = () => {
    setStep('details');
    setForm({
      subject: '', topic: '', academicLevel: 'undergraduate', wordCount: 1200,
      citationStyle: 'APA', language: 'English', templateType: 'general',
      customSections: '', teacherInstructions: '', deadline: '',
    });
    setQuestionData({ questions: [], answers: [] });
    setResult(null);
    setViewMode('humanized');
    setError('');
  };

  /* ── Auth Gate ───────────────────────────────────────────── */
  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="text-center py-20 space-y-3">
        <GraduationCap className="h-12 w-12 mx-auto text-surface-400" />
        <h2 className="text-xl font-semibold text-surface-800 dark:text-surface-200">Sign in Required</h2>
        <p className="text-surface-500">Please sign in to use the Assignment Generator.</p>
      </div>
    );
  }

  /* ── Shared input classes ────────────────────────────────── */
  const inputCls = 'w-full px-3 py-2 rounded-lg border border-surface-300 dark:border-surface-600 bg-white dark:bg-surface-800 text-surface-900 dark:text-surface-100 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none';
  const labelCls = 'block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-lg shadow-primary-500/20">
          <PenTool className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Assignment Generator</h1>
          <p className="text-sm text-surface-500">Input → Questions → Generate → Humanize → Export</p>
        </div>
      </div>

      {/* ── Progress Bar ────────────────────────────────────── */}
      <div className="flex items-center gap-1">
        {STEP_CONFIG.map((s, i) => {
          const stepIdx = STEP_CONFIG.findIndex((c) => c.key === step);
          const done = stepIdx > i;
          const active = stepIdx === i;
          const Icon = s.icon;
          return (
            <React.Fragment key={s.key}>
              {i > 0 && (
                <div className={`flex-1 h-0.5 transition-colors ${done || active ? 'bg-primary-500' : 'bg-surface-200 dark:bg-surface-700'}`} />
              )}
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    done ? 'bg-primary-500 text-white' : active ? 'bg-primary-500 text-white ring-4 ring-primary-500/20' : 'bg-surface-200 dark:bg-surface-700 text-surface-400'
                  }`}
                >
                  {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <span className={`hidden sm:inline text-xs font-medium ${done || active ? 'text-primary-600 dark:text-primary-400' : 'text-surface-400'}`}>
                  {s.label}
                </span>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
           STEP 1: Assignment Details (Question Engine input)
         ════════════════════════════════════════════════════════ */}
      {step === 'details' && (
        <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary-500" /> Assignment Details
          </h2>

          {/* Subject & Topic */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Subject *</label>
              <input type="text" placeholder="e.g. Software Engineering" value={form.subject} onChange={(e) => updateForm('subject', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Topic *</label>
              <input type="text" placeholder="e.g. AI in Healthcare Systems" value={form.topic} onChange={(e) => updateForm('topic', e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Template Selection */}
          <div>
            <label className={labelCls}>Assignment Template</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TEMPLATES.map((t) => {
                const TIcon = t.icon;
                const selected = form.templateType === t.value;
                return (
                  <button
                    key={t.value}
                    onClick={() => updateForm('templateType', t.value)}
                    className={`text-left p-3 rounded-lg border-2 transition-all ${
                      selected
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                        : 'border-surface-200 dark:border-surface-700 hover:border-surface-300 dark:hover:border-surface-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <TIcon className={`h-4 w-4 ${selected ? 'text-primary-500' : 'text-surface-400'}`} />
                      <span className={`text-sm font-medium ${selected ? 'text-primary-700 dark:text-primary-300' : 'text-surface-700 dark:text-surface-300'}`}>{t.label}</span>
                    </div>
                    <p className="text-xs text-surface-500">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom sections (only when custom template) */}
          {form.templateType === 'custom' && (
            <div>
              <label className={labelCls}>Custom Sections <span className="text-surface-400 font-normal">(comma separated)</span></label>
              <input type="text" placeholder="e.g. Abstract, Introduction, Methodology, Analysis, Conclusion" value={form.customSections} onChange={(e) => updateForm('customSections', e.target.value)} className={inputCls} />
            </div>
          )}

          {/* Level, Word Count, Citation, Language */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>
                <GraduationCap className="inline h-3.5 w-3.5 mr-1" />Level
              </label>
              <select value={form.academicLevel} onChange={(e) => updateForm('academicLevel', e.target.value)} className={inputCls}>
                {ACADEMIC_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Words ({form.wordCount})</label>
              <input type="range" min={200} max={5000} step={100} value={form.wordCount} onChange={(e) => updateForm('wordCount', parseInt(e.target.value))} className="w-full accent-primary-500 mt-2" />
            </div>
            <div>
              <label className={labelCls}>Citation Style</label>
              <select value={form.citationStyle} onChange={(e) => updateForm('citationStyle', e.target.value)} className={inputCls}>
                {CITATION_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>
                <Languages className="inline h-3.5 w-3.5 mr-1" />Language
              </label>
              <input type="text" value={form.language} onChange={(e) => updateForm('language', e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Deadline */}
          <div>
            <label className={labelCls}>
              <Calendar className="inline h-3.5 w-3.5 mr-1" />Deadline <span className="text-surface-400 font-normal">(optional)</span>
            </label>
            <input type="text" placeholder="e.g. March 15, 2026" value={form.deadline} onChange={(e) => updateForm('deadline', e.target.value)} className={inputCls} />
          </div>

          {/* Teacher instructions */}
          <div>
            <label className={labelCls}>
              Teacher&apos;s Format / Instructions <span className="text-surface-400 font-normal">(paste here)</span>
            </label>
            <textarea
              rows={4}
              placeholder="Paste your teacher's assignment format, grading rubric, or specific instructions here..."
              value={form.teacherInstructions}
              onChange={(e) => updateForm('teacherInstructions', e.target.value)}
              className={inputCls + ' resize-none'}
            />
          </div>

          {/* Next button */}
          <button
            onClick={handleNext}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-lg transition-colors text-sm"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Generating Questions...' : 'Next: Answer AI Questions'}
            {!loading && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
           STEP 2: Question Engine (AI asks clarifying questions)
         ════════════════════════════════════════════════════════ */}
      {step === 'questions' && (
        <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary-500" /> Answer These to Improve Quality
            </h2>
            <p className="text-sm text-surface-500 mt-1">The more detail you provide, the better the output. You can skip any question.</p>
          </div>

          <div className="space-y-4">
            {questionData.questions.map((q, idx) => (
              <div key={idx} className="bg-surface-50 dark:bg-surface-800/50 rounded-lg p-4">
                <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-2">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 text-xs font-bold mr-2">{idx + 1}</span>
                  {q}
                </label>
                <textarea
                  rows={2}
                  value={questionData.answers[idx] || ''}
                  onChange={(e) => {
                    const updated = [...questionData.answers];
                    updated[idx] = e.target.value;
                    setQuestionData((p) => ({ ...p, answers: updated }));
                  }}
                  className={inputCls + ' resize-none'}
                  placeholder="Your answer (optional)..."
                />
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep('details')}
              className="flex items-center gap-2 bg-surface-100 dark:bg-surface-800 hover:bg-surface-200 dark:hover:bg-surface-700 text-surface-700 dark:text-surface-300 font-medium py-2.5 px-4 rounded-lg transition-colors text-sm"
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-medium py-2.5 px-4 rounded-lg transition-colors text-sm"
            >
              <Wand2 className="h-4 w-4" /> Generate Assignment
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
           STEP 3: Generating (animated loading)
         ════════════════════════════════════════════════════════ */}
      {step === 'generating' && (
        <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-12 text-center space-y-6">
          <div className="relative mx-auto w-16 h-16">
            <Loader2 className="h-16 w-16 animate-spin text-primary-500" />
            <Wand2 className="h-6 w-6 text-primary-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200">Creating Your Assignment</h2>
            <p className="text-sm text-primary-600 dark:text-primary-400 mt-2 font-medium">{loadingPhase}</p>
          </div>
          <div className="max-w-xs mx-auto space-y-2">
            {['Prompt Builder', 'LLM Generation', 'Structure Formatter', 'Humanization Layer'].map((phase, i) => (
              <div key={phase} className="flex items-center gap-2 text-xs text-surface-500">
                <div className={`w-2 h-2 rounded-full ${
                  loadingPhase.includes('Building') && i === 0 ? 'bg-primary-500 animate-pulse'
                    : loadingPhase.includes('Generating') && i === 1 ? 'bg-primary-500 animate-pulse'
                    : loadingPhase.includes('Formatting') && i === 2 ? 'bg-primary-500 animate-pulse'
                    : loadingPhase.includes('Humanizing') || loadingPhase.includes('Polishing') ? (i <= 3 ? 'bg-primary-500' : 'bg-surface-300') + (i === 3 ? ' animate-pulse' : '')
                    : 'bg-surface-300 dark:bg-surface-600'
                }`} />
                {phase}
              </div>
            ))}
          </div>
          <p className="text-xs text-surface-400">This takes 30–90 seconds depending on length.</p>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
           STEP 4: Result + Export
         ════════════════════════════════════════════════════════ */}
      {step === 'result' && result && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-3 flex flex-wrap items-center gap-2">
            {/* View toggle */}
            <div className="inline-flex rounded-lg border border-surface-200 dark:border-surface-700 overflow-hidden text-sm">
              <button
                onClick={() => setViewMode('humanized')}
                className={`px-3 py-1.5 font-medium transition-colors ${viewMode === 'humanized' ? 'bg-primary-500 text-white' : 'bg-white dark:bg-surface-800 text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700'}`}
              >
                Humanized
              </button>
              <button
                onClick={() => setViewMode('raw')}
                className={`px-3 py-1.5 font-medium transition-colors ${viewMode === 'raw' ? 'bg-primary-500 text-white' : 'bg-white dark:bg-surface-800 text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700'}`}
              >
                Raw
              </button>
            </div>

            <div className="h-6 w-px bg-surface-200 dark:bg-surface-700 hidden sm:block" />

            {/* Copy */}
            <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors">
              {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>

            {/* Export dropdown-like buttons */}
            <div className="flex items-center gap-1">
              <button onClick={handleExportMarkdown} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors">
                <FileDown className="h-3.5 w-3.5" /> .md
              </button>
              <button onClick={handleExportTxt} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors">
                <FileDown className="h-3.5 w-3.5" /> .txt
              </button>
              <button onClick={handleExportDocx} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors">
                <FileDown className="h-3.5 w-3.5" /> .doc
              </button>
            </div>

            <div className="h-6 w-px bg-surface-200 dark:bg-surface-700 hidden sm:block" />

            {/* New */}
            <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors">
              <RotateCcw className="h-4 w-4" /> New
            </button>

            <span className="ml-auto text-xs text-surface-400 hidden sm:inline">
              ~{result.metadata.wordCount} words
            </span>
          </div>

          {/* Section outline */}
          {result.metadata.sections.length > 0 && (
            <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
              <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Sections</h3>
              <div className="flex flex-wrap gap-2">
                {result.metadata.sections.map((s, i) => (
                  <span key={i} className="text-xs px-2 py-1 rounded-md bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 font-medium">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Content */}
          <div ref={contentRef} className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-6 sm:p-8">
            <div className="prose dark:prose-invert prose-sm sm:prose-base max-w-none whitespace-pre-wrap text-surface-800 dark:text-surface-200 leading-relaxed">
              {viewMode === 'raw' ? result.raw : result.humanized}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}