import prisma from '../config/database';
import { config } from '../config';

export const scoringService = {
  /**
   * Recalculate contribution score for a user.
   * Score = (uploads × uploadWeight) + (totalUpvotes × upvoteWeight) 
   *       + (totalDownloads × downloadWeight) + (tagCompleteness × tagWeight)
   */
  async recalculateScore(userId: string): Promise<number> {
    const materials = await prisma.material.findMany({
      where: { uploaderId: userId, isDeleted: false },
      select: {
        id: true,
        upvoteCount: true,
        downloadCount: true,
        chapters: true,
        difficultyLevel: true,
        materialType: true,
        examType: true,
        examYear: true,
        topics: { select: { topicId: true } },
      },
    });

    const uploadCount = materials.length;
    const totalUpvotes = materials.reduce((sum: number, m: any) => sum + m.upvoteCount, 0);
    const totalDownloads = materials.reduce((sum: number, m: any) => sum + m.downloadCount, 0);

    // Tag completeness: percentage of materials with complete metadata
    let tagCompleteCount = 0;
    for (const m of materials) {
      let completeness = 0;
      if (m.chapters.length > 0) completeness++;
      if (m.difficultyLevel) completeness++;
      if (m.topics.length > 0) completeness++;
      if (m.materialType === 'QUESTION_PAPER' && m.examType && m.examYear) {
        completeness++;
      }
      // Consider "complete" if at least 2 tags
      if (completeness >= 2) tagCompleteCount++;
    }
    const tagCompletenessRatio = uploadCount > 0 ? tagCompleteCount / uploadCount : 0;

    const score =
      uploadCount * config.scoring.uploadWeight +
      totalUpvotes * config.scoring.upvoteWeight +
      totalDownloads * config.scoring.downloadWeight +
      tagCompletenessRatio * config.scoring.tagCompletenessWeight * uploadCount;

    const isVerifiedUploader = score >= config.scoring.verifiedUploaderThreshold;

    await prisma.user.update({
      where: { id: userId },
      data: {
        contributionScore: Math.round(score * 100) / 100,
        isVerifiedUploader,
      },
    });

    return score;
  },

  async getLeaderboard(universityId: string, limit: number = 20) {
    return prisma.user.findMany({
      where: { universityId, isVerified: true },
      orderBy: { contributionScore: 'desc' },
      take: limit,
      select: {
        id: true,
        displayName: true,
        email: true,
        contributionScore: true,
        isVerifiedUploader: true,
        avatarUrl: true,
        _count: {
          select: {
            materials: { where: { isDeleted: false } },
          },
        },
      },
    });
  },
};
