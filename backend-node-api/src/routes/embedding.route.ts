import { Router } from 'express';
import { Container } from 'typedi';
import { Routes } from '@/interfaces/routes.interface';
import { EmbeddingController } from '@/controllers/embedding.controller';

export class EmbeddingRoute implements Routes {
  public path = '/api/embeddings';
  public router = Router();
  public embedding = Container.get(EmbeddingController);

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Store and search embeddings
    this.router.post(`${this.path}/store`, this.embedding.storeEmbedding);
    this.router.post(`${this.path}/search`, this.embedding.searchSimilar);
    this.router.get(`${this.path}/all`, this.embedding.getAllEmbeddings);

    // Manage embeddings
    this.router.delete(`${this.path}/:embeddingId`, this.embedding.deleteEmbedding);
    this.router.delete(`${this.path}/user/:userId`, this.embedding.deleteUserEmbeddings);

    // Statistics
    this.router.get(`${this.path}/stats`, this.embedding.getStats);

    // User embeddings
    this.router.get(`${this.path}/user/:userId`, this.embedding.getUserEmbeddings);
  }
}
