import { NextFunction, Request, Response } from 'express';
import { Container } from 'typedi';
import { FaceSyncService } from '@services/face-sync.service';

export class FaceSyncController {
  public faceSync = Container.get(FaceSyncService);

  public syncAllUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = req.query.tenantId as string;
      const result = await this.faceSync.syncUsersWithFaceService(tenantId);

      res.status(200).json({
        data: result,
        message: 'user face sync completed',
      });
    } catch (error) {
      next(error);
    }
  };

  public syncUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.userId;
      const result = await this.faceSync.syncUserToFaceService(userId);

      res.status(200).json({
        data: result,
        message: 'user sync completed',
      });
    } catch (error) {
      next(error);
    }
  };

  public removeUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.userId;
      const result = await this.faceSync.removeUserFromFaceService(userId);

      res.status(200).json({
        data: result,
        message: 'user removed from face service',
      });
    } catch (error) {
      next(error);
    }
  };

  public checkFaceServiceHealth = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.faceSync.checkFaceServiceHealth();

      res.status(200).json({
        data: result,
        message: 'face service health check',
      });
    } catch (error) {
      next(error);
    }
  };

  public getFaceSyncStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await this.faceSync.getFaceSyncStats();

      res.status(200).json({
        data: stats,
        message: 'face sync statistics',
      });
    } catch (error) {
      next(error);
    }
  };
}