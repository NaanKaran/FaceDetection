import { Service } from 'typedi';
import { DynamicUserModel, IDynamicUser } from '@/models/dynamic-user.model';
import { CreateDynamicUserDto, UpdateDynamicUserDto, DynamicUserQueryDto } from '@/dtos/dynamic-user.dto';
import { SchemaService } from '@/services/schema.service';
import { ValidationService } from '@/services/validation.service';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

@Service()
export class DynamicUserService {
  constructor(
    private schemaService: SchemaService,
    private validationService: ValidationService,
  ) {}

  /**
   * Create a new dynamic user
   */
  public async createDynamicUser(userData: CreateDynamicUserDto): Promise<IDynamicUser> {
    try {
      logger.info(`Creating dynamic user for tenant: ${userData.tenantId}, schema: ${userData.schemaId}`);

      // Get and validate schema
      const schema = await this.schemaService.getSchemaById(userData.schemaId, userData.tenantId);

      // Validate user data against schema
      const validatedData = await this.validationService.validateUserData(userData.userData, schema);

      // Create new dynamic user
      const newUser = new DynamicUserModel({
        tenantId: userData.tenantId,
        schemaId: userData.schemaId,
        schemaVersion: schema.version,
        userData: validatedData,
        importBatch: userData.importBatch,
      });

      const savedUser = await newUser.save();
      logger.info(`Dynamic user created successfully with ID: ${savedUser._id}`);

      return savedUser;
    } catch (error) {
      logger.error(`Error creating dynamic user: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to create dynamic user');
    }
  }

  /**
   * Get dynamic user by ID
   */
  public async getDynamicUserById(userId: string, tenantId: string): Promise<IDynamicUser> {
    try {
      const user = await DynamicUserModel.findOne({
        _id: userId,
        tenantId,
        isActive: true,
      });
      // Don't populate schemaId to keep it as ObjectId for proper type handling

      if (!user) {
        throw new HttpException(404, 'Dynamic user not found');
      }

      return user;
    } catch (error) {
      logger.error(`Error getting dynamic user by ID: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get dynamic user');
    }
  }

  /**
   * Get dynamic users with pagination and filtering
   */
  public async getDynamicUsers(queryParams: DynamicUserQueryDto): Promise<{
    users: IDynamicUser[];
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      const {
        page = 1,
        limit = 10,
        tenantId,
        schemaId,
        importBatch,
        isActive = true,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = queryParams;

      const skip = (page - 1) * limit;

      // Build filter
      const filter: any = {};
      if (tenantId) filter.tenantId = tenantId;
      if (schemaId) filter.schemaId = schemaId;
      if (importBatch) filter.importBatch = importBatch;
      if (isActive !== undefined) filter.isActive = isActive;

      // Add search functionality
      if (search) {
        filter.$or = [
          { 'userData.name': { $regex: search, $options: 'i' } },
          { 'userData.email': { $regex: search, $options: 'i' } },
          { 'userData.firstName': { $regex: search, $options: 'i' } },
          { 'userData.lastName': { $regex: search, $options: 'i' } },
        ];
      }

      // Build sort
      const sort: any = {};
      sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

      const [users, total] = await Promise.all([
        DynamicUserModel.find(filter)
          .populate('schemaId')
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .lean(),
        DynamicUserModel.countDocuments(filter),
      ]);

      return {
        users: users as IDynamicUser[],
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error(`Error getting dynamic users: ${error.message}`);
      throw new HttpException(500, 'Failed to get dynamic users');
    }
  }

  /**
   * Update dynamic user
   */
  public async updateDynamicUser(userId: string, tenantId: string, updateData: UpdateDynamicUserDto): Promise<IDynamicUser> {
    try {
      logger.info(`Updating dynamic user: ${userId} for tenant: ${tenantId}`);

      const user = await this.getDynamicUserById(userId, tenantId);

      // If updating user data, validate against schema
      if (updateData.userData) {
        const schema = await this.schemaService.getSchemaById(user.schemaId.toString(), tenantId);
        const validatedData = await this.validationService.validateUserData(updateData.userData, schema);
        updateData.userData = validatedData;
      }

      Object.assign(user, updateData);
      const updatedUser = await user.save();

      logger.info(`Dynamic user updated successfully: ${userId}`);
      return updatedUser;
    } catch (error) {
      logger.error(`Error updating dynamic user: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to update dynamic user');
    }
  }

  /**
   * Delete dynamic user (soft delete)
   */
  public async deleteDynamicUser(userId: string, tenantId: string): Promise<void> {
    try {
      logger.info(`Deleting dynamic user: ${userId} for tenant: ${tenantId}`);

      const user = await this.getDynamicUserById(userId, tenantId);
      user.isActive = false;
      await user.save();

      logger.info(`Dynamic user deleted successfully: ${userId}`);
    } catch (error) {
      logger.error(`Error deleting dynamic user: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to delete dynamic user');
    }
  }

  /**
   * Bulk create dynamic users
   */
  public async bulkCreateDynamicUsers(
    users: Array<Record<string, any>>,
    tenantId: string,
    schemaId: string,
    importBatch: string,
  ): Promise<{ created: number; errors: Array<{ index: number; error: string; data: any }> }> {
    try {
      logger.info(`Bulk creating ${users.length} dynamic users for tenant: ${tenantId}`);

      const schema = await this.schemaService.getSchemaById(schemaId, tenantId);
      const results = { created: 0, errors: [] };

      // Process users in batches to avoid memory issues
      const batchSize = 100;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        const validatedBatch = [];

        // Validate each user in the batch
        for (let j = 0; j < batch.length; j++) {
          try {
            const validatedData = await this.validationService.validateUserData(batch[j], schema);
            validatedBatch.push({
              tenantId,
              schemaId,
              schemaVersion: schema.version,
              userData: validatedData,
              importBatch,
            });
          } catch (error) {
            results.errors.push({
              index: i + j,
              error: error.message,
              data: batch[j],
            });
          }
        }

        // Insert valid users
        if (validatedBatch.length > 0) {
          try {
            await DynamicUserModel.insertMany(validatedBatch, { ordered: false });
            results.created += validatedBatch.length;
          } catch (error) {
            logger.error(`Error in bulk insert: ${error.message}`);
            // Handle partial success in bulk insert
            if (error.writeErrors) {
              results.created += validatedBatch.length - error.writeErrors.length;
              error.writeErrors.forEach((writeError, index) => {
                results.errors.push({
                  index: i + index,
                  error: writeError.errmsg,
                  data: validatedBatch[writeError.index],
                });
              });
            }
          }
        }
      }

      logger.info(`Bulk create completed: ${results.created} created, ${results.errors.length} errors`);
      return results;
    } catch (error) {
      logger.error(`Error in bulk create: ${error.message}`);
      throw new HttpException(500, 'Failed to bulk create dynamic users');
    }
  }

  /**
   * Get users by import batch
   */
  public async getUsersByImportBatch(tenantId: string, importBatch: string): Promise<IDynamicUser[]> {
    try {
      const users = await DynamicUserModel.find({
        tenantId,
        importBatch,
        isActive: true,
      }).populate('schemaId');

      return users;
    } catch (error) {
      logger.error(`Error getting users by import batch: ${error.message}`);
      throw new HttpException(500, 'Failed to get users by import batch');
    }
  }
}