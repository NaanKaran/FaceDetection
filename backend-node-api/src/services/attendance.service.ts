import { Service } from 'typedi';
import { AttendanceModel, IAttendance } from '@/models/attendance.model';
import { EventModel } from '@/models/event.model';
import { DynamicUserModel } from '@/models/dynamic-user.model';
import { CreateAttendanceDto, UpdateAttendanceDto, AttendanceQueryDto, MarkAttendanceDto, BulkUpdateAttendanceDto } from '@/dtos/attendance.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';
import { Types } from 'mongoose';
import axios from 'axios';

export interface AttendanceListResponse {
  attendances: IAttendance[];
  total: number;
  page: number;
  limit: number;
}

export interface FaceRecognitionResult {
  userId: string;
  confidence: number;
  faceId?: string;
  bbox?: number[];
  image?: string;
}

@Service()
export class AttendanceService {
  private faceDetectionServiceUrl = process.env.FACE_DETECTION_SERVICE_URL || 'http://localhost:8000';

  /**
   * Get attendance records with filtering and pagination
   */
  public async getAttendances(queryDto: AttendanceQueryDto): Promise<AttendanceListResponse> {
    try {
      const {
        eventId,
        userId,
        status,
        startDate,
        endDate,
        page = 1,
        limit = 10
      } = queryDto;

      const skip = (page - 1) * limit;
      const query: any = {};

      if (eventId) {
        query.eventId = new Types.ObjectId(eventId);
      }
      if (userId) {
        query.userId = userId;
      }
      if (status) {
        query.status = status;
      }

      // Date range filtering
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) {
          query.createdAt.$gte = new Date(startDate);
        }
        if (endDate) {
          query.createdAt.$lte = new Date(endDate);
        }
      }

      const [attendances, total] = await Promise.all([
        AttendanceModel.find(query)
          .populate('eventId', 'name type startTime endTime')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AttendanceModel.countDocuments(query)
      ]);

      return {
        attendances: attendances as IAttendance[],
        total,
        page,
        limit
      };
    } catch (error) {
      logger.error(`Error getting attendances: ${error.message}`);
      throw new HttpException(500, 'Failed to get attendances');
    }
  }

  /**
   * Get attendance by event and user
   */
  public async getAttendanceByEventAndUser(eventId: string, userId: string): Promise<IAttendance> {
    try {
      const attendance = await AttendanceModel.findOne({
        eventId: new Types.ObjectId(eventId),
        userId
      }).populate('eventId');

      if (!attendance) {
        throw new HttpException(404, 'Attendance record not found');
      }

      return attendance;
    } catch (error) {
      logger.error(`Error getting attendance: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get attendance');
    }
  }

  /**
   * Get all attendances for an event
   */
  public async getEventAttendances(eventId: string): Promise<IAttendance[]> {
    try {
      const attendances = await AttendanceModel.find({
        eventId: new Types.ObjectId(eventId)
      }).sort({ userName: 1 }).lean();

      return attendances as IAttendance[];
    } catch (error) {
      logger.error(`Error getting event attendances: ${error.message}`);
      throw new HttpException(500, 'Failed to get event attendances');
    }
  }

  /**
   * Update attendance record
   */
  public async updateAttendance(eventId: string, userId: string, updateData: UpdateAttendanceDto): Promise<IAttendance> {
    try {
      const attendance = await AttendanceModel.findOne({
        eventId: new Types.ObjectId(eventId),
        userId
      });

      if (!attendance) {
        throw new HttpException(404, 'Attendance record not found');
      }

      Object.assign(attendance, updateData);
      await attendance.save();

      logger.info(`Attendance updated for user ${userId} in event ${eventId}`);
      return attendance;
    } catch (error) {
      logger.error(`Error updating attendance: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to update attendance');
    }
  }

  /**
   * Mark attendance from face detection
   */
  public async markAttendanceFromDetection(markData: MarkAttendanceDto): Promise<{
    success: boolean;
    markedAttendances: string[];
    errors: string[];
  }> {
    try {
      const { eventId, detectionData } = markData;

      // Verify event exists and is active
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      if (event.status !== 'active') {
        throw new HttpException(400, 'Event is not active');
      }

      const markedAttendances: string[] = [];
      const errors: string[] = [];

      // Process each detection
      for (const detection of detectionData) {
        try {
          // Find user by face recognition
          const recognitionResults = await this.recognizeFace(detection.image || '');
          
          if (recognitionResults.length === 0) {
            errors.push(`No face recognized in detection from camera ${detection.cameraId}`);
            continue;
          }

          const bestMatch = recognitionResults[0];
          
          if (bestMatch.confidence < event.settings.requireMinConfidence) {
            errors.push(`Face confidence ${bestMatch.confidence} below threshold ${event.settings.requireMinConfidence}`);
            continue;
          }

          // Check if user is assigned to this event
          if (!event.assignedUsers.includes(bestMatch.userId)) {
            errors.push(`User ${bestMatch.userId} not assigned to this event`);
            continue;
          }

          // Update attendance record
          const attendance = await AttendanceModel.findOne({
            eventId: new Types.ObjectId(eventId),
            userId: bestMatch.userId
          });

          if (attendance) {
            // Add detection data
            attendance.detectionData.push({
              cameraId: new Types.ObjectId(detection.cameraId),
              detectedAt: new Date(detection.detectedAt),
              confidence: bestMatch.confidence,
              faceId: bestMatch.faceId,
              bbox: bestMatch.bbox,
              image: detection.image
            } as any);

            // Update status if not manually overridden
            if (!attendance.isManualOverride && attendance.status === 'absent') {
              const eventStart = new Date(event.startTime);
              const detectionTime = new Date(detection.detectedAt);
              const minutesLate = Math.max(0, Math.floor((detectionTime.getTime() - eventStart.getTime()) / (1000 * 60)));

              if (minutesLate > event.settings.maxLateJoinMinutes) {
                attendance.status = 'late';
              } else {
                attendance.status = 'present';
              }
            }

            await attendance.save();
            markedAttendances.push(bestMatch.userId);
            
            logger.info(`Attendance marked for user ${bestMatch.userId} in event ${eventId} (confidence: ${bestMatch.confidence})`);
          }
        } catch (detectionError) {
          errors.push(`Error processing detection: ${detectionError.message}`);
        }
      }

      return {
        success: markedAttendances.length > 0,
        markedAttendances,
        errors
      };
    } catch (error) {
      logger.error(`Error marking attendance from detection: ${error.message}`);
      throw new HttpException(500, 'Failed to mark attendance');
    }
  }

  /**
   * Bulk update attendance status
   */
  public async bulkUpdateAttendance(updateData: BulkUpdateAttendanceDto): Promise<{
    success: boolean;
    updatedCount: number;
    errors: string[];
  }> {
    try {
      const { eventId, userIds, status, reason, updatedBy } = updateData;

      // Verify event exists
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      const errors: string[] = [];
      let updatedCount = 0;

      for (const userId of userIds) {
        try {
          const attendance = await AttendanceModel.findOne({
            eventId: new Types.ObjectId(eventId),
            userId
          });

          if (attendance) {
            attendance.status = status;
            attendance.isManualOverride = true;
            attendance.manualOverrideReason = reason;
            attendance.manualOverrideBy = updatedBy;

            await attendance.save();
            updatedCount++;
          } else {
            errors.push(`Attendance record not found for user ${userId}`);
          }
        } catch (updateError) {
          errors.push(`Error updating attendance for user ${userId}: ${updateError.message}`);
        }
      }

      logger.info(`Bulk updated ${updatedCount} attendance records for event ${eventId}`);

      return {
        success: updatedCount > 0,
        updatedCount,
        errors
      };
    } catch (error) {
      logger.error(`Error bulk updating attendance: ${error.message}`);
      throw new HttpException(500, 'Failed to bulk update attendance');
    }
  }

  /**
   * Get attendance statistics for an event
   */
  public async getEventAttendanceStats(eventId: string): Promise<{
    totalUsers: number;
    presentUsers: number;
    absentUsers: number;
    lateUsers: number;
    partialUsers: number;
    attendanceRate: number;
  }> {
    try {
      const stats = await AttendanceModel.aggregate([
        { $match: { eventId: new Types.ObjectId(eventId) } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]);

      const result = {
        totalUsers: 0,
        presentUsers: 0,
        absentUsers: 0,
        lateUsers: 0,
        partialUsers: 0,
        attendanceRate: 0
      };

      stats.forEach(stat => {
        result.totalUsers += stat.count;
        switch (stat._id) {
          case 'present':
            result.presentUsers = stat.count;
            break;
          case 'absent':
            result.absentUsers = stat.count;
            break;
          case 'late':
            result.lateUsers = stat.count;
            break;
          case 'partial':
            result.partialUsers = stat.count;
            break;
        }
      });

      // Calculate attendance rate (present + late + partial)
      const attendingUsers = result.presentUsers + result.lateUsers + result.partialUsers;
      result.attendanceRate = result.totalUsers > 0 ? Math.round((attendingUsers / result.totalUsers) * 100) : 0;

      return result;
    } catch (error) {
      logger.error(`Error getting attendance stats: ${error.message}`);
      throw new HttpException(500, 'Failed to get attendance statistics');
    }
  }

  /**
   * Get user attendance history
   */
  public async getUserAttendanceHistory(
    userId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<AttendanceListResponse> {
    try {
      const skip = (page - 1) * limit;

      const [attendances, total] = await Promise.all([
        AttendanceModel.find({ userId })
          .populate('eventId', 'name type startTime endTime location')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AttendanceModel.countDocuments({ userId })
      ]);

      return {
        attendances: attendances as IAttendance[],
        total,
        page,
        limit
      };
    } catch (error) {
      logger.error(`Error getting user attendance history: ${error.message}`);
      throw new HttpException(500, 'Failed to get user attendance history');
    }
  }

  /**
   * Export attendance data for an event
   */
  public async exportEventAttendance(eventId: string): Promise<{
    eventName: string;
    eventDate: Date;
    attendanceData: Array<{
      userId: string;
      userName: string;
      status: string;
      firstDetected?: Date;
      lastDetected?: Date;
      totalDetections: number;
      averageConfidence: number;
      minutesPresent: number;
      isManualOverride: boolean;
      notes?: string;
    }>;
  }> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      const attendances = await AttendanceModel.find({
        eventId: new Types.ObjectId(eventId)
      }).sort({ userName: 1 }).lean();

      const attendanceData = attendances.map(attendance => ({
        userId: attendance.userId,
        userName: attendance.userName,
        status: attendance.status,
        firstDetected: attendance.firstDetected,
        lastDetected: attendance.lastDetected,
        totalDetections: attendance.totalDetections,
        averageConfidence: attendance.averageConfidence,
        minutesPresent: attendance.minutesPresent,
        isManualOverride: attendance.isManualOverride,
        notes: attendance.notes
      }));

      return {
        eventName: event.name,
        eventDate: event.startTime,
        attendanceData
      };
    } catch (error) {
      logger.error(`Error exporting attendance data: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to export attendance data');
    }
  }

  /**
   * Recognize face using face-detection-service
   */
  private async recognizeFace(imageBase64: string): Promise<FaceRecognitionResult[]> {
    try {
      const response = await axios.post(`${this.faceDetectionServiceUrl}/api/v1/faces/recognize/base64`, {
        image_base64: imageBase64
      }, {
        timeout: 10000
      });

      if (response.data && response.data.results) {
        return response.data.results
          .filter((result: any) => result.is_match)
          .map((result: any) => ({
            userId: result.user_id,
            confidence: result.similarity_score,
            faceId: result.face_id,
            bbox: result.bbox
          }));
      }

      return [];
    } catch (error) {
      logger.error(`Error recognizing face: ${error.message}`);
      return [];
    }
  }

  /**
   * Process live camera feed for attendance marking
   */
  public async processLiveFeedForAttendance(
    eventId: string,
    cameraId: string,
    imageBase64: string
  ): Promise<{
    success: boolean;
    detectedFaces: number;
    recognizedFaces: number;
    markedAttendances: string[];
  }> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event || event.status !== 'active') {
        return {
          success: false,
          detectedFaces: 0,
          recognizedFaces: 0,
          markedAttendances: []
        };
      }

      // Recognize faces in the image
      const recognitionResults = await this.recognizeFace(imageBase64);
      const markedAttendances: string[] = [];

      for (const result of recognitionResults) {
        if (result.confidence >= event.settings.requireMinConfidence &&
            event.assignedUsers.includes(result.userId)) {
          
          // Mark attendance
          const markResult = await this.markAttendanceFromDetection({
            eventId,
            detectionData: [{
              cameraId,
              detectedAt: new Date().toISOString(),
              confidence: result.confidence,
              faceId: result.faceId,
              bbox: result.bbox,
              image: imageBase64
            }]
          });

          markedAttendances.push(...markResult.markedAttendances);
        }
      }

      return {
        success: true,
        detectedFaces: recognitionResults.length,
        recognizedFaces: recognitionResults.filter(r => r.confidence >= event.settings.requireMinConfidence).length,
        markedAttendances
      };
    } catch (error) {
      logger.error(`Error processing live feed for attendance: ${error.message}`);
      return {
        success: false,
        detectedFaces: 0,
        recognizedFaces: 0,
        markedAttendances: []
      };
    }
  }
}