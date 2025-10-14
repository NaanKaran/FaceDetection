import { Service } from 'typedi';
import { UserSchemaModel, IUserSchema } from '@/models/schema.model';
import { CreateSchemaDto, UpdateSchemaDto, SchemaQueryDto } from '@/dtos/schema.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

@Service()
export class SchemaService {
  /**
   * Create a new user schema for a tenant
   */
  public async createSchema(schemaData: CreateSchemaDto): Promise<IUserSchema> {
    try {
      logger.info(`Creating schema: ${schemaData.schemaName} for tenant: ${schemaData.tenantId}`);

      // Check if schema with same name already exists for this tenant
      const existingSchema = await UserSchemaModel.findOne({
        tenantId: schemaData.tenantId,
        schemaName: schemaData.schemaName,
        isActive: true,
      });

      if (existingSchema) {
        throw new HttpException(409, `Schema '${schemaData.schemaName}' already exists for this tenant`);
      }

      // Validate field names are unique within the schema
      const fieldNames = schemaData.fields.map(field => field.name.toLowerCase());
      const uniqueFieldNames = new Set(fieldNames);
      if (fieldNames.length !== uniqueFieldNames.size) {
        throw new HttpException(400, 'Field names must be unique within the schema');
      }

      // Create new schema
      const newSchema = new UserSchemaModel({
        ...schemaData,
        version: schemaData.version || 1,
      });

      const savedSchema = await newSchema.save();
      logger.info(`Schema created successfully with ID: ${savedSchema._id}`);

      return savedSchema;
    } catch (error) {
      logger.error(`Error creating schema: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to create schema');
    }
  }

  /**
   * Get schema by ID
   */
  public async getSchemaById(schemaId: string, tenantId: string): Promise<IUserSchema> {
    try {
      const schema = await UserSchemaModel.findOne({
        _id: schemaId,
        tenantId,
        isActive: true,
      });

      if (!schema) {
        throw new HttpException(404, 'Schema not found');
      }

      return schema;
    } catch (error) {
      logger.error(`Error getting schema by ID: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get schema');
    }
  }

  /**
   * Get schemas with pagination and filtering
   */
  public async getSchemas(queryParams: SchemaQueryDto): Promise<{ schemas: IUserSchema[]; total: number; page: number; limit: number }> {
    try {
      const { page = 1, limit = 10, tenantId, schemaName, isActive = true } = queryParams;
      const skip = (page - 1) * limit;

      const filter: any = {};
      if (tenantId) filter.tenantId = tenantId;
      if (schemaName) filter.schemaName = { $regex: schemaName, $options: 'i' };
      if (isActive !== undefined) filter.isActive = isActive;

      const [schemas, total] = await Promise.all([
        UserSchemaModel.find(filter)
          .sort({ updatedAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        UserSchemaModel.countDocuments(filter),
      ]);

      return {
        schemas: schemas as IUserSchema[],
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error(`Error getting schemas: ${error.message}`);
      throw new HttpException(500, 'Failed to get schemas');
    }
  }

  /**
   * Update schema
   */
  public async updateSchema(schemaId: string, tenantId: string, updateData: UpdateSchemaDto): Promise<IUserSchema> {
    try {
      logger.info(`Updating schema: ${schemaId} for tenant: ${tenantId}`);

      const schema = await this.getSchemaById(schemaId, tenantId);

      // If updating fields, validate uniqueness
      if (updateData.fields) {
        const fieldNames = updateData.fields.map(field => field.name.toLowerCase());
        const uniqueFieldNames = new Set(fieldNames);
        if (fieldNames.length !== uniqueFieldNames.size) {
          throw new HttpException(400, 'Field names must be unique within the schema');
        }

        // Create new version when fields are updated
        schema.version += 1;
      }

      Object.assign(schema, updateData);
      const updatedSchema = await schema.save();

      logger.info(`Schema updated successfully: ${schemaId}`);
      return updatedSchema;
    } catch (error) {
      logger.error(`Error updating schema: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to update schema');
    }
  }

  /**
   * Delete schema (soft delete)
   */
  public async deleteSchema(schemaId: string, tenantId: string): Promise<void> {
    try {
      logger.info(`Deleting schema: ${schemaId} for tenant: ${tenantId}`);

      const schema = await this.getSchemaById(schemaId, tenantId);
      schema.isActive = false;
      await schema.save();

      logger.info(`Schema deleted successfully: ${schemaId}`);
    } catch (error) {
      logger.error(`Error deleting schema: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to delete schema');
    }
  }

  /**
   * Get active schema for tenant by name
   */
  public async getActiveSchemaByName(tenantId: string, schemaName: string): Promise<IUserSchema> {
    try {
      const schema = await UserSchemaModel.findOne({
        tenantId,
        schemaName,
        isActive: true,
      }).sort({ version: -1 });

      if (!schema) {
        throw new HttpException(404, `Active schema '${schemaName}' not found for tenant`);
      }

      return schema;
    } catch (error) {
      logger.error(`Error getting active schema: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get active schema');
    }
  }
}