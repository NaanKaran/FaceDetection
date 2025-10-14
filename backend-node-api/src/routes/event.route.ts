import { Router } from 'express';
import { EventController } from '@controllers/event.controller';
import { CreateEventDto, UpdateEventDto } from '@dtos/event.dto';
import { Routes } from '@interfaces/routes.interface';
import { ValidationMiddleware } from '@middlewares/validation.middleware';

export class EventRoute implements Routes {
  public path = '/events';
  public router = Router();
  public event = new EventController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, this.event.getEvents);
    this.router.get(`${this.path}/active`, this.event.getActiveEvents);
    this.router.get(`${this.path}/camera/:cameraId(\\w+)`, this.event.getEventsByCamera);
    this.router.get(`${this.path}/:id(\\w+)`, this.event.getEventById);
    this.router.post(`${this.path}`, ValidationMiddleware(CreateEventDto), this.event.createEvent);
    this.router.put(`${this.path}/:id(\\w+)`, ValidationMiddleware(UpdateEventDto), this.event.updateEvent);
    this.router.delete(`${this.path}/:id(\\w+)`, this.event.deleteEvent);
    this.router.patch(`${this.path}/:id(\\w+)/start`, this.event.startEvent);
    this.router.patch(`${this.path}/:id(\\w+)/complete`, this.event.completeEvent);
  }
}