import { Router } from 'express';
import { SchemaController } from '@/controllers/schema.controller';
import { CreateSchemaDto, UpdateSchemaDto, SchemaQueryDto } from '@/dtos/schema.dto';
import { ValidationMiddleware } from '@/middlewares/validation.middleware';
import { Routes } from '@/interfaces/routes.interface';

export class SchemaRoute implements Routes {
  public path = '/schemas';
  public router = Router();
  public schemaController = new SchemaController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    /**
     * @route   POST /schemas
     * @desc    Create a new user schema
     * @access  Private (Admin)
     */
    this.router.post(
      `${this.path}`,
      ValidationMiddleware(CreateSchemaDto),
      this.schemaController.createSchema
    );

    /**
     * @route   GET /schemas
     * @desc    Get schemas with pagination and filtering
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}`,
      this.schemaController.getSchemas
    );

    /**
     * @route   GET /schemas/:schemaId
     * @desc    Get schema by ID
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/:schemaId`,
      this.schemaController.getSchemaById
    );

    /**
     * @route   PUT /schemas/:schemaId
     * @desc    Update schema
     * @access  Private (Admin)
     */
    this.router.put(
      `${this.path}/:schemaId`,
      ValidationMiddleware(UpdateSchemaDto),
      this.schemaController.updateSchema
    );

    /**
     * @route   DELETE /schemas/:schemaId
     * @desc    Delete schema (soft delete)
     * @access  Private (Admin)
     */
    this.router.delete(
      `${this.path}/:schemaId`,
      this.schemaController.deleteSchema
    );

    /**
     * @route   GET /schemas/name/:schemaName
     * @desc    Get active schema by name
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/name/:schemaName`,
      this.schemaController.getActiveSchemaByName
    );
  }
}