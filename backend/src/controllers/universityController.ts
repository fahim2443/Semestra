import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { activityService } from '../services/activityService';
import { isTransientDbError, withDbRetry } from '../utils/dbRetry';

const REQUIRED_DELETE_VOTES = 5;
const MAX_UNIVERSITIES = 6; // Maximum university groups allowed on the platform

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

export const universityController = {
  /** GET /api/universities/predefined — List all predefined universities for dropdown */
  async listPredefined(_req: Request, res: Response): Promise<void> {
    const predefined = await prisma.predefinedUniversity.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, emailDomain: true, country: true },
    });
    res.json(predefined);
  },

  /** GET /api/universities/group-stats — Public stats on group creation slots */
  async groupStats(_req: Request, res: Response): Promise<void> {
    const currentCount = await prisma.university.count();
    res.json({
      currentCount,
      maxCount: MAX_UNIVERSITIES,
      slotsRemaining: Math.max(0, MAX_UNIVERSITIES - currentCount),
      isFull: currentCount >= MAX_UNIVERSITIES,
    });
  },

  async create(req: Request, res: Response): Promise<void> {
    const { name, slug, emailDomain, viewAccess, description, logoUrl } = req.body;

    if (!name || !slug || !emailDomain) {
      throw new AppError('Name, slug, and emailDomain are required', 400);
    }

    const university = await prisma.university.create({
      data: {
        name,
        slug: slug.toLowerCase(),
        emailDomain: emailDomain.toLowerCase(),
        viewAccess: viewAccess || 'UNIVERSITY_ONLY',
        description,
        logoUrl,
      },
    });

    res.status(201).json(university);
  },

  async list(_req: Request, res: Response): Promise<void> {
    const universities = await prisma.$queryRaw<Array<{
      id: string;
      name: string;
      slug: string;
      emailDomain: string;
      viewAccess: string;
      logoUrl: string | null;
      description: string | null;
      majorCount: bigint;
      userCount: bigint;
    }>>`
      SELECT
        u."id",
        u."name",
        u."slug",
        u."emailDomain",
        u."viewAccess"::text AS "viewAccess",
        u."logoUrl",
        u."description",
        COALESCE(m.cnt, 0)::bigint AS "majorCount",
        COALESCE(usr.cnt, 0)::bigint AS "userCount"
      FROM "University" u
      LEFT JOIN (
        SELECT "universityId", COUNT(*)::bigint AS cnt
        FROM "Major"
        GROUP BY "universityId"
      ) m ON m."universityId" = u."id"
      LEFT JOIN (
        SELECT "universityId", COUNT(*)::bigint AS cnt
        FROM "User"
        WHERE "universityId" IS NOT NULL
        GROUP BY "universityId"
      ) usr ON usr."universityId" = u."id"
      ORDER BY u."name" ASC
    `;

    res.json(
      universities.map((u) => ({
        id: u.id,
        name: u.name,
        slug: u.slug,
        emailDomain: u.emailDomain,
        viewAccess: u.viewAccess,
        logoUrl: u.logoUrl,
        description: u.description,
        _count: {
          majors: Number(u.majorCount),
          users: Number(u.userCount),
        },
      }))
    );
  },

  async getBySlug(req: Request, res: Response): Promise<void> {
    const slug = getStringParam(req.params.slug);

    if (!slug) {
      throw new AppError('University slug is required', 400);
    }

    let university;
    try {
      university = await withDbRetry(() =>
        prisma.university.findUnique({
          where: { slug },
          include: {
            majors: {
              orderBy: { name: 'asc' },
              include: {
                _count: { select: { semesters: true } },
                semesters: {
                  take: 5,
                  orderBy: { number: 'asc' },
                  select: { id: true, name: true, number: true },
                },
              },
            },
            _count: {
              select: { users: true },
            },
          },
        })
      );
    } catch (dbError: any) {
      // Only 503 for genuine infra/transient failures, not validation errors
      if (isTransientDbError(dbError)) {
        console.error('Transient DB error fetching university:', slug, dbError?.message);
        throw new AppError('Database temporarily unavailable. Please try again.', 503);
      }
      // Non-transient Prisma errors (bad input, schema mismatch) → 500
      console.error('DB error fetching university:', slug, dbError?.message);
      throw new AppError('Failed to fetch university data.', 500);
    }

    if (!university) {
      throw new AppError('University not found', 404);
    }

    // Map semesters into previewItems per major
    const result = {
      ...university,
      majors: university.majors.map((major: any) => {
        const previewItems = (major.semesters || []).map((sem: any) => ({
          id: sem.id,
          title: sem.name,
        }));
        const { semesters, ...rest } = major;
        return { ...rest, previewItems };
      }),
    };

    res.json(result);
  },

  async createGroup(req: Request, res: Response): Promise<void> {
    const { universityName, emailDomain, viewAccess } = req.body;

    if (!universityName || !emailDomain) {
      throw new AppError('universityName and emailDomain are required', 400);
    }

    // Check global university limit
    const currentCount = await prisma.university.count();
    if (currentCount >= MAX_UNIVERSITIES) {
      throw new AppError(`University group limit reached (${MAX_UNIVERSITIES}/${MAX_UNIVERSITIES}). No more groups can be created at this time.`, 403);
    }

    const domain = emailDomain.toLowerCase();

    // Validate against predefined universities list
    const predefined = await prisma.predefinedUniversity.findUnique({
      where: { emailDomain: domain },
    });
    if (!predefined) {
      throw new AppError('This university is not in our supported list. Please select a university from the dropdown.', 400);
    }

    // Check if university already exists for this domain
    const existingUniversity = await prisma.university.findUnique({
      where: { emailDomain: domain },
    });
    if (existingUniversity) {
      throw new AppError('A university group already exists for this email domain. Please sign in instead.', 409);
    }

    // Use the predefined university name (authoritative)
    const actualName = predefined.name;

    // Generate slug from university name
    const slug = actualName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

    // Check slug uniqueness
    const existingSlug = await prisma.university.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new AppError('A university group with a similar name already exists', 409);
    }

    const university = await prisma.university.create({
      data: {
        name: actualName,
        slug,
        emailDomain: domain,
        viewAccess: viewAccess === 'PUBLIC' ? 'PUBLIC' : 'UNIVERSITY_ONLY',
      },
    });

    // Associate the user with this university (but do NOT make them admin)
    // Skip for ADMIN (super admin) — they should not be tied to any university
    if (req.user && req.user.role !== 'ADMIN') {
      await prisma.user.update({
        where: { id: req.user.userId },
        data: { universityId: university.id },
      });
    }

    res.status(201).json({
      message: 'University group created! You can apply for admin access from the university page.',
      university: {
        id: university.id,
        name: university.name,
        slug: university.slug,
      },
    });
  },

  async update(req: Request, res: Response): Promise<void> {
    const id = getStringParam(req.params.id);
    const { name, viewAccess, description, logoUrl } = req.body;

    const university = await prisma.university.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(viewAccess && { viewAccess }),
        ...(description !== undefined && { description }),
        ...(logoUrl !== undefined && { logoUrl }),
      },
    });

    res.json(university);
  },

  // PATCH /:slug/settings — CLASS_REP can update their own university
  async updateSettings(req: Request, res: Response): Promise<void> {
    const slug = getStringParam(req.params.slug);
    const { name, viewAccess, description } = req.body;

    const university = await prisma.university.findUnique({ where: { slug } });
    if (!university) throw new AppError('University not found', 404);

    // Must be a CLASS_REP belonging to this university
    if (req.user!.role !== 'CLASS_REP' || req.user!.universityId !== university.id) {
      throw new AppError('Only a Class Representative of this university can change its settings', 403);
    }

    const updated = await prisma.university.update({
      where: { id: university.id },
      data: {
        ...(name && { name }),
        ...(viewAccess && { viewAccess }),
        ...(description !== undefined && { description }),
      },
    });

    res.json(updated);
  },

  // ─── Vote to delete university ──────────────────────────────────

  async voteDelete(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.id);

    // Must be a CLASS_REP or ADMIN
    if (!['CLASS_REP', 'ADMIN'].includes(req.user!.role)) {
      throw new AppError('Only Class Representatives or Admins can vote to delete a university', 403);
    }

    if (req.user!.universityId !== universityId && req.user!.role !== 'ADMIN') {
      throw new AppError('You can only vote within your own university', 403);
    }

    // Check if university exists
    const university = await prisma.university.findUnique({
      where: { id: universityId },
      select: { id: true, name: true },
    });
    if (!university) throw new AppError('University not found', 404);

    // Upsert vote (idempotent)
    await prisma.universityDeleteVote.upsert({
      where: { universityId_userId: { universityId, userId: req.user!.userId } },
      create: { universityId, userId: req.user!.userId },
      update: {},
    });

    // Count votes
    const voteCount = await prisma.universityDeleteVote.count({ where: { universityId } });

    await activityService.log({
      action: 'DELETE_UNIVERSITY_VOTE',
      userId: req.user!.userId,
      universityId,
      metadata: { voteCount, requiredVotes: REQUIRED_DELETE_VOTES },
    });

    if (voteCount >= REQUIRED_DELETE_VOTES) {
      // Enough votes — delete the university (cascading)
      await prisma.university.delete({ where: { id: universityId } });

      res.json({
        message: 'University deleted — required vote threshold reached',
        deleted: true,
        voteCount,
        requiredVotes: REQUIRED_DELETE_VOTES,
      });
      return;
    }

    res.json({
      message: `Vote recorded. ${voteCount}/${REQUIRED_DELETE_VOTES} votes to delete.`,
      deleted: false,
      voteCount,
      requiredVotes: REQUIRED_DELETE_VOTES,
    });
  },

  // ─── Get delete vote status ──────────────────────────────────────

  async getDeleteVoteStatus(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.id);

    const [voteCount, userVote] = await Promise.all([
      prisma.universityDeleteVote.count({ where: { universityId } }),
      req.user
        ? prisma.universityDeleteVote.findUnique({
            where: { universityId_userId: { universityId, userId: req.user.userId } },
          })
        : null,
    ]);

    res.json({
      voteCount,
      requiredVotes: REQUIRED_DELETE_VOTES,
      hasVoted: !!userVote,
    });
  },

  // ─── Get storage usage for a university ──────────────────────────

  async getStorageUsage(req: Request, res: Response): Promise<void> {
    const universityId = getStringParam(req.params.id);

    const university = await prisma.university.findUnique({
      where: { id: universityId },
      select: { id: true, storageLimitBytes: true },
    });

    if (!university) {
      throw new AppError('University not found', 404);
    }

    // Sum file sizes of all non-deleted materials belonging to this university
    const result = await prisma.$queryRaw<[{ total: bigint | null }]>`
      SELECT COALESCE(SUM(m."fileSize"), 0) AS total
      FROM "Material" m
      JOIN "Subject" s ON m."subjectId" = s."id"
      JOIN "Semester" sem ON s."semesterId" = sem."id"
      JOIN "Major" maj ON sem."majorId" = maj."id"
      WHERE maj."universityId" = ${universityId}
        AND m."isDeleted" = false
    `;

    const storageUsedBytes = Number(result[0]?.total ?? 0);
    const storageLimitBytes = Number(university.storageLimitBytes);

    res.json({
      storageUsedBytes,
      storageLimitBytes,
      percentUsed: storageLimitBytes > 0
        ? Math.round((storageUsedBytes / storageLimitBytes) * 10000) / 100
        : 0,
    });
  },
};
