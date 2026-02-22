import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';

const getStringParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0];
  return value || '';
};

const DEFAULT_COLLECTION_NAME = 'Saved';

async function getOrCreateDefaultCollection(userId: string) {
  let collection = await prisma.bookmarkCollection.findFirst({
    where: { userId, name: DEFAULT_COLLECTION_NAME },
  });

  if (!collection) {
    collection = await prisma.bookmarkCollection.create({
      data: {
        userId,
        name: DEFAULT_COLLECTION_NAME,
        description: 'Default saved materials',
      },
    });
  }

  return collection;
}

export const bookmarkController = {
  async listCollections(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;

    const collections = await prisma.bookmarkCollection.findMany({
      where: { userId },
      orderBy: [
        { name: 'asc' },
      ],
      include: {
        _count: { select: { bookmarks: true } },
      },
    });

    res.json(collections);
  },

  async createCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const nameRaw = req.body?.name;
    const descriptionRaw = req.body?.description;

    const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';
    if (!name) {
      throw new AppError('Collection name is required', 400);
    }

    const description = typeof descriptionRaw === 'string' ? descriptionRaw.trim() : null;

    const existing = await prisma.bookmarkCollection.findFirst({
      where: {
        userId,
        name,
      },
    });

    if (existing) {
      throw new AppError('A collection with this name already exists', 409);
    }

    const collection = await prisma.bookmarkCollection.create({
      data: {
        userId,
        name,
        description,
      },
      include: {
        _count: { select: { bookmarks: true } },
      },
    });

    res.status(201).json(collection);
  },

  async updateCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const existing = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!existing || existing.userId !== userId) {
      throw new AppError('Collection not found', 404);
    }

    const nameRaw = req.body?.name;
    const descriptionRaw = req.body?.description;

    const data: { name?: string; description?: string | null } = {};

    if (typeof nameRaw === 'string') {
      const name = nameRaw.trim();
      if (!name) {
        throw new AppError('Collection name cannot be empty', 400);
      }

      const duplicate = await prisma.bookmarkCollection.findFirst({
        where: {
          userId,
          name,
          id: { not: collectionId },
        },
      });

      if (duplicate) {
        throw new AppError('A collection with this name already exists', 409);
      }

      data.name = name;
    }

    if (descriptionRaw !== undefined) {
      if (typeof descriptionRaw === 'string') {
        data.description = descriptionRaw.trim() || null;
      } else if (descriptionRaw === null) {
        data.description = null;
      }
    }

    const collection = await prisma.bookmarkCollection.update({
      where: { id: collectionId },
      data,
      include: {
        _count: { select: { bookmarks: true } },
      },
    });

    res.json(collection);
  },

  async deleteCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const existing = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!existing || existing.userId !== userId) {
      throw new AppError('Collection not found', 404);
    }

    await prisma.bookmarkCollection.delete({ where: { id: collectionId } });

    res.json({ message: 'Collection deleted' });
  },

  async listCollectionMaterials(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const collection = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!collection || collection.userId !== userId) {
      throw new AppError('Collection not found', 404);
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: {
        userId,
        collectionId,
        material: { isDeleted: false },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        material: {
          include: {
            uploader: {
              select: {
                id: true,
                email: true,
                displayName: true,
                contributionScore: true,
              },
            },
            subject: {
              select: {
                id: true,
                name: true,
                code: true,
                semester: {
                  select: {
                    id: true,
                    name: true,
                    major: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                        university: {
                          select: { id: true, name: true, slug: true },
                        },
                      },
                    },
                  },
                },
              },
            },
            topics: { include: { topic: true } },
            _count: { select: { upvotes: true, downloads: true } },
          },
        },
      },
    });

    res.json({
      collection,
      bookmarks,
      materials: bookmarks.map((bookmark) => bookmark.material),
    });
  },

  async toggleBookmark(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const materialId = req.body?.materialId as string | undefined;
    const collectionIdInput = req.body?.collectionId as string | undefined;

    if (!materialId) {
      throw new AppError('materialId is required', 400);
    }

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        subject: {
          include: {
            semester: {
              include: {
                major: true,
              },
            },
          },
        },
      },
    });

    if (!material || material.isDeleted) {
      throw new AppError('Material not found', 404);
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { universityId: true, role: true } });

    const materialUniversityId = material.subject.semester.major.universityId;
    if (
      user?.role !== 'ADMIN' &&
      user?.universityId !== materialUniversityId
    ) {
      throw new AppError('You can only bookmark materials from your own university', 403);
    }

    let collectionId = collectionIdInput;
    if (collectionId) {
      const collection = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
      if (!collection || collection.userId !== userId) {
        throw new AppError('Collection not found', 404);
      }
    } else {
      const defaultCollection = await getOrCreateDefaultCollection(userId);
      collectionId = defaultCollection.id;
    }

    const existing = await prisma.bookmark.findFirst({
      where: {
        userId,
        materialId,
        collectionId,
      },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      res.json({ bookmarked: false, message: 'Removed from collection' });
      return;
    }

    const bookmark = await prisma.bookmark.create({
      data: {
        userId,
        materialId,
        collectionId,
      },
    });

    res.status(201).json({ bookmarked: true, bookmarkId: bookmark.id, message: 'Saved to collection' });
  },

  async getMaterialBookmarkStatus(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const materialId = getStringParam(req.params.materialId);

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId, materialId },
      include: {
        collection: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      isBookmarked: bookmarks.length > 0,
      bookmarks,
      collectionIds: bookmarks.map((b) => b.collectionId),
    });
  },
};
