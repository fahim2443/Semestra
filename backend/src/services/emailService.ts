import nodemailer from 'nodemailer';
import { config } from '../config';
import prisma from '../config/database';

type OtpPurpose = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export const emailService = {
  async sendOtp(userId: string, email: string, purpose: OtpPurpose): Promise<string> {
    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate previous OTPs for same purpose
    await prisma.otpCode.updateMany({
      where: { userId, purpose, used: false },
      data: { used: true },
    });

    await prisma.otpCode.create({
      data: { userId, code, purpose, expiresAt },
    });

    const subject = purpose === 'EMAIL_VERIFICATION'
      ? 'Semestra - Verify Your Email'
      : 'Semestra - Reset Your Password';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
        <h2 style="color: #1a1a2e; margin-bottom: 8px;">Semestra</h2>
        <p style="color: #555; font-size: 15px;">Your verification code is:</p>
        <div style="background: #f0f4ff; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
          <span style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #1a1a2e;">${code}</span>
        </div>
        <p style="color: #888; font-size: 13px;">This code expires in 10 minutes. Do not share it with anyone.</p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: config.smtp.from,
        to: email,
        subject,
        html,
      });
    } catch (error) {
      console.error('Email send failed:', error);
      // In development, log the OTP to console
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[DEV] OTP for ${email}: ${code}`);
      }
    }

    return code;
  },

  async verifyOtp(userId: string, code: string, purpose: OtpPurpose): Promise<boolean> {
    const otp = await prisma.otpCode.findFirst({
      where: {
        userId,
        code,
        purpose,
        used: false,
        expiresAt: { gt: new Date() },
      },
    });

    if (!otp) return false;

    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { used: true },
    });

    return true;
  },
};
