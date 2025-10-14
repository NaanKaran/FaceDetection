import { Service } from 'typedi';
import Joi from 'joi';
import { IUserSchema, FieldDefinition } from '@/models/schema.model';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

@Service()
export class ValidationService {
  /**
   * Validate user data against a dynamic schema
   */
  public async validateUserData(userData: Record<string, any>, schema: IUserSchema): Promise<Record<string, any>> {
    try {
      logger.debug(`Validating user data against schema: ${schema.schemaName}`);

      // Build Joi validation schema from field definitions
      const joiSchema = this.buildJoiSchema(schema.fields);

      // Validate the data
      const { error, value } = joiSchema.validate(userData, {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

      if (error) {
        const errorMessages = error.details.map(detail => detail.message).join('; ');
        throw new HttpException(400, `Validation failed: ${errorMessages}`);
      }

      // Apply default values and transformations
      const processedData = this.applyDefaults(value, schema.fields);

      logger.debug('User data validation successful');
      return processedData;
    } catch (error) {
      logger.error(`Validation error: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(400, `Data validation failed: ${error.message}`);
    }
  }

  /**
   * Build Joi validation schema from field definitions
   */
  private buildJoiSchema(fields: FieldDefinition[]): Joi.ObjectSchema {
    const schemaFields: Record<string, Joi.Schema> = {};

    fields.forEach(field => {
      let fieldSchema: Joi.Schema;

      // Base type validation
      switch (field.type) {
        case 'string':
          fieldSchema = Joi.string();
          if (field.minLength !== undefined) {
            fieldSchema = fieldSchema.min(field.minLength);
          }
          if (field.maxLength !== undefined) {
            fieldSchema = fieldSchema.max(field.maxLength);
          }
          if (field.pattern) {
            fieldSchema = fieldSchema.pattern(new RegExp(field.pattern));
          }
          break;

        case 'number':
          fieldSchema = Joi.number();
          if (field.min !== undefined) {
            fieldSchema = fieldSchema.min(field.min);
          }
          if (field.max !== undefined) {
            fieldSchema = fieldSchema.max(field.max);
          }
          break;

        case 'boolean':
          fieldSchema = Joi.boolean();
          break;

        case 'date':
          fieldSchema = Joi.date().iso();
          break;

        case 'email':
          fieldSchema = Joi.string().email();
          break;

        default:
          fieldSchema = Joi.any();
      }

      // Apply required validation
      if (field.required) {
        fieldSchema = fieldSchema.required();
      } else {
        fieldSchema = fieldSchema.optional();
      }

      // Apply default value
      if (field.defaultValue !== undefined && !field.required) {
        fieldSchema = fieldSchema.default(field.defaultValue);
      }

      schemaFields[field.name] = fieldSchema;
    });

    return Joi.object(schemaFields);
  }

  /**
   * Apply default values to validated data
   */
  private applyDefaults(data: Record<string, any>, fields: FieldDefinition[]): Record<string, any> {
    const result = { ...data };

    fields.forEach(field => {
      if (field.defaultValue !== undefined && (result[field.name] === undefined || result[field.name] === null)) {
        result[field.name] = field.defaultValue;
      }

      // Transform data based on type
      if (result[field.name] !== undefined) {
        switch (field.type) {
          case 'string':
          case 'email':
            if (typeof result[field.name] !== 'string') {
              result[field.name] = String(result[field.name]).trim();
            } else {
              result[field.name] = result[field.name].trim();
            }
            break;

          case 'number':
            if (typeof result[field.name] === 'string') {
              const num = parseFloat(result[field.name]);
              if (!isNaN(num)) {
                result[field.name] = num;
              }
            }
            break;

          case 'boolean':
            if (typeof result[field.name] === 'string') {
              const lower = result[field.name].toLowerCase();
              result[field.name] = lower === 'true' || lower === '1' || lower === 'yes';
            }
            break;

          case 'date':
            if (typeof result[field.name] === 'string') {
              result[field.name] = new Date(result[field.name]);
            }
            break;
        }
      }
    });

    return result;
  }

  /**
   * Validate CSV headers against schema
   */
  public validateCsvHeaders(headers: string[], schema: IUserSchema): { isValid: boolean; missingFields: string[]; extraFields: string[] } {
    try {
      const requiredFields = schema.fields.filter(field => field.required).map(field => field.name);
      const allowedFields = schema.fields.map(field => field.name);

      const missingFields = requiredFields.filter(field => !headers.includes(field));
      const extraFields = headers.filter(header => !allowedFields.includes(header));

      const isValid = missingFields.length === 0;

      return {
        isValid,
        missingFields,
        extraFields,
      };
    } catch (error) {
      logger.error(`CSV header validation error: ${error.message}`);
      throw new HttpException(400, 'Failed to validate CSV headers');
    }
  }

  /**
   * Batch validate multiple records
   */
  public async batchValidateUserData(
    userDataArray: Record<string, any>[],
    schema: IUserSchema,
  ): Promise<{
    validRecords: Record<string, any>[];
    invalidRecords: Array<{ index: number; data: Record<string, any>; errors: string[] }>;
  }> {
    try {
      const validRecords: Record<string, any>[] = [];
      const invalidRecords: Array<{ index: number; data: Record<string, any>; errors: string[] }> = [];

      for (let i = 0; i < userDataArray.length; i++) {
        try {
          const validatedData = await this.validateUserData(userDataArray[i], schema);
          validRecords.push(validatedData);
        } catch (error) {
          const errorMessages = error.message.includes('Validation failed:')
            ? [error.message.replace('Validation failed: ', '')]
            : [error.message];

          invalidRecords.push({
            index: i,
            data: userDataArray[i],
            errors: errorMessages,
          });
        }
      }

      return { validRecords, invalidRecords };
    } catch (error) {
      logger.error(`Batch validation error: ${error.message}`);
      throw new HttpException(500, 'Failed to batch validate user data');
    }
  }
}