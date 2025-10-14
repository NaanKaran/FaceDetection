import { Request, Response, NextFunction } from 'express';
import { Container } from 'typedi';
import { SchemaService } from '@/services/schema.service';
import { CreateSchemaDto, UpdateSchemaDto, SchemaQueryDto } from '@/dtos/schema.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

export class SchemaController {
  private schemaService = Container.get(SchemaService);

  /**
   * Create a new user schema
   */
  public createSchema = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const schemaData: CreateSchemaDto = req.body;
      
      // In a real application, you would get tenantId from authentication context
      // For this example, we'll use it from the request body or headers
      if (!schemaData.tenantId) {
        schemaData.tenantId = req.headers['x-tenant-id'] as string;
      }

      if (!schemaData.createdBy) {
        schemaData.createdBy = req.headers['x-user-id'] as string || 'system';
      }

      if (!schemaData.tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const schema = await this.schemaService.createSchema(schemaData);

      res.status(201).json({
        success: true,
        message: 'Schema created successfully',
        data: schema,
      });
    } catch (error) {
      logger.error(`Error in createSchema controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get schema by ID
   */
  public getSchemaById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { schemaId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const schema = await this.schemaService.getSchemaById(schemaId, tenantId);

      res.status(200).json({
        success: true,
        data: schema,
      });
    } catch (error) {
      logger.error(`Error in getSchemaById controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get schemas with pagination and filtering
   */
  public getSchemas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const queryParams: SchemaQueryDto = {
        ...req.query,
        tenantId: req.headers['x-tenant-id'] as string,
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 10,
        isActive: req.query.isActive ? req.query.isActive === 'true' : true,
      };

      if (!queryParams.tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const result = await this.schemaService.getSchemas(queryParams);

      res.status(200).json({
        success: true,
        data: result.schemas,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: Math.ceil(result.total / result.limit),
        },
      });
    } catch (error) {
      logger.error(`Error in getSchemas controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Update schema
   */
  public updateSchema = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { schemaId } = req.params;
      const updateData: UpdateSchemaDto = req.body;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const schema = await this.schemaService.updateSchema(schemaId, tenantId, updateData);

      res.status(200).json({
        success: true,
        message: 'Schema updated successfully',
        data: schema,
      });
    } catch (error) {
      logger.error(`Error in updateSchema controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Delete schema (soft delete)
   */
  public deleteSchema = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { schemaId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      await this.schemaService.deleteSchema(schemaId, tenantId);

      res.status(200).json({
        success: true,
        message: 'Schema deleted successfully',
      });
    } catch (error) {
      logger.error(`Error in deleteSchema controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get active schema by name
   */
  public getActiveSchemaByName = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { schemaName } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const schema = await this.schemaService.getActiveSchemaByName(tenantId, schemaName);

      res.status(200).json({
        success: true,
        data: schema,
      });
    } catch (error) {
      logger.error(`Error in getActiveSchemaByName controller: ${error.message}`);
      next(error);
    }
  };
}