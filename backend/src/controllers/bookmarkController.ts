import { Request, Response } from 'express';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { BookmarkItemType } from '@prisma/client';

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

// Folder-bookmark data shape used in API responses
interface FolderBookmarkItem {
  bookmarkId: string;
  itemType: BookmarkItemType;
  createdAt: Date;
  item: {
    id: string;
    name: string;
    href: string;
    [key: string]: any;
  };
}

async function buildFolderItem(
  b: any,
  slug?: string,
): Promise<FolderBookmarkItem | null> {
  if (b.itemType === 'UNIVERSITY' && b.university) {
    return {
      bookmarkId: b.id,
      itemType: b.itemType,
      createdAt: b.createdAt,
      item: { id: b.university.id, name: b.university.name, href: `/university/${b.university.slug}` },
    };
  }
  if (b.itemType === 'MAJOR' && b.major) {
    const uniSlug = b.major.university?.slug ?? slug;
    return {
      bookmarkId: b.id,
      itemType: b.itemType,
      createdAt: b.createdAt,
      item: {
        id: b.major.id,
        name: b.major.name,
        code: b.major.code,
        href: `/university/${uniSlug}/${b.major.id}`,
      },
    };
  }
  if (b.itemType === 'SEMESTER' && b.semester) {
    const major = b.semester.major;
    const uni = major?.university;
    return {
      bookmarkId: b.id,
      itemType: b.itemType,
      createdAt: b.createdAt,
      item: {
        id: b.semester.id,
        name: b.semester.name,
        href: `/university/${uni?.slug}/${major?.id}/${b.semester.id}`,
        universityName: uni?.name,
        majorName: major?.name,
      },
    };
  }
  if (b.itemType === 'SUBJECT' && b.subject) {
    const sem = b.subject.semester;
    const major = sem?.major;
    const uni = major?.university;
    return {
      bookmarkId: b.id,
      itemType: b.itemType,
      createdAt: b.createdAt,
      item: {
        id: b.subject.id,
        name: b.subject.name,
        code: b.subject.code,
        href: `/university/${uni?.slug}/${major?.id}/${sem?.id}/${b.subject.id}`,
        semesterName: sem?.name,
        majorName: major?.name,
      },
    };
  }
  return null;
}

const FOLDER_INCLUDE = {
  university: { select: { id: true, name: true, slug: true } },
  major: { select: { id: true, name: true, code: true, university: { select: { id: true, name: true, slug: true } } } },
  semester: {
    select: {
      id: true, name: true,
      major: { select: { id: true, name: true, university: { select: { id: true, name: true, slug: true } } } },
    },
  },
  subject: {
    select: {
      id: true, name: true, code: true,
      semester: {
        select: {
          id: true, name: true,
          major: { select: { id: true, name: true, university: { select: { id: true, name: true, slug: true } } } },
        },
      },
    },
  },
};

export const bookmarkController = {
  async listCollections(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;

    const collections = await prisma.bookmarkCollection.findMany({
      where: { userId },
      orderBy: [{ name: 'asc' }],
      include: { _count: { select: { bookmarks: true } } },
    });

    res.json(collections);
  },

  async createCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const nameRaw = req.body?.name;
    const descriptionRaw = req.body?.description;

    const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';
    if (!name) throw new AppError('Collection name is required', 400);

    const description = typeof descriptionRaw === 'string' ? descriptionRaw.trim() : null;

    const existing = await prisma.bookmarkCollection.findFirst({ where: { userId, name } });
    if (existing) throw new AppError('A collection with this name already exists', 409);

    const collection = await prisma.bookmarkCollection.create({
      data: { userId, name, description },
      include: { _count: { select: { bookmarks: true } } },
    });

    res.status(201).json(collection);
  },

  async updateCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const existing = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!existing || existing.userId !== userId) throw new AppError('Collection not found', 404);

    const nameRaw = req.body?.name;
    const descriptionRaw = req.body?.description;
    const data: { name?: string; description?: string | null } = {};

    if (typeof nameRaw === 'string') {
      const name = nameRaw.trim();
      if (!name) throw new AppError('Collection name cannot be empty', 400);
      const duplicate = await prisma.bookmarkCollection.findFirst({ where: { userId, name, id: { not: collectionId } } });
      if (duplicate) throw new AppError('A collection with this name already exists', 409);
      data.name = name;
    }

    if (descriptionRaw !== undefined) {
      data.description = typeof descriptionRaw === 'string' ? descriptionRaw.trim() || null : null;
    }

    const collection = await prisma.bookmarkCollection.update({
      where: { id: collectionId },
      data,
      include: { _count: { select: { bookmarks: true } } },
    });

    res.json(collection);
  },

  async deleteCollection(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const existing = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!existing || existing.userId !== userId) throw new AppError('Collection not found', 404);

    await prisma.bookmarkCollection.delete({ where: { id: collectionId } });
    res.json({ message: 'Collection deleted' });
  },

  // GET /bookmarks/collections/:collectionId/materials  (backward compat – materials only)
  async listCollectionMaterials(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const collection = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!collection || collection.userId !== userId) throw new AppError('Collection not found', 404);

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId, collectionId, itemType: 'MATERIAL', material: { isDeleted: false } },
      orderBy: { createdAt: 'desc' },
      include: {
        material: {
          include: {
            uploader: { select: { id: true, email: true, displayName: true, contributionScore: true } },
            subject: {
              select: {
                id: true, name: true, code: true,
                semester: {
                  select: {
                    id: true, name: true,
                    major: { select: { id: true, name: true, code: true, university: { select: { id: true, name: true, slug: true } } } },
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

    res.json({ collection, bookmarks, materials: bookmarks.map((b) => b.material) });
  },

  // GET /bookmarks/collections/:collectionId/items  (returns materials + folder bookmarks)
  async listCollectionItems(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const collectionId = getStringParam(req.params.collectionId);

    const collection = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
    if (!collection || collection.userId !== userId) throw new AppError('Collection not found', 404);

    const allBookmarks = await prisma.bookmark.findMany({
      where: { userId, collectionId },
      orderBy: { createdAt: 'desc' },
      include: {
        material: {
          include: {
            uploader: { select: { id: true, email: true, displayName: true, contributionScore: true } },
            subject: {
              select: {
                id: true, name: true, code: true,
                semester: {
                  select: {
                    id: true, name: true,
                    major: { select: { id: true, name: true, code: true, university: { select: { id: true, name: true, slug: true } } } },
                  },
                },
              },
            },
            topics: { include: { topic: true } },
            _count: { select: { upvotes: true, downloads: true } },
          },
        },
        ...FOLDER_INCLUDE,
      },
    });

    const materialBookmarks = allBookmarks.filter((b) => b.itemType === 'MATERIAL' && b.material && !b.material.isDeleted);
    const folderBookmarks: FolderBookmarkItem[] = [];
    for (const b of allBookmarks) {
      if (b.itemType !== 'MATERIAL') {
        const item = await buildFolderItem(b);
        if (item) folderBookmarks.push(item);
      }
    }

    res.json({
      collection,
      materials: materialBookmarks.map((b) => b.material),
      folderBookmarks,
      totalCount: materialBookmarks.length + folderBookmarks.length,
    });
  },

  // POST /bookmarks/toggle  – material bookmarks (backward compat)
  async toggleBookmark(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const materialId = req.body?.materialId as string | undefined;
    const collectionIdInput = req.body?.collectionId as string | undefined;

    if (!materialId) throw new AppError('materialId is required', 400);

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: { subject: { include: { semester: { include: { major: true } } } } },
    });

    if (!material || material.isDeleted) throw new AppError('Material not found', 404);

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { universityId: true, role: true } });
    const materialUniversityId = material.subject.semester.major.universityId;
    if (user?.role !== 'ADMIN' && user?.universityId !== materialUniversityId) {
      throw new AppError('You can only bookmark materials from your own university', 403);
    }

    let collectionId = collectionIdInput;
    if (collectionId) {
      const col = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
      if (!col || col.userId !== userId) throw new AppError('Collection not found', 404);
    } else {
      collectionId = (await getOrCreateDefaultCollection(userId)).id;
    }

    const existing = await prisma.bookmark.findFirst({ where: { userId, materialId, collectionId } });
    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      res.json({ bookmarked: false, message: 'Removed from collection' });
      return;
    }

    const bookmark = await prisma.bookmark.create({ data: { userId, materialId, collectionId, itemType: 'MATERIAL' } });
    res.status(201).json({ bookmarked: true, bookmarkId: bookmark.id, message: 'Saved to collection' });
  },

  // POST /bookmarks/toggle-folder  – bookmark a university/major/semester/subject
  async toggleFolderBookmark(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const itemType = req.body?.itemType as BookmarkItemType | undefined;
    const itemId   = req.body?.itemId as string | undefined;
    const collectionIdInput = req.body?.collectionId as string | undefined;

    if (!itemType || !itemId) throw new AppError('itemType and itemId are required', 400);
    if (!['UNIVERSITY', 'MAJOR', 'SEMESTER', 'SUBJECT'].includes(itemType)) {
      throw new AppError('itemType must be UNIVERSITY, MAJOR, SEMESTER, or SUBJECT', 400);
    }

    // Validate the item exists
    if (itemType === 'UNIVERSITY') {
      const u = await prisma.university.findUnique({ where: { id: itemId } });
      if (!u) throw new AppError('University not found', 404);
    } else if (itemType === 'MAJOR') {
      const m = await prisma.major.findUnique({ where: { id: itemId } });
      if (!m) throw new AppError('Major not found', 404);
    } else if (itemType === 'SEMESTER') {
      const s = await prisma.semester.findUnique({ where: { id: itemId } });
      if (!s) throw new AppError('Semester not found', 404);
    } else if (itemType === 'SUBJECT') {
      const s = await prisma.subject.findUnique({ where: { id: itemId } });
      if (!s) throw new AppError('Subject not found', 404);
    }

    let collectionId = collectionIdInput;
    if (collectionId) {
      const col = await prisma.bookmarkCollection.findUnique({ where: { id: collectionId } });
      if (!col || col.userId !== userId) throw new AppError('Collection not found', 404);
    } else {
      collectionId = (await getOrCreateDefaultCollection(userId)).id;
    }

    const fieldMap: Record<string, string> = {
      UNIVERSITY: 'universityId',
      MAJOR: 'majorId',
      SEMESTER: 'semesterId',
      SUBJECT: 'subjectId',
    };
    const field = fieldMap[itemType];

    const existing = await prisma.bookmark.findFirst({
      where: { userId, collectionId, itemType, [field]: itemId },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      res.json({ bookmarked: false, message: 'Removed from collection' });
      return;
    }

    const bookmark = await prisma.bookmark.create({
      data: { userId, collectionId, itemType, [field]: itemId },
    });
    res.status(201).json({ bookmarked: true, bookmarkId: bookmark.id, message: 'Saved to collection' });
  },

  // GET /bookmarks/material/:materialId/status
  async getMaterialBookmarkStatus(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const materialId = getStringParam(req.params.materialId);

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId, materialId },
      include: { collection: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ isBookmarked: bookmarks.length > 0, bookmarks, collectionIds: bookmarks.map((b) => b.collectionId) });
  },

  // GET /bookmarks/folder/:itemType/:itemId/status
  async getFolderBookmarkStatus(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const itemType = getStringParam(req.params.itemType).toUpperCase() as BookmarkItemType;
    const itemId   = getStringParam(req.params.itemId);

    const fieldMap: Record<string, string> = {
      UNIVERSITY: 'universityId',
      MAJOR: 'majorId',
      SEMESTER: 'semesterId',
      SUBJECT: 'subjectId',
    };
    const field = fieldMap[itemType];
    if (!field) throw new AppError('Invalid itemType', 400);

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId, itemType, [field]: itemId },
      include: { collection: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ isBookmarked: bookmarks.length > 0, bookmarks, collectionIds: bookmarks.map((b) => b.collectionId) });
  },

  // POST /bookmarks/folder/status-batch
  async getFolderBookmarkStatusesBatch(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    const itemTypeRaw = String(req.body?.itemType || '').toUpperCase();
    const itemType = itemTypeRaw as BookmarkItemType;

    if (!['UNIVERSITY', 'MAJOR', 'SEMESTER', 'SUBJECT'].includes(itemTypeRaw)) {
      throw new AppError('Invalid itemType', 400);
    }

    const itemIdsInput = Array.isArray(req.body?.itemIds) ? req.body.itemIds : [];
    const itemIds = Array.from(
      new Set<string>(
        itemIdsInput
          .map((id: unknown) => String(id || '').trim())
          .filter((id: string) => id.length > 0)
      )
    ).slice(0, 200);

    if (itemIds.length === 0) {
      res.json({ itemType, statuses: {} });
      return;
    }

    const fieldMap: Record<string, string> = {
      UNIVERSITY: 'universityId',
      MAJOR: 'majorId',
      SEMESTER: 'semesterId',
      SUBJECT: 'subjectId',
    };
    const field = fieldMap[itemTypeRaw];

    const where: any = { userId, itemType };
    where[field] = { in: itemIds };

    const bookmarks = await prisma.bookmark.findMany({
      where,
      select: {
        collectionId: true,
        universityId: true,
        majorId: true,
        semesterId: true,
        subjectId: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const statuses: Record<string, { isBookmarked: boolean; collectionIds: string[] }> = {};
    for (const itemId of itemIds) {
      statuses[itemId] = { isBookmarked: false, collectionIds: [] };
    }

    for (const bookmark of bookmarks) {
      const itemId = (bookmark as any)[field] as string | null;
      if (!itemId) continue;

      const entry = statuses[itemId] || { isBookmarked: false, collectionIds: [] };
      entry.isBookmarked = true;
      if (!entry.collectionIds.includes(bookmark.collectionId)) {
        entry.collectionIds.push(bookmark.collectionId);
      }
      statuses[itemId] = entry;
    }

    res.json({ itemType, statuses });
  },
};

