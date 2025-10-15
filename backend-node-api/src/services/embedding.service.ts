import { Service } from 'typedi';
import { FaceEmbeddingModel, IFaceEmbedding } from '@/models/face-embedding.model';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

export interface RegisterEmbeddingDto {
  userId: string;
  name: string;
  embedding: number[];
  metadata?: Record<string, any>;
}

export interface SearchResult {
  faceId: string;
  userId: string;
  name: string;
  similarity: number;
}

@Service()
export class EmbeddingService {
  /**
   * Store face embedding in database
   */
  public async storeEmbedding(data: RegisterEmbeddingDto): Promise<{
    faceId: string;
    userId: string;
    name: string;
    message: string;
  }> {
    try {
      const faceEmbedding = new FaceEmbeddingModel({
        userId: data.userId,
        name: data.name,
        embedding: data.embedding,
        metadata: data.metadata || {},
      });

      await faceEmbedding.save();

      logger.info(`Stored embedding ${faceEmbedding._id} for user ${data.userId}`);

      return {
        faceId: faceEmbedding._id.toString(),
        userId: data.userId,
        name: data.name,
        message: 'Embedding stored successfully',
      };
    } catch (error) {
      logger.error(`Error storing embedding: ${error.message}`);
      throw new HttpException(500, 'Failed to store embedding');
    }
  }

  /**
   * Search for similar embeddings using cosine similarity
   */
  public async searchSimilar(
    queryEmbedding: number[],
    topK: number = 10,
    threshold: number = 0.5
  ): Promise<SearchResult[]> {
    try {
      // Get all embeddings from database
      const allEmbeddings = await FaceEmbeddingModel.find({}).lean();

      if (allEmbeddings.length === 0) {
        return [];
      }

      // Calculate cosine similarity for each embedding
      const similarities = allEmbeddings.map(face => ({
        faceId: face._id.toString(),
        userId: face.userId,
        name: face.name,
        similarity: this.cosineSimilarity(queryEmbedding, face.embedding),
      }));

      // Filter by threshold and sort by similarity
      const matches = similarities
        .filter(s => s.similarity >= threshold)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, topK);

      logger.info(`Found ${matches.length} similar embeddings (threshold: ${threshold})`);
      return matches;
    } catch (error) {
      logger.error(`Error searching similar embeddings: ${error.message}`);
      throw new HttpException(500, 'Failed to search embeddings');
    }
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      logger.warn(`Vector length mismatch: ${vecA.length} vs ${vecB.length}`);
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Delete embedding by ID
   */
  public async deleteEmbedding(faceId: string): Promise<{ success: boolean; message: string }> {
    try {
      const result = await FaceEmbeddingModel.findByIdAndDelete(faceId);

      if (!result) {
        return {
          success: false,
          message: 'Embedding not found',
        };
      }

      logger.info(`Deleted embedding ${faceId}`);
      return {
        success: true,
        message: 'Embedding deleted successfully',
      };
    } catch (error) {
      logger.error(`Error deleting embedding: ${error.message}`);
      throw new HttpException(500, 'Failed to delete embedding');
    }
  }

  /**
   * Delete all embeddings for a user
   */
  public async deleteUserEmbeddings(userId: string): Promise<{ deletedCount: number; success: boolean; message: string }> {
    try {
      const result = await FaceEmbeddingModel.deleteMany({ userId });

      logger.info(`Deleted ${result.deletedCount} embeddings for user ${userId}`);
      return {
        deletedCount: result.deletedCount,
        success: true,
        message: `Deleted ${result.deletedCount} embeddings for user ${userId}`,
      };
    } catch (error) {
      logger.error(`Error deleting user embeddings: ${error.message}`);
      throw new HttpException(500, 'Failed to delete user embeddings');
    }
  }

  /**
   * Get embedding statistics
   */
  public async getStats(): Promise<{
    totalEmbeddings: number;
    totalUsers: number;
    lastUpdated: Date;
  }> {
    try {
      const [totalEmbeddings, uniqueUsers] = await Promise.all([
        FaceEmbeddingModel.countDocuments(),
        FaceEmbeddingModel.distinct('userId'),
      ]);

      return {
        totalEmbeddings,
        totalUsers: uniqueUsers.length,
        lastUpdated: new Date(),
      };
    } catch (error) {
      logger.error(`Error getting embedding stats: ${error.message}`);
      throw new HttpException(500, 'Failed to get embedding statistics');
    }
  }

  /**
   * Get embeddings for a specific user
   */
  public async getUserEmbeddings(userId: string): Promise<IFaceEmbedding[]> {
    try {
      const embeddings = await FaceEmbeddingModel.find({ userId }).lean();
      return embeddings;
    } catch (error) {
      logger.error(`Error getting user embeddings: ${error.message}`);
      throw new HttpException(500, 'Failed to get user embeddings');
    }
  }

  /**
   * Get all embeddings (for frontend matching)
   */
  public async getAllEmbeddings(): Promise<Array<{
    userId: string;
    name: string;
    embedding: number[];
  }>> {
    try {
      const embeddings = await FaceEmbeddingModel.find({})
        .select('userId name embedding')
        .lean();

      return embeddings.map(e => ({
        userId: e.userId,
        name: e.name,
        embedding: e.embedding,
      }));
    } catch (error) {
      logger.error(`Error getting all embeddings: ${error.message}`);
      throw new HttpException(500, 'Failed to get embeddings');
    }
  }
}
