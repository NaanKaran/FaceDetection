import { Service } from 'typedi';
import { DynamicUserModel, IDynamicUser } from '@/models/dynamic-user.model';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import FormData from 'form-data';

export interface FaceSyncResult {
  totalUsers: number;
  successfulSync: number;
  failedSync: number;
  errors: Array<{
    userId: string;
    error: string;
  }>;
}

@Service()
export class FaceSyncService {
  private faceDetectionServiceUrl = process.env.FACE_DETECTION_SERVICE_URL || 'http://localhost:8000';

  /**
   * Sync all users with face images to face-detection-service
   */
  public async syncUsersWithFaceService(tenantId?: string): Promise<FaceSyncResult> {
    try {
      const query: any = { isActive: true };
      if (tenantId) {
        query.tenantId = tenantId;
      }

      // Find all active users
      const users = await DynamicUserModel.find(query).lean();
      
      logger.info(`Starting face sync for ${users.length} users`);

      const result: FaceSyncResult = {
        totalUsers: users.length,
        successfulSync: 0,
        failedSync: 0,
        errors: []
      };

      // Process users in batches to avoid overwhelming the face service
      const batchSize = 10;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        await this.processBatch(batch, result);
        
        // Small delay between batches
        if (i + batchSize < users.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      logger.info(`Face sync completed. Success: ${result.successfulSync}, Failed: ${result.failedSync}`);
      return result;
    } catch (error) {
      logger.error(`Error syncing users with face service: ${error.message}`);
      throw new HttpException(500, 'Failed to sync users with face service');
    }
  }

  /**
   * Sync a specific user to face-detection-service
   */
  public async syncUserToFaceService(userId: string): Promise<{
    success: boolean;
    message: string;
    faceId?: string;
  }> {
    try {
      const user = await DynamicUserModel.findById(userId);
      if (!user) {
        throw new HttpException(404, 'User not found');
      }

      // Look for face image in user data
      const faceImagePath = this.extractFaceImagePath(user);
      if (!faceImagePath) {
        return {
          success: false,
          message: 'No face image found for user'
        };
      }

      // Check if image file exists
      if (!fs.existsSync(faceImagePath)) {
        return {
          success: false,
          message: `Face image file not found: ${faceImagePath}`
        };
      }

      // Register face with face-detection-service
      const registrationResult = await this.registerFaceWithService(user, faceImagePath);
      
      if (registrationResult.success) {
        logger.info(`Successfully synced user ${userId} to face service with face ID: ${registrationResult.faceId}`);
        return {
          success: true,
          message: 'User successfully synced to face service',
          faceId: registrationResult.faceId
        };
      } else {
        return {
          success: false,
          message: registrationResult.message
        };
      }
    } catch (error) {
      logger.error(`Error syncing user to face service: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to sync user to face service');
    }
  }

  /**
   * Remove user from face-detection-service
   */
  public async removeUserFromFaceService(userId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const response = await axios.delete(`${this.faceDetectionServiceUrl}/api/v1/faces/user/${userId}`, {
        timeout: 10000
      });

      if (response.status === 200) {
        logger.info(`User ${userId} removed from face service`);
        return {
          success: true,
          message: 'User removed from face service'
        };
      } else {
        return {
          success: false,
          message: `Failed to remove user from face service: ${response.statusText}`
        };
      }
    } catch (error) {
      logger.error(`Error removing user from face service: ${error.message}`);
      return {
        success: false,
        message: `Error removing user from face service: ${error.message}`
      };
    }
  }

  /**
   * Check face service health
   */
  public async checkFaceServiceHealth(): Promise<{
    isHealthy: boolean;
    message: string;
    stats?: any;
  }> {
    try {
      const [healthResponse, statsResponse] = await Promise.allSettled([
        axios.get(`${this.faceDetectionServiceUrl}/health`, { timeout: 5000 }),
        axios.get(`${this.faceDetectionServiceUrl}/api/v1/faces/stats`, { timeout: 5000 })
      ]);

      const isHealthy = healthResponse.status === 'fulfilled' && healthResponse.value.status === 200;
      
      let stats = undefined;
      if (statsResponse.status === 'fulfilled') {
        stats = statsResponse.value.data;
      }

      return {
        isHealthy,
        message: isHealthy ? 'Face service is healthy' : 'Face service is not responding',
        stats
      };
    } catch (error) {
      return {
        isHealthy: false,
        message: `Face service health check failed: ${error.message}`
      };
    }
  }

  /**
   * Process a batch of users for face sync
   */
  private async processBatch(users: IDynamicUser[], result: FaceSyncResult): Promise<void> {
    const promises = users.map(async (user) => {
      try {
        const syncResult = await this.syncUserToFaceService(user._id.toString());
        if (syncResult.success) {
          result.successfulSync++;
        } else {
          result.failedSync++;
          result.errors.push({
            userId: user._id.toString(),
            error: syncResult.message
          });
        }
      } catch (error) {
        result.failedSync++;
        result.errors.push({
          userId: user._id.toString(),
          error: error.message
        });
      }
    });

    await Promise.all(promises);
  }

  /**
   * Extract face image path from user data
   */
  private extractFaceImagePath(user: IDynamicUser): string | null {
    const userData = user.userData;
    
    // Common field names for face images
    const faceImageFields = [
      'faceImage',
      'face_image',
      'photo',
      'profileImage',
      'profile_image',
      'image',
      'picture'
    ];

    for (const field of faceImageFields) {
      if (userData[field] && typeof userData[field] === 'string') {
        // Check if it's a file path
        if (userData[field].startsWith('/') || userData[field].includes('uploads/')) {
          return userData[field];
        }
        
        // Check if it's a filename in uploads directory
        const uploadPath = path.join(process.cwd(), 'uploads', userData[field]);
        if (fs.existsSync(uploadPath)) {
          return uploadPath;
        }
      }
    }

    return null;
  }

  /**
   * Register face with face-detection-service
   */
  private async registerFaceWithService(user: IDynamicUser, imagePath: string): Promise<{
    success: boolean;
    message: string;
    faceId?: string;
  }> {
    try {
      // Create form data
      const form = new FormData();
      form.append('user_id', user._id.toString());
      form.append('name', this.extractUserName(user));
      form.append('file', fs.createReadStream(imagePath));
      
      // Add metadata
      const metadata = {
        tenantId: user.tenantId,
        schemaId: user.schemaId.toString(),
        importBatch: user.importBatch
      };
      form.append('metadata', JSON.stringify(metadata));

      const response = await axios.post(
        `${this.faceDetectionServiceUrl}/api/v1/faces/register`,
        form,
        {
          headers: {
            ...form.getHeaders(),
          },
          timeout: 30000
        }
      );

      if (response.status === 200 && response.data.face_id) {
        return {
          success: true,
          message: response.data.message || 'Face registered successfully',
          faceId: response.data.face_id
        };
      } else {
        return {
          success: false,
          message: response.data.message || 'Failed to register face'
        };
      }
    } catch (error) {
      logger.error(`Error registering face with service: ${error.message}`);
      return {
        success: false,
        message: `Registration failed: ${error.message}`
      };
    }
  }

  /**
   * Extract user name from user data
   */
  private extractUserName(user: IDynamicUser): string {
    const userData = user.userData;
    
    // Try different field names for user name
    const nameFields = ['name', 'fullName', 'full_name', 'displayName', 'firstName', 'first_name'];
    
    for (const field of nameFields) {
      if (userData[field] && typeof userData[field] === 'string') {
        return userData[field];
      }
    }

    // Combine first and last name if available
    if (userData.firstName && userData.lastName) {
      return `${userData.firstName} ${userData.lastName}`;
    }
    
    if (userData.first_name && userData.last_name) {
      return `${userData.first_name} ${userData.last_name}`;
    }

    // Fallback to user ID
    return `User ${user._id}`;
  }

  /**
   * Get face sync statistics
   */
  public async getFaceSyncStats(): Promise<{
    totalUsers: number;
    usersWithFaceImages: number;
    syncedUsers: number;
    lastSyncTime?: Date;
  }> {
    try {
      // This would require storing sync status in the database
      // For now, we'll return basic stats
      const totalUsers = await DynamicUserModel.countDocuments({ isActive: true });
      
      // Count users with face images (approximation)
      const usersWithImages = await DynamicUserModel.countDocuments({
        isActive: true,
        $or: [
          { 'userData.faceImage': { $exists: true, $ne: null } },
          { 'userData.face_image': { $exists: true, $ne: null } },
          { 'userData.photo': { $exists: true, $ne: null } },
          { 'userData.image': { $exists: true, $ne: null } }
        ]
      });

      // Get stats from face service
      const faceServiceHealth = await this.checkFaceServiceHealth();
      const syncedUsers = faceServiceHealth.stats?.total_users || 0;

      return {
        totalUsers,
        usersWithFaceImages: usersWithImages,
        syncedUsers,
        // lastSyncTime would come from a sync log table
      };
    } catch (error) {
      logger.error(`Error getting face sync stats: ${error.message}`);
      return {
        totalUsers: 0,
        usersWithFaceImages: 0,
        syncedUsers: 0
      };
    }
  }
}