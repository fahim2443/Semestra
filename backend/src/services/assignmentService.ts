/* ─── OpenRouter API — free models with automatic fallback ────────── */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

// Ordered by quality for academic writing / humanization
const FREE_MODELS = [
  'google/gemma-3-27b-it:free',           // 131K ctx, solid writing
  'nvidia/nemotron-3-nano-30b-a3b:free',   // 256K ctx, good quality
  'stepfun/step-3.5-flash:free',           // 256K ctx, fast
  'mistralai/mistral-small-3.1-24b-instruct:free', // 128K ctx
  'meta-llama/llama-3.3-70b-instruct:free',        // 128K ctx, strong
  'qwen/qwen3-4b:free',                   // 40K ctx, fallback
];

function getApiKey(): string {
  return process.env.OPENROUTER_API_KEY || '';
}

async function chat(prompt: string, maxTokens = 8192, temperature = 0.7): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('API_KEY_INVALID: OPENROUTER_API_KEY is not set.');

  let lastError = '';

  for (const model of FREE_MODELS) {
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://semestra.app',
          'X-Title': 'Semestra Assignment AI',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
          temperature,
        }),
      });

      if (res.status === 429) {
        lastError = `${model} rate-limited`;
        continue; // try next model
      }

      if (res.status === 401 || res.status === 403) {
        throw new Error('API_KEY_INVALID: OpenRouter API key is invalid or unauthorized.');
      }

      if (!res.ok) {
        lastError = `${model} returned ${res.status}`;
        continue; // try next model
      }

      const data: any = await res.json();

      // OpenRouter may return 200 but with an error object inside
      if (data.error) {
        lastError = `${model}: ${data.error.message || JSON.stringify(data.error)}`;
        console.log(`[AssignmentAI] ${model} returned error in body: ${lastError}`);
        continue;
      }

      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        lastError = `${model} returned empty`;
        continue;
      }

      console.log(`[AssignmentAI] Used model: ${model}`);
      return text;
    } catch (err: any) {
      if (err.message?.startsWith('API_KEY_INVALID')) throw err;
      lastError = err.message;
      continue;
    }
  }

  throw new Error(`QUOTA_EXCEEDED: All free models are rate-limited. Last error: ${lastError}. Please try again in a minute.`);
}

/* ─── Types ──────────────────────────────────────────────────────── */

export interface AssignmentInput {
  subject: string;
  topic: string;
  academicLevel: 'high_school' | 'undergraduate' | 'masters' | 'phd';
  wordCount: number;
  citationStyle: string;
  language: string;
  templateType: 'general' | 'academic_report' | 'custom';
  customSections?: string[];
  teacherInstructions: string;
  questionAnswers: string;
  deadline?: string;
}

export interface AssignmentResult {
  raw: string;
  humanized: string;
  metadata: {
    wordCount: number;
    generatedAt: string;
    sections: string[];
  };
}

/* ─── Built-in Templates ─────────────────────────────────────────── */

const ACADEMIC_REPORT_TEMPLATE = `
STRICT ACADEMIC WRITING FORMAT — follow these rules exactly:

SECTIONS (in order):
1. Title Page — include title, student name placeholder, course, date
2. Requirement Analysis — Analyze requirements. Start from functional to non-functional requirements. Use use-case diagram descriptions. Do NOT include design or implementation here.
3. System Design — Design classes using class diagrams / class tables. Show system architecture with figure descriptions. Use flowcharts, ER graphs where relevant. Do NOT include any code here.
4. Implementation — Describe how each functionality from the Requirements section is implemented, then show relevant code snippets with explanations. Never paste code without description.
5. Results — Introduce hardware/software environment first. Describe each figure and reference it properly (e.g., "as shown in Figure 5.1"). Never list figures without explanation.
6. Conclusion
7. References

WRITING STYLE RULES:
- Use long, detailed paragraphs — NEVER use bullet points or short paragraphs
- Use objective tone — NEVER use "I" or "we"
- Position figures/tables carefully with proper sizing descriptions
- Do not leave large blank areas
- Back every claim with citations or references
- Be clear, precise, and evidence-based — no fluff
- Formal academic structure throughout
`;

const GENERAL_TEMPLATE = `
SECTIONS (in order):
1. Title Page
2. Abstract (if word count > 800)
3. Introduction
4. Literature Review
5. Main Body / Discussion
6. Conclusion
7. References

WRITING STYLE:
- Use formal academic tone
- Write in long paragraphs, avoid bullet points
- Use objective voice (avoid "I", "we")
- Support claims with citations
- Clear and precise language
`;

/* ─── Step 1: Content Generation Prompt ───────────────────────────── */

function buildPrompt(input: AssignmentInput): string {
  let templateBlock: string;
  if (input.templateType === 'academic_report') {
    templateBlock = ACADEMIC_REPORT_TEMPLATE;
  } else if (input.templateType === 'custom' && input.customSections?.length) {
    templateBlock = `SECTIONS (in order):\n${input.customSections.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
  } else {
    templateBlock = GENERAL_TEMPLATE;
  }

  const parts: string[] = [
    `You are an expert academic writer. Write a complete, well-researched assignment.`,
    ``,
    `Topic: ${input.topic}`,
    `Subject: ${input.subject}`,
    `Word count: approximately ${input.wordCount} words`,
    `Academic level: ${input.academicLevel.replace('_', ' ')}`,
    `Citation style: ${input.citationStyle}`,
    `Language: ${input.language}`,
    ``,
    `─── STRUCTURE & FORMAT ───`,
    templateBlock,
  ];

  if (input.teacherInstructions.trim()) {
    parts.push(``, `─── TEACHER'S SPECIFIC INSTRUCTIONS ───`, input.teacherInstructions);
  }

  if (input.questionAnswers.trim()) {
    parts.push(``, `─── ADDITIONAL CONTEXT FROM STUDENT ───`, input.questionAnswers);
  }

  if (input.deadline) {
    parts.push(``, `Deadline context: ${input.deadline}`);
  }

  parts.push(
    ``,
    `RULES:`,
    `1. Use markdown ## for major headings and ### for subsections.`,
    `2. Write in long, flowing paragraphs. NEVER use bullet points or numbered lists in the body.`,
    `3. Use objective academic tone. Avoid "I" and "we".`,
    `4. Every section must have at least 2 substantial paragraphs.`,
    `5. Include proper in-text citations in ${input.citationStyle} format.`,
    `6. References must be realistic and properly formatted at the end.`,
    `7. Reference figures properly (e.g., "as shown in Figure 2.1").`,
    `8. Write in ${input.language}. Target exactly ${input.wordCount} words.`,
    ``,
    `Begin the full assignment now:`
  );

  return parts.join('\n');
}

/* ─── Step 2: Deep Humanization ───────────────────────────────────── */
/*
 * Based on reverse-engineering what actually passes AI detectors (QuillBot,
 * GPTZero, Turnitin). The technique is NOT about being more creative —
 * it's about close paraphrasing with specific word-level changes that
 * break the statistical token patterns detectors look for.
 *
 * Key findings from analyzing humanizeai.pro output:
 * 1. Close paraphrase — same structure, swap words at key positions
 * 2. Use SIMPLER, more common words (not fancier ones)
 * 3. Be WORDIER — humans are less concise than AI
 * 4. REPEAT common words — humans reuse "research", "approach", etc.
 * 5. Remove AI fingerprints — parenthetical abbreviations like (AI), (ML)
 * 6. Lower information density — spread meaning across more words
 */

// AI-typical words → simpler human alternatives (rule-based post-processing)
const WORD_REPLACEMENTS: [RegExp, string][] = [
  // Verbs
  [/\butilizes?\b/gi, 'uses'],
  [/\butilized\b/gi, 'used'],
  [/\butilizing\b/gi, 'using'],
  [/\bfacilitates?\b/gi, 'helps'],
  [/\bfacilitated\b/gi, 'helped'],
  [/\bfacilitating\b/gi, 'helping'],
  [/\bleverages?\b/gi, 'uses'],
  [/\bleveraged\b/gi, 'used'],
  [/\bleveraging\b/gi, 'using'],
  [/\boptimizes?\b/gi, 'improves'],
  [/\boptimized\b/gi, 'improved'],
  [/\boptimizing\b/gi, 'improving'],
  [/\bstreamlines?\b/gi, 'simplifies'],
  [/\bstreamlined\b/gi, 'simplified'],
  [/\bstreamlining\b/gi, 'simplifying'],
  [/\bfosters?\b/gi, 'supports'],
  [/\bfostered\b/gi, 'supported'],
  [/\bfostering\b/gi, 'supporting'],
  [/\bdelves?\b/gi, 'looks'],
  [/\bdelved\b/gi, 'looked'],
  [/\bdelving\b/gi, 'looking'],
  [/\bencompasses\b/gi, 'includes'],
  [/\bencompassed\b/gi, 'included'],
  [/\bencompassing\b/gi, 'including'],
  // Adjectives/Nouns
  [/\bpivotal\b/gi, 'important'],
  [/\bcrucial\b/gi, 'important'],
  [/\bcomprehensive\b/gi, 'complete'],
  [/\brobust\b/gi, 'strong'],
  [/\bmultifaceted\b/gi, 'complex'],
  [/\bparadigm\b/gi, 'model'],
  [/\blandscape\b/gi, 'field'],
  [/\bintricate\b/gi, 'complex'],
  [/\bseamlessly\b/gi, 'smoothly'],
  [/\bseamless\b/gi, 'smooth'],
  [/\bplethora of\b/gi, 'range of'],
  [/\bmyriad of\b/gi, 'many'],
  [/\bmyriad\b/gi, 'many'],
  // Phrases
  [/\bin the realm of\b/gi, 'in'],
  [/\bit is worth noting that\b/gi, 'notably,'],
  [/\bit is important to note that\b/gi, 'notably,'],
  [/\bit should be noted that\b/gi, 'notably,'],
  [/\bplays a (?:vital|crucial|key|important) role\b/gi, 'is important'],
  [/\bin today's world\b/gi, 'currently'],
  [/\bin today's (?:rapidly )?(?:evolving|changing) (?:world|landscape)\b/gi, 'now'],
  [/\ba paradigm shift\b/gi, 'a major change'],
  [/\bthe convergence of\b/gi, 'the combination of'],
  [/\ba substantial body of\b/gi, 'considerable'],
  [/\ba growing body of\b/gi, 'increasing'],
];

// Remove parenthetical abbreviations like (AI), (ML), (NLP), etc.
function removeParentheticalAbbreviations(text: string): string {
  return text.replace(/\s*\([A-Z]{2,6}\)/g, '');
}

// Apply rule-based word substitutions
function applyWordReplacements(text: string): string {
  let result = text;
  for (const [pattern, replacement] of WORD_REPLACEMENTS) {
    result = result.replace(pattern, replacement as any);
  }
  return result;
}

function buildHumanizePrompt(content: string, input: AssignmentInput): string {
  return `You are a university student paraphrasing an academic text in your own words. You must rewrite it so that AI detection tools (QuillBot, GPTZero, Turnitin) score it as 0% AI.

YOUR TECHNIQUE — close paraphrase with word-level changes:

═══ WORD SUBSTITUTION (MOST IMPORTANT) ═══
For EVERY sentence, change 3-5 words to different words with the same meaning. Prefer:
- SIMPLER words over fancy ones: "happen" not "occur", "show" not "demonstrate", "use" not "utilize", "help" not "facilitate", "change" not "transform", "start" not "commence", "get" not "obtain", "give" not "provide", "need" not "necessitate", "about" not "regarding"
- COMMON collocations over unusual ones: "do research" not "conduct research", "find out" not "ascertain", "look into" not "investigate"
- DIFFERENT verbs: if the original says "established", use "provided" or "set up". If it says "evolved", use "shifted" or "moved". If it says "gained momentum", use "picked up" or "grew".

═══ MAKE IT WORDIER (NOT MORE CONCISE) ═══
- Humans are LESS concise than AI. Expand compressed phrases into longer ones.
- "studies demonstrate efficiency gains" → "research has now been conducted on the efficiency benefits"
- "by analyzing sensor data to forecast failures" → "through data analysis on sensor data to predict failures"
- Add connecting phrases humans naturally use: "and this", "which is to say", "in other words", "that is"

═══ REPEAT WORDS (HUMANS DO THIS) ═══
- AI uses varied vocabulary and avoids repetition. Humans DON'T.
- It is OK to use "research" 4 times in one paragraph. It is OK to repeat "approach" or "system" multiple times. This is natural for student writing.
- Do NOT search for synonyms just to avoid repeating a word. Use the same common word again.

═══ REMOVE AI FINGERPRINTS ═══
- Remove ALL parenthetical abbreviations: "(AI)", "(ML)", "(NLP)", "(IoT)" — just use the full term or the abbreviation alone after first use
- Remove these AI-only transition words: "Furthermore", "Moreover", "Additionally", "Consequently", "Nevertheless", "Henceforth"
- Replace with simpler transitions: "Also", "And", "But", "Still", "On top of that", "Besides this", or just start the sentence without a transition
- Remove "It is worth noting", "It is important to note", "It should be noted" — just state the fact directly

═══ SENTENCE STRUCTURE ═══
- Keep the SAME general sentence structure but change specific words within it
- Occasionally split one long sentence into two shorter ones
- Occasionally join two short sentences with "and" or "which"
- Some sentences can be slightly awkward or wordy — this is natural for student writing

═══ ABSOLUTE RULES ═══
- Keep ALL factual content, data points, citations, and references intact
- Keep ALL markdown headings (##, ###) and section structure exactly as they are
- Stay within 10% of the original word count (it's OK to be slightly LONGER)
- Maintain ${input.language} throughout
- Keep objective tone (avoid "I"/"we")

EXAMPLE OF CORRECT TRANSFORMATION:
Original: "Scholarly discourse on AI in automation has evolved from theoretical explorations of intelligent agents to empirical studies of deployed systems."
Correct: "The academic discourse on AI in automation has shifted from purely theoretical research on intelligent agents to empirical research on existing intelligent agents."

Original: "A substantial body of research now documents the efficiency gains."
Correct: "Considerable research has now been conducted on the efficiency benefits."

Notice: same ideas, same structure, just different common words at key positions. Wordier, not more concise. Words like "research" repeated.

TEXT TO REWRITE:
${content}

REWRITTEN VERSION:`;
}

/* ─── Rule-based post-processing ──────────────────────────────────── */

function postProcessHumanize(text: string): string {
  let result = text;
  // Remove parenthetical abbreviations the LLM might have kept
  result = removeParentheticalAbbreviations(result);
  // Apply word-level replacements for any AI-typical words that survived
  result = applyWordReplacements(result);
  // Clean up any double spaces introduced by replacements
  result = result.replace(/  +/g, ' ');
  return result;
}

/* ─── Full Pipeline (2-pass: generate + humanize) ─────────────────── */

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function generateAssignment(input: AssignmentInput): Promise<AssignmentResult> {
  // Pass 1: Generate content
  console.log('[AssignmentAI] Pass 1: Generating content...');
  const prompt = buildPrompt(input);
  const raw = await chat(prompt, 8192);
  console.log(`[AssignmentAI] Pass 1 done (${raw.length} chars)`);

  // Brief pause to avoid rate-limit between calls
  await delay(2000);

  // Pass 2: Deep humanization to bypass AI detectors
  console.log('[AssignmentAI] Pass 2: Humanizing (anti-detection)...');
  const humanizePrompt = buildHumanizePrompt(raw, input);
  const humanizedRaw = await chat(humanizePrompt, 8192, 0.9); // Higher temp = less predictable tokens
  console.log(`[AssignmentAI] Pass 2 done (${humanizedRaw.length} chars)`);

  // Pass 3: Rule-based post-processing to catch remaining AI fingerprints
  console.log('[AssignmentAI] Pass 3: Post-processing (word replacements)...');
  const humanized = postProcessHumanize(humanizedRaw);
  console.log(`[AssignmentAI] Pass 3 done (${humanized.length} chars)`);

  // Extract section headings from humanized content
  const sectionMatches = humanized.match(/^#{1,3}\s+.+$/gm) || [];
  const sections = sectionMatches.map((s) => s.replace(/^#+\s+/, ''));

  const wordCount = humanized.split(/\s+/).filter(Boolean).length;

  return {
    raw,
    humanized,
    metadata: {
      wordCount,
      generatedAt: new Date().toISOString(),
      sections,
    },
  };
}

/* ─── Question Engine ─────────────────────────────────────────────── */

export async function generateQuestions(
  subject: string,
  topic: string,
  templateType: string
): Promise<string[]> {
  const contextHint =
    templateType === 'academic_report'
      ? 'This is a technical/engineering report with sections: Requirement Analysis, System Design, Implementation, Results.'
      : 'This is a general academic assignment.';

  const prompt = `You are an academic assignment assistant. A student needs to write an assignment:

Subject: ${subject}
Topic: ${topic}
Context: ${contextHint}

Generate exactly 5 specific questions you need answered to write the best assignment. Focus on:
- What specific angle, thesis, or problem statement to address
- Key theories, frameworks, tools, or technologies to include
- Specific case studies, examples, or data to reference
- Any particular arguments or positions to defend
- Scope limitations or specific areas to focus on

Return ONLY a JSON array of 5 question strings. No other text.
Example: ["Question 1?", "Question 2?", "Question 3?", "Question 4?", "Question 5?"]`;

  const text = await chat(prompt, 1024);

  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fall through
    }
  }

  return [
    `What specific angle or thesis should this ${subject} assignment explore?`,
    'Are there particular theories, frameworks, or technologies to include?',
    'Should specific case studies or real-world examples be referenced?',
    'What key arguments or positions should be defended?',
    'Are there scope limitations or specific areas to focus on?',
  ];
}