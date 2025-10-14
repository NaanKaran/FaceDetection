import { Request, Response, NextFunction } from 'express';
import { Container } from 'typedi';
import { DynamicUserService } from '@/services/dynamic-user.service';
import { CsvImportService } from '@/services/csv-import.service';
import { CreateDynamicUserDto, UpdateDynamicUserDto, DynamicUserQueryDto, BulkCreateDynamicUserDto } from '@/dtos/dynamic-user.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

export class DynamicUserController {
  private dynamicUserService = Container.get(DynamicUserService);
  private csvImportService = Container.get(CsvImportService);

  /**
   * Create a new dynamic user
   */
  public createDynamicUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userData: CreateDynamicUserDto = req.body;
      
      if (!userData.tenantId) {
        userData.tenantId = req.headers['x-tenant-id'] as string;
      }

      if (!userData.tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const user = await this.dynamicUserService.createDynamicUser(userData);

      res.status(201).json({
        success: true,
        message: 'Dynamic user created successfully',
        data: user,
      });
    } catch (error) {
      logger.error(`Error in createDynamicUser controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get dynamic user by ID
   */
  public getDynamicUserById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const user = await this.dynamicUserService.getDynamicUserById(userId, tenantId);

      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error) {
      logger.error(`Error in getDynamicUserById controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get dynamic users with pagination and filtering
   */
  public getDynamicUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const queryParams: DynamicUserQueryDto = {
        ...req.query,
        tenantId: req.headers['x-tenant-id'] as string,
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 10,
        isActive: req.query.isActive ? req.query.isActive === 'true' : true,
      };

      if (!queryParams.tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const result = await this.dynamicUserService.getDynamicUsers(queryParams);

      res.status(200).json({
        success: true,
        data: result.users,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: Math.ceil(result.total / result.limit),
        },
      });
    } catch (error) {
      logger.error(`Error in getDynamicUsers controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Update dynamic user
   */
  public updateDynamicUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const updateData: UpdateDynamicUserDto = req.body;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const user = await this.dynamicUserService.updateDynamicUser(userId, tenantId, updateData);

      res.status(200).json({
        success: true,
        message: 'Dynamic user updated successfully',
        data: user,
      });
    } catch (error) {
      logger.error(`Error in updateDynamicUser controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Delete dynamic user (soft delete)
   */
  public deleteDynamicUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      await this.dynamicUserService.deleteDynamicUser(userId, tenantId);

      res.status(200).json({
        success: true,
        message: 'Dynamic user deleted successfully',
      });
    } catch (error) {
      logger.error(`Error in deleteDynamicUser controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Upload CSV file to create multiple users
   */
  public uploadCsv = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        throw new HttpException(400, 'CSV file is required');
      }

      const { schemaId } = req.body;
      const tenantId = req.headers['x-tenant-id'] as string;
      const createdBy = req.headers['x-user-id'] as string || 'system';

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      if (!schemaId) {
        throw new HttpException(400, 'Schema ID is required');
      }

      const importData: BulkCreateDynamicUserDto = {
        tenantId,
        schemaId,
        fileName: req.file.originalname,
        createdBy,
      };

      const result = await this.csvImportService.importFromCsv(req.file.buffer, importData);

      res.status(202).json({
        success: true,
        message: result.message,
        data: {
          batchId: result.batchId,
        },
      });
    } catch (error) {
      logger.error(`Error in uploadCsv controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get import status
   */
  public getImportStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const status = await this.csvImportService.getImportStatus(batchId, tenantId);

      res.status(200).json({
        success: true,
        data: status,
      });
    } catch (error) {
      logger.error(`Error in getImportStatus controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Cancel import
   */
  public cancelImport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      await this.csvImportService.cancelImport(batchId, tenantId);

      res.status(200).json({
        success: true,
        message: 'Import cancelled successfully',
      });
    } catch (error) {
      logger.error(`Error in cancelImport controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get import history
   */
  public getImportHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.headers['x-tenant-id'] as string;
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const result = await this.csvImportService.getImportHistory(tenantId, page, limit);

      res.status(200).json({
        success: true,
        data: result.batches,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: Math.ceil(result.total / result.limit),
        },
      });
    } catch (error) {
      logger.error(`Error in getImportHistory controller: ${error.message}`);
      next(error);
    }
  };

  /**
   * Get users by import batch
   */
  public getUsersByImportBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { batchId } = req.params;
      const tenantId = req.headers['x-tenant-id'] as string;

      if (!tenantId) {
        throw new HttpException(400, 'Tenant ID is required');
      }

      const users = await this.dynamicUserService.getUsersByImportBatch(tenantId, batchId);

      res.status(200).json({
        success: true,
        data: users,
      });
    } catch (error) {
      logger.error(`Error in getUsersByImportBatch controller: ${error.message}`);
      next(error);
    }
  };
}