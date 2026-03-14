import { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler';
import {
  generateAssignment,
  generateQuestions,
  AssignmentInput,
} from '../services/assignmentService';

export const assignmentController = {
  /**
   * POST /api/assignment/questions
   * Body: { subject, topic, templateType }
   * Returns AI-generated clarifying questions based on context
   */
  async getQuestions(req: Request, res: Response): Promise<void> {
    const { subject, topic, templateType } = req.body;

    if (!subject || !topic) {
      throw new AppError('subject and topic are required', 400);
    }

    try {
      const questions = await generateQuestions(
        subject,
        topic,
        templateType || 'general'
      );
      res.json({ questions });
    } catch (error: any) {
      if (error.message?.startsWith('QUOTA_EXCEEDED')) {
        throw new AppError('AI service quota exceeded. Please try again later or check your API plan.', 429);
      }
      if (error.message?.startsWith('API_KEY_INVALID')) {
        throw new AppError('AI service configuration error. Please contact the administrator.', 503);
      }
      throw error;
    }
  },

  /**
   * POST /api/assignment/generate
   * Full pipeline: Prompt Builder → LLM → Formatter → Humanizer
   */
  async generate(req: Request, res: Response): Promise<void> {
    const {
      subject,
      topic,
      academicLevel,
      wordCount,
      citationStyle,
      language,
      templateType,
      customSections,
      teacherInstructions,
      questionAnswers,
      deadline,
    } = req.body;

    if (!subject || !topic) {
      throw new AppError('subject and topic are required', 400);
    }

    const input: AssignmentInput = {
      subject,
      topic,
      academicLevel: academicLevel || 'undergraduate',
      wordCount: Math.min(Math.max(parseInt(wordCount) || 1000, 200), 5000),
      citationStyle: citationStyle || 'APA',
      language: language || 'English',
      templateType: templateType || 'general',
      customSections: customSections || undefined,
      teacherInstructions: teacherInstructions || '',
      questionAnswers: questionAnswers || '',
      deadline: deadline || undefined,
    };

    try {
      const result = await generateAssignment(input);
      res.json(result);
    } catch (error: any) {
      if (error.message?.startsWith('QUOTA_EXCEEDED')) {
        throw new AppError('AI service quota exceeded. Please try again later or check your API plan.', 429);
      }
      if (error.message?.startsWith('API_KEY_INVALID')) {
        throw new AppError('AI service configuration error. Please contact the administrator.', 503);
      }
      throw error;
    }
  },
};