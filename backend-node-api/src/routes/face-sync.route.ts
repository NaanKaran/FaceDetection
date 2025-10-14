import { Router } from 'express';
import { FaceSyncController } from '@controllers/face-sync.controller';
import { Routes } from '@interfaces/routes.interface';

export class FaceSyncRoute implements Routes {
  public path = '/face-sync';
  public router = Router();
  public faceSync = new FaceSyncController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.post(`${this.path}/sync-all`, this.faceSync.syncAllUsers);
    this.router.post(`${this.path}/sync/:userId(\\w+)`, this.faceSync.syncUser);
    this.router.delete(`${this.path}/remove/:userId(\\w+)`, this.faceSync.removeUser);
    this.router.get(`${this.path}/health`, this.faceSync.checkFaceServiceHealth);
    this.router.get(`${this.path}/stats`, this.faceSync.getFaceSyncStats);
  }
}