import { NextFunction, Request, Response } from 'express';
import { Container } from 'typedi';
import { CameraService } from '@services/camera.service';
import { CreateCameraDto, UpdateCameraDto, CameraConnectionTestDto } from '@dtos/camera.dto';

export class CameraController {
  public camera = Container.get(CameraService);

  public getCameras = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const type = req.query.type as string;
      const isActive = req.query.isActive ? req.query.isActive === 'true' : undefined;

      const result = await this.camera.getCameras(page, limit, type, isActive);
      
      res.status(200).json({
        data: result,
        message: 'findAll',
      });
    } catch (error) {
      next(error);
    }
  };

  public getCameraById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const camera = await this.camera.getCameraById(cameraId);

      res.status(200).json({
        data: camera,
        message: 'findOne',
      });
    } catch (error) {
      next(error);
    }
  };

  public createCamera = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraData: CreateCameraDto = req.body;
      const camera = await this.camera.createCamera(cameraData);

      res.status(201).json({
        data: camera,
        message: 'created',
      });
    } catch (error) {
      next(error);
    }
  };

  public updateCamera = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const cameraData: UpdateCameraDto = req.body;
      const camera = await this.camera.updateCamera(cameraId, cameraData);

      res.status(200).json({
        data: camera,
        message: 'updated',
      });
    } catch (error) {
      next(error);
    }
  };

  public deleteCamera = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      await this.camera.deleteCamera(cameraId);

      res.status(200).json({
        data: {},
        message: 'deleted',
      });
    } catch (error) {
      next(error);
    }
  };

  public testConnection = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const testData: CameraConnectionTestDto = req.body;
      const result = await this.camera.testConnection(testData);

      res.status(200).json({
        data: result,
        message: 'connection test completed',
      });
    } catch (error) {
      next(error);
    }
  };

  public getActiveCameras = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameras = await this.camera.getActiveCameras();

      res.status(200).json({
        data: cameras,
        message: 'findActive',
      });
    } catch (error) {
      next(error);
    }
  };

  public updateLastConnected = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      await this.camera.updateLastConnected(cameraId);

      res.status(200).json({
        data: {},
        message: 'last connected updated',
      });
    } catch (error) {
      next(error);
    }
  };

  public captureFrame = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const camera = await this.camera.getCameraById(cameraId);

      if (!camera || !camera.isActive) {
        return res.status(404).json({
          data: null,
          message: 'Camera not found or inactive',
        });
      }

      if (camera.type === 'rtsp') {
        // Capture frame from RTSP stream
        const frameData = await this.camera.captureFrameFromRTSP(camera.connectionString);
        
        res.status(200).json({
          data: {
            frameBase64: frameData.base64,
            timestamp: frameData.timestamp,
            cameraId: cameraId,
            camerName: camera.name
          },
          message: 'Frame captured successfully',
        });
      } else {
        res.status(400).json({
          data: null,
          message: 'Camera type not supported for frame capture',
        });
      }
    } catch (error) {
      next(error);
    }
  };

  public streamCamera = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const camera = await this.camera.getCameraById(cameraId);

      if (!camera || !camera.isActive) {
        return res.status(404).json({
          data: null,
          message: 'Camera not found or inactive',
        });
      }

      if (camera.type === 'rtsp') {
        // Start live streaming with FFmpeg HLS conversion
        await this.camera.startLiveStream(cameraId, camera.connectionString);
        
        res.status(200).json({
          data: {
            streamType: 'hls',
            streamUrl: `/api/v1/cameras/${cameraId}/live/stream.m3u8`,
            wsUrl: `/api/v1/cameras/${cameraId}/live/websocket`,
            captureUrl: `/api/v1/cameras/${cameraId}/capture`,
            cameraName: camera.name,
            cameraType: camera.type
          },
          message: 'Live stream started',
        });
      } else {
        res.status(400).json({
          data: null,
          message: 'Camera type not supported for streaming',
        });
      }
    } catch (error) {
      next(error);
    }
  };

  public getLiveStream = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const camera = await this.camera.getCameraById(cameraId);

      if (!camera || !camera.isActive) {
        return res.status(404).json({
          data: null,
          message: 'Camera not found or inactive',
        });
      }

      // Serve HLS playlist
      const hlsPath = await this.camera.getHLSPlaylist(cameraId);
      
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(hlsPath);
    } catch (error) {
      next(error);
    }
  };

  public getLiveSegment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.id;
      const segment = req.params.segment;
      
      const segmentPath = await this.camera.getHLSSegment(cameraId, segment);
      
      res.setHeader('Content-Type', 'video/mp2t');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(segmentPath);
    } catch (error) {
      next(error);
    }
  };
}