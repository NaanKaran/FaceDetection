import { Service } from 'typedi';
import { CameraModel, ICamera } from '@/models/camera.model';
import { CreateCameraDto, UpdateCameraDto, CameraConnectionTestDto } from '@/dtos/camera.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';
import axios from 'axios';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface CameraListResponse {
  cameras: ICamera[];
  total: number;
  page: number;
  limit: number;
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  details?: any;
}

@Service()
export class CameraService {
  /**
   * Create a new camera
   */
  public async createCamera(cameraData: CreateCameraDto): Promise<ICamera> {
    try {
      // Check if camera name already exists
      const existingCamera = await CameraModel.findOne({ name: cameraData.name });
      if (existingCamera) {
        throw new HttpException(409, 'Camera name already exists');
      }

      // Test connection before creating
      const connectionTest = await this.testConnection({
        connectionString: cameraData.connectionString,
        type: cameraData.type,
      });

      if (!connectionTest.success) {
        logger.warn(`Camera connection test failed but creating anyway: ${connectionTest.message}`);
      }

      const camera = new CameraModel(cameraData);
      if (connectionTest.success) {
        camera.lastConnected = new Date();
      }

      await camera.save();

      logger.info(`Camera created: ${camera.name} (${camera._id})`);
      return camera;
    } catch (error) {
      logger.error(`Error creating camera: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to create camera');
    }
  }

  /**
   * Get all cameras with pagination and filtering
   */
  public async getCameras(page: number = 1, limit: number = 10, type?: string, isActive?: boolean): Promise<CameraListResponse> {
    try {
      const skip = (page - 1) * limit;
      const query: any = {};

      if (type) {
        query.type = type;
      }
      if (isActive !== undefined) {
        query.isActive = isActive;
      }

      const [cameras, total] = await Promise.all([
        CameraModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        CameraModel.countDocuments(query),
      ]);

      return {
        cameras: cameras as ICamera[],
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error(`Error getting cameras: ${error.message}`);
      throw new HttpException(500, 'Failed to get cameras');
    }
  }

  /**
   * Get camera by ID
   */
  public async getCameraById(cameraId: string): Promise<ICamera> {
    try {
      const camera = await CameraModel.findById(cameraId);
      if (!camera) {
        throw new HttpException(404, 'Camera not found');
      }
      return camera;
    } catch (error) {
      logger.error(`Error getting camera: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get camera');
    }
  }

  /**
   * Update camera
   */
  public async updateCamera(cameraId: string, updateData: UpdateCameraDto): Promise<ICamera> {
    try {
      const camera = await CameraModel.findById(cameraId);
      if (!camera) {
        throw new HttpException(404, 'Camera not found');
      }

      // Check if new name conflicts with existing camera
      if (updateData.name && updateData.name !== camera.name) {
        const existingCamera = await CameraModel.findOne({
          name: updateData.name,
          _id: { $ne: cameraId },
        });
        if (existingCamera) {
          throw new HttpException(409, 'Camera name already exists');
        }
      }

      // Test new connection string if provided
      if (updateData.connectionString && updateData.connectionString !== camera.connectionString) {
        const connectionTest = await this.testConnection({
          connectionString: updateData.connectionString,
          type: updateData.type || camera.type,
        });

        if (!connectionTest.success) {
          logger.warn(`Camera connection test failed but updating anyway: ${connectionTest.message}`);
        } else {
          updateData = { ...updateData, lastConnected: new Date() } as any;
        }
      }

      Object.assign(camera, updateData);
      await camera.save();

      logger.info(`Camera updated: ${camera.name} (${camera._id})`);
      return camera;
    } catch (error) {
      logger.error(`Error updating camera: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to update camera');
    }
  }

  /**
   * Delete camera
   */
  public async deleteCamera(cameraId: string): Promise<void> {
    try {
      const camera = await CameraModel.findById(cameraId);
      if (!camera) {
        throw new HttpException(404, 'Camera not found');
      }

      // TODO: Check if camera is used in any active events
      // For now, we'll allow deletion but should add this check

      await CameraModel.deleteOne({ _id: cameraId });

      logger.info(`Camera deleted: ${camera.name} (${cameraId})`);
    } catch (error) {
      logger.error(`Error deleting camera: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to delete camera');
    }
  }

  /**
   * Test camera connection
   */
  public async testConnection(testData: CameraConnectionTestDto): Promise<ConnectionTestResult> {
    try {
      const { connectionString, type } = testData;

      switch (type) {
        case 'webcam':
          return this.testWebcamConnection(connectionString);

        case 'rtsp':
          return this.testRtspConnection(connectionString);

        case 'ip_camera':
          return this.testIpCameraConnection(connectionString);

        default:
          return {
            success: false,
            message: 'Unsupported camera type',
          };
      }
    } catch (error) {
      logger.error(`Error testing camera connection: ${error.message}`);
      return {
        success: false,
        message: `Connection test failed: ${error.message}`,
      };
    }
  }

  /**
   * Test webcam connection
   */
  private testWebcamConnection(connectionString: string): ConnectionTestResult {
    // For webcam (usually just a device number like '0'), we can't really test the connection
    // without actually opening the device, which would require opencv
    const deviceNumber = parseInt(connectionString, 10);

    if (isNaN(deviceNumber) || deviceNumber < 0) {
      return {
        success: false,
        message: 'Invalid webcam device number. Should be a non-negative integer (e.g., 0, 1, 2)',
      };
    }

    return {
      success: true,
      message: `Webcam device ${deviceNumber} configured successfully`,
    };
  }

  /**
   * Test RTSP connection
   */
  private async testRtspConnection(connectionString: string): Promise<ConnectionTestResult> {
    try {
      // Basic RTSP URL validation
      if (!connectionString.startsWith('rtsp://')) {
        return {
          success: false,
          message: 'RTSP URL must start with rtsp://',
        };
      }

      // Parse URL to validate format
      try {
        const url = new URL(connectionString);
        if (url.protocol !== 'rtsp:') {
          throw new Error('Invalid RTSP protocol');
        }
      } catch (urlError) {
        return {
          success: false,
          message: 'Invalid RTSP URL format',
        };
      }

      // For a real test, we would need to use a library like node-ffmpeg
      // For now, we'll just validate the URL format
      return {
        success: true,
        message: 'RTSP URL format is valid. Connection test skipped (requires ffmpeg).',
      };
    } catch (error) {
      return {
        success: false,
        message: `RTSP connection test failed: ${error.message}`,
      };
    }
  }

  /**
   * Test IP camera connection (usually HTTP/HTTPS)
   */
  private async testIpCameraConnection(connectionString: string): Promise<ConnectionTestResult> {
    try {
      if (!connectionString.startsWith('http://') && !connectionString.startsWith('https://')) {
        return {
          success: false,
          message: 'IP camera URL must start with http:// or https://',
        };
      }

      // Test HTTP connection with timeout
      const response = await axios.get(connectionString, {
        timeout: 5000,
        validateStatus: status => status < 500, // Accept any status < 500
        responseType: 'stream',
      });

      // Close the stream immediately
      if (response.data && typeof response.data.destroy === 'function') {
        response.data.destroy();
      }

      return {
        success: true,
        message: `IP camera connection successful (HTTP ${response.status})`,
        details: {
          status: response.status,
          headers: response.headers,
        },
      };
    } catch (error) {
      let message = 'IP camera connection failed';

      if (error.code === 'ENOTFOUND') {
        message = 'IP camera host not found';
      } else if (error.code === 'ECONNREFUSED') {
        message = 'Connection refused by IP camera';
      } else if (error.code === 'ETIMEDOUT') {
        message = 'Connection to IP camera timed out';
      } else if (error.response) {
        message = `IP camera returned HTTP ${error.response.status}`;
      }

      return {
        success: false,
        message,
        details: {
          error: error.message,
          code: error.code,
        },
      };
    }
  }

  /**
   * Get active cameras for live streaming
   */
  public async getActiveCameras(): Promise<ICamera[]> {
    try {
      const cameras = await CameraModel.find({ isActive: true }).lean();
      return cameras as ICamera[];
    } catch (error) {
      logger.error(`Error getting active cameras: ${error.message}`);
      throw new HttpException(500, 'Failed to get active cameras');
    }
  }

  /**
   * Update camera last connected timestamp
   */
  public async updateLastConnected(cameraId: string): Promise<void> {
    try {
      await CameraModel.updateOne({ _id: cameraId }, { lastConnected: new Date() });
    } catch (error) {
      logger.error(`Error updating camera last connected: ${error.message}`);
    }
  }

  /**
   * Get cameras by IDs (for events)
   */
  public async getCamerasByIds(cameraIds: string[]): Promise<ICamera[]> {
    try {
      const cameras = await CameraModel.find({
        _id: { $in: cameraIds },
      }).lean();

      return cameras as ICamera[];
    } catch (error) {
      logger.error(`Error getting cameras by IDs: ${error.message}`);
      throw new HttpException(500, 'Failed to get cameras');
    }
  }

  // Store active streams
  private activeStreams: Map<string, any> = new Map();

  /**
   * Start live HLS stream from RTSP
   */
  public async startLiveStream(cameraId: string, rtspUrl: string): Promise<void> {
    try {
      // Stop existing stream if any
      if (this.activeStreams.has(cameraId)) {
        await this.stopLiveStream(cameraId);
      }

      const streamDir = path.join(process.cwd(), 'streams', cameraId);

      // Ensure stream directory exists
      if (!fs.existsSync(streamDir)) {
        fs.mkdirSync(streamDir, { recursive: true });
      }

      const playlistPath = path.join(streamDir, 'stream.m3u8');

      // FFmpeg command for RTSP to HLS conversion with low latency
      const ffmpegArgs = [
        '-i',
        rtspUrl,
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-tune',
        'zerolatency',
        '-g',
        '30',
        '-sc_threshold',
        '0',
        '-c:a',
        'aac',
        '-f',
        'hls',
        '-hls_time',
        '2',
        '-hls_list_size',
        '3',
        '-hls_flags',
        'delete_segments',
        '-hls_segment_filename',
        path.join(streamDir, 'segment_%03d.ts'),
        playlistPath,
      ];

      const ffmpeg = spawn('ffmpeg', ffmpegArgs);

      this.activeStreams.set(cameraId, {
        process: ffmpeg,
        streamDir,
        playlistPath,
        startTime: new Date(),
      });

      ffmpeg.on('error', error => {
        logger.error(`FFmpeg error for camera ${cameraId}: ${error.message}`);
        this.activeStreams.delete(cameraId);
      });

      ffmpeg.on('exit', code => {
        logger.info(`FFmpeg exited for camera ${cameraId} with code ${code}`);
        this.activeStreams.delete(cameraId);
      });

      logger.info(`Started live stream for camera ${cameraId}`);
    } catch (error) {
      logger.error(`Error starting live stream: ${error.message}`);
      throw new HttpException(500, 'Failed to start live stream');
    }
  }

  /**
   * Stop live stream
   */
  public async stopLiveStream(cameraId: string): Promise<void> {
    const stream = this.activeStreams.get(cameraId);
    if (stream) {
      try {
        stream.process.kill('SIGTERM');
        this.activeStreams.delete(cameraId);

        // Clean up stream files
        if (fs.existsSync(stream.streamDir)) {
          const files = fs.readdirSync(stream.streamDir);
          for (const file of files) {
            fs.unlinkSync(path.join(stream.streamDir, file));
          }
          fs.rmdirSync(stream.streamDir);
        }

        logger.info(`Stopped live stream for camera ${cameraId}`);
      } catch (error) {
        logger.error(`Error stopping live stream: ${error.message}`);
      }
    }
  }

  /**
   * Get HLS playlist path
   */
  public async getHLSPlaylist(cameraId: string): Promise<string> {
    const stream = this.activeStreams.get(cameraId);
    if (!stream || !fs.existsSync(stream.playlistPath)) {
      throw new HttpException(404, 'Stream not found or not ready');
    }
    return stream.playlistPath;
  }

  /**
   * Get HLS segment path
   */
  public async getHLSSegment(cameraId: string, segmentName: string): Promise<string> {
    const stream = this.activeStreams.get(cameraId);
    if (!stream) {
      throw new HttpException(404, 'Stream not found');
    }

    const segmentPath = path.join(stream.streamDir, segmentName);
    if (!fs.existsSync(segmentPath)) {
      throw new HttpException(404, 'Segment not found');
    }

    return segmentPath;
  }

  /**
   * Capture frame from RTSP stream using FFmpeg
   */
  public async captureFrameFromRTSP(rtspUrl: string): Promise<{ base64: string; timestamp: Date }> {
    return new Promise((resolve, reject) => {
      try {
        const timestamp = new Date();
        const tempDir = path.join(process.cwd(), 'temp');
        const tempFilePath = path.join(tempDir, `frame_${timestamp.getTime()}.jpg`);

        // Ensure temp directory exists
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }

        // FFmpeg command to capture a single frame
        const ffmpeg = spawn('ffmpeg', [
          '-rtsp_transport',
          'tcp',
          '-i',
          rtspUrl,
          '-vframes',
          '1',
          '-f',
          'image2',
          '-y', // Overwrite output file
          tempFilePath,
        ]);

        let stderr = '';
        ffmpeg.stderr.on('data', data => {
          stderr += data.toString();
        });

        ffmpeg.on('close', code => {
          if (code === 0) {
            try {
              // Read the captured frame and convert to base64
              const frameBuffer = fs.readFileSync(tempFilePath);
              const base64 = frameBuffer.toString('base64');

              // Clean up temp file
              fs.unlinkSync(tempFilePath);

              resolve({
                base64,
                timestamp,
              });
            } catch (readError) {
              logger.error(`Error reading captured frame: ${readError.message}`);
              reject(new HttpException(500, 'Failed to read captured frame'));
            }
          } else {
            logger.error(`FFmpeg failed with code ${code}: ${stderr}`);
            reject(new HttpException(500, 'Failed to capture frame from RTSP stream'));
          }
        });

        ffmpeg.on('error', error => {
          logger.error(`FFmpeg spawn error: ${error.message}`);
          reject(new HttpException(500, 'FFmpeg not available for frame capture'));
        });

        // Timeout after 10 seconds
        setTimeout(() => {
          ffmpeg.kill('SIGTERM');
          reject(new HttpException(408, 'Frame capture timeout'));
        }, 10000);
      } catch (error) {
        logger.error(`Error in RTSP frame capture: ${error.message}`);
        reject(new HttpException(500, 'RTSP frame capture failed'));
      }
    });
  }
}
