import { Router } from 'express';
import { ImageController } from '@/controllers/image.controller';
import { Routes } from '@/interfaces/routes.interface';

export class ImageRoute implements Routes {
  public path = '/images';
  public router = Router();
  public imageController = new ImageController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Get image by file ID
    this.router.get(`${this.path}/:fileId`, this.imageController.getImage);
    
    // Get image metadata
    this.router.get(`${this.path}/:fileId/info`, this.imageController.getImageInfo);
    
    // Delete image
    this.router.delete(`${this.path}/:fileId`, this.imageController.deleteImage);
  }
}