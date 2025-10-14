import { Service } from 'typedi';
import { EventModel, IEvent } from '@/models/event.model';
import { DynamicUserModel } from '@/models/dynamic-user.model';
import { CameraModel } from '@/models/camera.model';
import { AttendanceModel } from '@/models/attendance.model';
import { CreateEventDto, UpdateEventDto, EventQueryDto } from '@/dtos/event.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';
import { Types } from 'mongoose';

export interface EventListResponse {
  events: IEvent[];
  total: number;
  page: number;
  limit: number;
}

export interface EventWithDetails extends IEvent {
  assignedUserDetails?: any[];
  assignedCameraDetails?: any[];
  attendanceStats?: {
    totalUsers: number;
    presentUsers: number;
    absentUsers: number;
    lateUsers: number;
  };
}

@Service()
export class EventService {
  /**
   * Create a new event
   */
  public async createEvent(eventData: CreateEventDto): Promise<IEvent> {
    try {
      // Validate start and end times
      const startTime = new Date(eventData.startTime);
      const endTime = new Date(eventData.endTime);

      if (startTime >= endTime) {
        throw new HttpException(400, 'Start time must be before end time');
      }

      // Allow a grace period of 2 minutes to account for network latency and timing differences
      const now = new Date();
      const gracePeriodMinutes = 2;
      const gracePeriod = new Date(now.getTime() - gracePeriodMinutes * 60 * 1000);

      if (startTime < gracePeriod) {
        throw new HttpException(400, `Start time cannot be more than ${gracePeriodMinutes} minutes in the past`);
      }

      // Validate assigned users exist
      const existingUsers = await DynamicUserModel.find({
        _id: { $in: eventData.assignedUsers },
      });

      if (existingUsers.length !== eventData.assignedUsers.length) {
        throw new HttpException(400, 'Some assigned users do not exist');
      }

      // Validate assigned cameras exist and are active
      const existingCameras = await CameraModel.find({
        _id: { $in: eventData.assignedCameras },
        isActive: true,
      });

      if (existingCameras.length !== eventData.assignedCameras.length) {
        throw new HttpException(400, 'Some assigned cameras do not exist or are inactive');
      }

      // Create event
      const event = new EventModel({
        ...eventData,
        startTime,
        endTime,
        assignedCameras: eventData.assignedCameras.map(id => new Types.ObjectId(id)),
      });

      await event.save();

      // Create attendance records for all assigned users
      await this.createAttendanceRecords(event._id.toString(), eventData.assignedUsers);

      logger.info(`Event created: ${event.name} (${event._id})`);
      return event;
    } catch (error) {
      logger.error(`Error creating event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to create event');
    }
  }

  /**
   * Get events with filtering and pagination
   */
  public async getEvents(queryDto: EventQueryDto): Promise<EventListResponse> {
    try {
      const { status, type, createdBy, startDate, endDate, page = 1, limit = 10 } = queryDto;

      const skip = (page - 1) * limit;
      const query: any = {};

      if (status) {
        query.status = status;
      }
      if (type) {
        query.type = type;
      }
      if (createdBy) {
        query.createdBy = createdBy;
      }

      // Date range filtering
      if (startDate || endDate) {
        query.startTime = {};
        if (startDate) {
          query.startTime.$gte = new Date(startDate);
        }
        if (endDate) {
          query.startTime.$lte = new Date(endDate);
        }
      }

      const [events, total] = await Promise.all([
        EventModel.find(query).populate('assignedCameras', 'name type location').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        EventModel.countDocuments(query),
      ]);

      return {
        events: events as IEvent[],
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error(`Error getting events: ${error.message}`);
      throw new HttpException(500, 'Failed to get events');
    }
  }

  /**
   * Get event by ID with full details
   */
  public async getEventById(eventId: string): Promise<EventWithDetails> {
    try {
      const event = (await EventModel.findById(eventId).populate('assignedCameras').lean()) as EventWithDetails;

      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      // Get assigned user details
      const assignedUsers = await DynamicUserModel.find({
        _id: { $in: event.assignedUsers },
      }).lean();

      // Get attendance statistics
      const attendanceStats = await this.getEventAttendanceStats(eventId);

      return {
        ...event,
        assignedUserDetails: assignedUsers,
        attendanceStats,
      };
    } catch (error) {
      logger.error(`Error getting event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get event');
    }
  }

  /**
   * Update event
   */
  public async updateEvent(eventId: string, updateData: UpdateEventDto): Promise<IEvent> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      // Don't allow updating active events
      if (event.status === 'active' && updateData.status !== 'completed' && updateData.status !== 'cancelled') {
        throw new HttpException(400, 'Cannot modify active events except to complete or cancel them');
      }

      // Validate time changes
      if (updateData.startTime || updateData.endTime) {
        const startTime = updateData.startTime ? new Date(updateData.startTime) : event.startTime;
        const endTime = updateData.endTime ? new Date(updateData.endTime) : event.endTime;

        if (startTime >= endTime) {
          throw new HttpException(400, 'Start time must be before end time');
        }

        // Allow a grace period of 2 minutes to account for network latency and timing differences
        if (event.status === 'scheduled') {
          const now = new Date();
          const gracePeriodMinutes = 2;
          const gracePeriod = new Date(now.getTime() - gracePeriodMinutes * 60 * 1000);

          if (startTime < gracePeriod) {
            throw new HttpException(400, `Start time cannot be more than ${gracePeriodMinutes} minutes in the past for scheduled events`);
          }
        }
      }

      // Validate assigned users if updated
      if (updateData.assignedUsers) {
        const existingUsers = await DynamicUserModel.find({
          _id: { $in: updateData.assignedUsers },
        });

        if (existingUsers.length !== updateData.assignedUsers.length) {
          throw new HttpException(400, 'Some assigned users do not exist');
        }
      }

      // Validate assigned cameras if updated
      if (updateData.assignedCameras) {
        const existingCameras = await CameraModel.find({
          _id: { $in: updateData.assignedCameras },
          isActive: true,
        });

        if (existingCameras.length !== updateData.assignedCameras.length) {
          throw new HttpException(400, 'Some assigned cameras do not exist or are inactive');
        }

        updateData = {
          ...updateData,
          assignedCameras: updateData.assignedCameras.map(id => new Types.ObjectId(id)) as any,
        };
      }

      Object.assign(event, updateData);
      await event.save();

      // Update attendance records if users changed
      if (updateData.assignedUsers) {
        await this.updateAttendanceRecords(eventId, updateData.assignedUsers);
      }

      logger.info(`Event updated: ${event.name} (${eventId})`);
      return event;
    } catch (error) {
      logger.error(`Error updating event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to update event');
    }
  }

  /**
   * Delete event
   */
  public async deleteEvent(eventId: string): Promise<void> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      // Don't allow deleting active events
      if (event.status === 'active') {
        throw new HttpException(400, 'Cannot delete active events. Cancel them first.');
      }

      // Delete associated attendance records
      await AttendanceModel.deleteMany({ eventId: new Types.ObjectId(eventId) });

      // Delete the event
      await EventModel.deleteOne({ _id: eventId });

      logger.info(`Event deleted: ${event.name} (${eventId})`);
    } catch (error) {
      logger.error(`Error deleting event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to delete event');
    }
  }

  /**
   * Start an event (change status to active)
   */
  public async startEvent(eventId: string): Promise<IEvent> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      if (event.status !== 'scheduled') {
        throw new HttpException(400, 'Only scheduled events can be started');
      }

      event.status = 'active';
      await event.save();

      logger.info(`Event started: ${event.name} (${eventId})`);
      return event;
    } catch (error) {
      logger.error(`Error starting event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to start event');
    }
  }

  /**
   * Complete an event
   */
  public async completeEvent(eventId: string): Promise<IEvent> {
    try {
      const event = await EventModel.findById(eventId);
      if (!event) {
        throw new HttpException(404, 'Event not found');
      }

      if (event.status !== 'active') {
        throw new HttpException(400, 'Only active events can be completed');
      }

      event.status = 'completed';
      await event.save();

      logger.info(`Event completed: ${event.name} (${eventId})`);
      return event;
    } catch (error) {
      logger.error(`Error completing event: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to complete event');
    }
  }

  /**
   * Get active events
   */
  public async getActiveEvents(): Promise<IEvent[]> {
    try {
      const events = await EventModel.find({ status: 'active' }).populate('assignedCameras').lean();

      return events as IEvent[];
    } catch (error) {
      logger.error(`Error getting active events: ${error.message}`);
      throw new HttpException(500, 'Failed to get active events');
    }
  }

  /**
   * Get events by camera ID
   */
  public async getEventsByCamera(cameraId: string): Promise<IEvent[]> {
    try {
      const events = await EventModel.find({
        assignedCameras: new Types.ObjectId(cameraId),
        status: { $in: ['scheduled', 'active'] },
      }).lean();

      return events as IEvent[];
    } catch (error) {
      logger.error(`Error getting events by camera: ${error.message}`);
      throw new HttpException(500, 'Failed to get events by camera');
    }
  }

  /**
   * Create attendance records for all assigned users
   */
  private async createAttendanceRecords(eventId: string, userIds: string[]): Promise<void> {
    try {
      // Get user details
      const users = await DynamicUserModel.find({
        _id: { $in: userIds },
      });

      const attendanceRecords = users.map(user => ({
        eventId: new Types.ObjectId(eventId),
        userId: user._id.toString(),
        userName: user.userData.name || user.userData.fullName || `User ${user._id}`,
        status: 'absent',
        detectionData: [],
        totalDetections: 0,
        averageConfidence: 0,
        minutesPresent: 0,
        isManualOverride: false,
      }));

      await AttendanceModel.insertMany(attendanceRecords);
      logger.info(`Created ${attendanceRecords.length} attendance records for event ${eventId}`);
    } catch (error) {
      logger.error(`Error creating attendance records: ${error.message}`);
      throw error;
    }
  }

  /**
   * Update attendance records when event users change
   */
  private async updateAttendanceRecords(eventId: string, newUserIds: string[]): Promise<void> {
    try {
      // Get existing attendance records
      const existingAttendance = await AttendanceModel.find({ eventId: new Types.ObjectId(eventId) });
      const existingUserIds = existingAttendance.map(a => a.userId);

      // Find users to add and remove
      const usersToAdd = newUserIds.filter(id => !existingUserIds.includes(id));
      const usersToRemove = existingUserIds.filter(id => !newUserIds.includes(id));

      // Remove attendance records for removed users
      if (usersToRemove.length > 0) {
        await AttendanceModel.deleteMany({
          eventId: new Types.ObjectId(eventId),
          userId: { $in: usersToRemove },
        });
        logger.info(`Removed ${usersToRemove.length} attendance records for event ${eventId}`);
      }

      // Add attendance records for new users
      if (usersToAdd.length > 0) {
        await this.createAttendanceRecords(eventId, usersToAdd);
      }
    } catch (error) {
      logger.error(`Error updating attendance records: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get attendance statistics for an event
   */
  private async getEventAttendanceStats(eventId: string) {
    try {
      const stats = await AttendanceModel.aggregate([
        { $match: { eventId: new Types.ObjectId(eventId) } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]);

      const result = {
        totalUsers: 0,
        presentUsers: 0,
        absentUsers: 0,
        lateUsers: 0,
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
        }
      });

      return result;
    } catch (error) {
      logger.error(`Error getting attendance stats: ${error.message}`);
      return {
        totalUsers: 0,
        presentUsers: 0,
        absentUsers: 0,
        lateUsers: 0,
      };
    }
  }
}
