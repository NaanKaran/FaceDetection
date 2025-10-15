import { NextFunction, Request, Response } from 'express';
import { Service } from 'typedi';
import { EmbeddingService } from '@/services/embedding.service';
import { logger } from '@/utils/logger';
import { HttpException } from '@/exceptions/HttpException';

@Service()
export class EmbeddingController {
  constructor(public embeddingService: EmbeddingService) {}

  /**
   * Store face embedding
   */
  public storeEmbedding = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId, name, embedding, metadata } = req.body;

      if (!userId || !name || !embedding || !Array.isArray(embedding)) {
        throw new HttpException(400, 'userId, name, and embedding array are required');
      }

      const result = await this.embeddingService.storeEmbedding({
        userId,
        name,
        embedding,
        metadata,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      logger.error(`Error in storeEmbedding controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Search for similar embeddings
   */
  public searchSimilar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { embedding, topK = 10, threshold = 0.5 } = req.body;

      if (!embedding || !Array.isArray(embedding)) {
        throw new HttpException(400, 'embedding array is required');
      }

      const startTime = Date.now();
      const results = await this.embeddingService.searchSimilar(
        embedding,
        parseInt(topK as string),
        parseFloat(threshold as string)
      );

      res.status(200).json({
        success: true,
        results,
        processingTimeMs: Date.now() - startTime,
      });
    } catch (error) {
      logger.error(`Error in searchSimilar controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get all embeddings (for client-side matching)
   */
  public getAllEmbeddings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const embeddings = await this.embeddingService.getAllEmbeddings();

      res.status(200).json({
        success: true,
        embeddings,
        total: embeddings.length,
      });
    } catch (error) {
      logger.error(`Error in getAllEmbeddings controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Delete embedding by ID
   */
  public deleteEmbedding = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { embeddingId } = req.params;

      const result = await this.embeddingService.deleteEmbedding(embeddingId);

      res.status(200).json({
        success: result.success,
        message: result.message,
      });
    } catch (error) {
      logger.error(`Error in deleteEmbedding controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Delete all embeddings for a user
   */
  public deleteUserEmbeddings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;

      const result = await this.embeddingService.deleteUserEmbeddings(userId);

      res.status(200).json({
        success: result.success,
        deletedCount: result.deletedCount,
        message: result.message,
      });
    } catch (error) {
      logger.error(`Error in deleteUserEmbeddings controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get embedding statistics
   */
  public getStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.embeddingService.getStats();

      res.status(200).json({
        success: true,
        ...stats,
      });
    } catch (error) {
      logger.error(`Error in getStats controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get embeddings for a specific user
   */
  public getUserEmbeddings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;

      const embeddings = await this.embeddingService.getUserEmbeddings(userId);

      res.status(200).json({
        success: true,
        embeddings,
        total: embeddings.length,
      });
    } catch (error) {
      logger.error(`Error in getUserEmbeddings controller: ${error.message}`);
      next(error);
    }
  };
}
