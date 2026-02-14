import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import prisma from '../config/database';
import { emailService } from '../services/emailService';
import { AppError } from '../middleware/errorHandler';

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const { email, password, displayName } = req.body;

    if (!email || !password || !displayName) {
      throw new AppError('Email, password, and display name are required', 400);
    }

    // Extract domain from email
    const domain = email.split('@')[1]?.toLowerCase();
    if (!domain) {
      throw new AppError('Invalid email format', 400);
    }

    // Find university by email domain
    const university = await prisma.university.findUnique({
      where: { emailDomain: domain },
    });

    if (!university) {
      throw new AppError('No university registered for this email domain. Contact your university admin.', 400);
    }

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        displayName,
        universityId: university.id,
      },
    });

    // Send OTP for email verification
    await emailService.sendOtp(user.id, user.email, 'EMAIL_VERIFICATION');

    res.status(201).json({
      message: 'Account created. Please verify your email with the OTP sent.',
      userId: user.id,
    });
  },

  async login(req: Request, res: Response): Promise<void> {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { university: { select: { id: true, name: true, slug: true } } },
    });

    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        universityId: user.universityId,
        role: user.role,
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn } as jwt.SignOptions
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        isVerified: user.isVerified,
        isVerifiedUploader: user.isVerifiedUploader,
        contributionScore: user.contributionScore,
        university: user.university,
      },
    });
  },

  async verifyEmail(req: Request, res: Response): Promise<void> {
    const { userId, code } = req.body;

    if (!userId || !code) {
      throw new AppError('userId and OTP code are required', 400);
    }

    const isValid = await emailService.verifyOtp(userId, code, 'EMAIL_VERIFICATION');
    if (!isValid) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isVerified: true },
    });

    res.json({ message: 'Email verified successfully' });
  },

  async resendOtp(req: Request, res: Response): Promise<void> {
    const { email } = req.body;

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      // Don't reveal if user exists
      res.json({ message: 'If the email exists, an OTP has been sent.' });
      return;
    }

    await emailService.sendOtp(user.id, user.email, 'EMAIL_VERIFICATION');
    res.json({ message: 'If the email exists, an OTP has been sent.' });
  },

  async getProfile(req: Request, res: Response): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isVerified: true,
        isVerifiedUploader: true,
        contributionScore: true,
        avatarUrl: true,
        createdAt: true,
        university: {
          select: { id: true, name: true, slug: true },
        },
        _count: {
          select: {
            materials: { where: { isDeleted: false } },
            upvotes: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.json(user);
  },
};
