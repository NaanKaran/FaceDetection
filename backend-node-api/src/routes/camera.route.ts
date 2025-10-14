import { Router } from 'express';
import { CameraController } from '@controllers/camera.controller';
import { CreateCameraDto, UpdateCameraDto, CameraConnectionTestDto } from '@dtos/camera.dto';
import { Routes } from '@interfaces/routes.interface';
import { ValidationMiddleware } from '@middlewares/validation.middleware';

export class CameraRoute implements Routes {
  public path = '/cameras';
  public router = Router();
  public camera = new CameraController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, this.camera.getCameras);
    this.router.get(`${this.path}/active`, this.camera.getActiveCameras);
    this.router.get(`${this.path}/:id(\\w+)`, this.camera.getCameraById);
    this.router.get(`${this.path}/:id(\\w+)/stream`, this.camera.streamCamera);
    this.router.get(`${this.path}/:id(\\w+)/capture`, this.camera.captureFrame);
    this.router.get(`${this.path}/:id(\\w+)/live/stream.m3u8`, this.camera.getLiveStream);
    this.router.get(`${this.path}/:id(\\w+)/live/:segment`, this.camera.getLiveSegment);
    this.router.post(`${this.path}`, ValidationMiddleware(CreateCameraDto), this.camera.createCamera);
    this.router.put(`${this.path}/:id(\\w+)`, ValidationMiddleware(UpdateCameraDto), this.camera.updateCamera);
    this.router.delete(`${this.path}/:id(\\w+)`, this.camera.deleteCamera);
    this.router.post(`${this.path}/test-connection`, ValidationMiddleware(CameraConnectionTestDto), this.camera.testConnection);
    this.router.patch(`${this.path}/:id(\\w+)/last-connected`, this.camera.updateLastConnected);
  }
}