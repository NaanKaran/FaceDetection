import { NextFunction, Request, Response } from 'express';
import { Container } from 'typedi';
import { AttendanceService } from '@services/attendance.service';
import { UpdateAttendanceDto, AttendanceQueryDto, MarkAttendanceDto, BulkUpdateAttendanceDto } from '@dtos/attendance.dto';

export class AttendanceController {
  public attendance = Container.get(AttendanceService);

  public getAttendances = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const queryDto: AttendanceQueryDto = {
        eventId: req.query.eventId as string,
        userId: req.query.userId as string,
        status: req.query.status as any,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
      };

      const result = await this.attendance.getAttendances(queryDto);
      
      res.status(200).json({
        data: result,
        message: 'findAll',
      });
    } catch (error) {
      next(error);
    }
  };

  public getAttendanceByEventAndUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { eventId, userId } = req.params;
      const attendance = await this.attendance.getAttendanceByEventAndUser(eventId, userId);

      res.status(200).json({
        data: attendance,
        message: 'findOne',
      });
    } catch (error) {
      next(error);
    }
  };

  public getEventAttendances = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.eventId;
      const attendances = await this.attendance.getEventAttendances(eventId);

      res.status(200).json({
        data: attendances,
        message: 'findByEvent',
      });
    } catch (error) {
      next(error);
    }
  };

  public updateAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { eventId, userId } = req.params;
      const updateData: UpdateAttendanceDto = req.body;
      const attendance = await this.attendance.updateAttendance(eventId, userId, updateData);

      res.status(200).json({
        data: attendance,
        message: 'updated',
      });
    } catch (error) {
      next(error);
    }
  };

  public markAttendanceFromDetection = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const markData: MarkAttendanceDto = req.body;
      const result = await this.attendance.markAttendanceFromDetection(markData);

      res.status(200).json({
        data: result,
        message: 'attendance marked from detection',
      });
    } catch (error) {
      next(error);
    }
  };

  public bulkUpdateAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updateData: BulkUpdateAttendanceDto = req.body;
      const result = await this.attendance.bulkUpdateAttendance(updateData);

      res.status(200).json({
        data: result,
        message: 'bulk update completed',
      });
    } catch (error) {
      next(error);
    }
  };

  public getEventAttendanceStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.eventId;
      const stats = await this.attendance.getEventAttendanceStats(eventId);

      res.status(200).json({
        data: stats,
        message: 'attendance statistics',
      });
    } catch (error) {
      next(error);
    }
  };

  public getUserAttendanceHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.userId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const result = await this.attendance.getUserAttendanceHistory(userId, page, limit);

      res.status(200).json({
        data: result,
        message: 'user attendance history',
      });
    } catch (error) {
      next(error);
    }
  };

  public exportEventAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.eventId;
      const exportData = await this.attendance.exportEventAttendance(eventId);

      res.status(200).json({
        data: exportData,
        message: 'attendance data exported',
      });
    } catch (error) {
      next(error);
    }
  };

  public processLiveFeedForAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { eventId, cameraId } = req.params;
      const { imageBase64 } = req.body;
      
      const result = await this.attendance.processLiveFeedForAttendance(eventId, cameraId, imageBase64);

      res.status(200).json({
        data: result,
        message: 'live feed processed',
      });
    } catch (error) {
      next(error);
    }
  };
}