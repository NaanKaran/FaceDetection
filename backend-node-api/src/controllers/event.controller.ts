import { NextFunction, Request, Response } from 'express';
import { Container } from 'typedi';
import { EventService } from '@services/event.service';
import { CreateEventDto, UpdateEventDto, EventQueryDto } from '@dtos/event.dto';

export class EventController {
  public event = Container.get(EventService);

  public getEvents = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const queryDto: EventQueryDto = {
        status: req.query.status as any,
        type: req.query.type as any,
        createdBy: req.query.createdBy as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
      };

      const result = await this.event.getEvents(queryDto);
      
      res.status(200).json({
        data: result,
        message: 'findAll',
      });
    } catch (error) {
      next(error);
    }
  };

  public getEventById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.id;
      const event = await this.event.getEventById(eventId);

      res.status(200).json({
        data: event,
        message: 'findOne',
      });
    } catch (error) {
      next(error);
    }
  };

  public createEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventData: CreateEventDto = req.body;
      const event = await this.event.createEvent(eventData);

      res.status(201).json({
        data: event,
        message: 'created',
      });
    } catch (error) {
      next(error);
    }
  };

  public updateEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.id;
      const eventData: UpdateEventDto = req.body;
      const event = await this.event.updateEvent(eventId, eventData);

      res.status(200).json({
        data: event,
        message: 'updated',
      });
    } catch (error) {
      next(error);
    }
  };

  public deleteEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.id;
      await this.event.deleteEvent(eventId);

      res.status(200).json({
        data: {},
        message: 'deleted',
      });
    } catch (error) {
      next(error);
    }
  };

  public startEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.id;
      const event = await this.event.startEvent(eventId);

      res.status(200).json({
        data: event,
        message: 'event started',
      });
    } catch (error) {
      next(error);
    }
  };

  public completeEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const eventId = req.params.id;
      const event = await this.event.completeEvent(eventId);

      res.status(200).json({
        data: event,
        message: 'event completed',
      });
    } catch (error) {
      next(error);
    }
  };

  public getActiveEvents = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const events = await this.event.getActiveEvents();

      res.status(200).json({
        data: events,
        message: 'findActive',
      });
    } catch (error) {
      next(error);
    }
  };

  public getEventsByCamera = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cameraId = req.params.cameraId;
      const events = await this.event.getEventsByCamera(cameraId);

      res.status(200).json({
        data: events,
        message: 'findByCamera',
      });
    } catch (error) {
      next(error);
    }
  };
}