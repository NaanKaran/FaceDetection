import { Router } from 'express';
import { AttendanceController } from '@controllers/attendance.controller';
import { UpdateAttendanceDto, MarkAttendanceDto, BulkUpdateAttendanceDto } from '@dtos/attendance.dto';
import { Routes } from '@interfaces/routes.interface';
import { ValidationMiddleware } from '@middlewares/validation.middleware';

export class AttendanceRoute implements Routes {
  public path = '/attendance';
  public router = Router();
  public attendance = new AttendanceController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, this.attendance.getAttendances);
    this.router.get(`${this.path}/event/:eventId(\\w+)`, this.attendance.getEventAttendances);
    this.router.get(`${this.path}/event/:eventId(\\w+)/stats`, this.attendance.getEventAttendanceStats);
    this.router.get(`${this.path}/event/:eventId(\\w+)/export`, this.attendance.exportEventAttendance);
    this.router.get(`${this.path}/user/:userId(\\w+)`, this.attendance.getUserAttendanceHistory);
    this.router.get(`${this.path}/:eventId(\\w+)/:userId(\\w+)`, this.attendance.getAttendanceByEventAndUser);
    this.router.put(`${this.path}/:eventId(\\w+)/:userId(\\w+)`, ValidationMiddleware(UpdateAttendanceDto), this.attendance.updateAttendance);
    this.router.post(`${this.path}/mark`, ValidationMiddleware(MarkAttendanceDto), this.attendance.markAttendanceFromDetection);
    this.router.post(`${this.path}/bulk-update`, ValidationMiddleware(BulkUpdateAttendanceDto), this.attendance.bulkUpdateAttendance);
    this.router.post(`${this.path}/live-feed/:eventId(\\w+)/:cameraId(\\w+)`, this.attendance.processLiveFeedForAttendance);
  }
}