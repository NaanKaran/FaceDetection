import { Service } from 'typedi';
import { Readable } from 'stream';
import csvParser from 'csv-parser';
import { ImportBatchModel, IImportBatch } from '@/models/import-batch.model';
import { SchemaService } from '@/services/schema.service';
import { DynamicUserService } from '@/services/dynamic-user.service';
import { ValidationService } from '@/services/validation.service';
import { ImageProcessingService } from '@/services/image-processing.service';
import { BulkCreateDynamicUserDto } from '@/dtos/dynamic-user.dto';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface CsvImportResult {
  batchId: string;
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  errors: Array<{
    row: number;
    field?: string;
    message: string;
    data?: any;
  }>;
}

@Service()
export class CsvImportService {
  constructor(
    private schemaService: SchemaService,
    private dynamicUserService: DynamicUserService,
    private validationService: ValidationService,
    private imageProcessingService: ImageProcessingService,
  ) {}

  /**
   * Import users from CSV file with streaming for large files
   */
  public async importFromCsv(
    fileBuffer: Buffer,
    importData: BulkCreateDynamicUserDto,
  ): Promise<{ batchId: string; message: string }> {
    const batchId = uuidv4();
    
    try {
      logger.info(`Starting CSV import for tenant: ${importData.tenantId}, schema: ${importData.schemaId}, batch: ${batchId}`);

      // Get schema to validate against
      const schema = await this.schemaService.getSchemaById(importData.schemaId, importData.tenantId);

      // Create import batch record
      const importBatch = new ImportBatchModel({
        batchId,
        tenantId: importData.tenantId,
        schemaId: importData.schemaId,
        fileName: importData.fileName,
        status: 'processing',
        createdBy: importData.createdBy,
      });
      await importBatch.save();

      // Start asynchronous processing
      this.processCsvAsync(fileBuffer, schema, importBatch, batchId)
        .catch(error => {
          logger.error(`Error in async CSV processing: ${error.message}`);
          this.updateBatchStatus(batchId, 'failed', { error: error.message });
        });

      return {
        batchId,
        message: 'CSV import started. Use the batch ID to track progress.',
      };
    } catch (error) {
      logger.error(`Error starting CSV import: ${error.message}`);
      await this.updateBatchStatus(batchId, 'failed', { error: error.message });
      throw new HttpException(500, 'Failed to start CSV import');
    }
  }

  /**
   * Process CSV asynchronously with streaming
   */
  private async processCsvAsync(
    fileBuffer: Buffer,
    schema: any,
    importBatch: IImportBatch,
    batchId: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const records: any[] = [];
      const errors: any[] = [];
      let rowNumber = 0;
      let headersValidated = false;

      const stream = Readable.from(fileBuffer)
        .pipe(csvParser({
          skipEmptyLines: true,
          strict: false,
        }));

      stream.on('headers', (headers: string[]) => {
        logger.info(`CSV headers detected: ${headers.join(', ')}`);
        
        // Validate headers against schema
        const headerValidation = this.validationService.validateCsvHeaders(headers, schema);
        
        if (!headerValidation.isValid) {
          const errorMessage = `Invalid CSV headers. Missing required fields: ${headerValidation.missingFields.join(', ')}`;
          errors.push({
            row: 0,
            message: errorMessage,
          });
          
          if (headerValidation.extraFields.length > 0) {
            errors.push({
              row: 0,
              message: `Extra fields found (will be ignored): ${headerValidation.extraFields.join(', ')}`,
            });
          }
        }
        
        headersValidated = true;
      });

      stream.on('data', (data: any) => {
        rowNumber++;
        
        if (!headersValidated) {
          errors.push({
            row: rowNumber,
            message: 'Headers validation failed',
            data,
          });
          return;
        }

        // Clean and prepare data
        const cleanedData = this.cleanCsvData(data);
        records.push({ rowNumber, data: cleanedData });

        // Process in batches to avoid memory issues
        if (records.length >= 1000) {
          this.processBatch(records.splice(0), schema, batchId, errors);
        }
      });

      stream.on('end', async () => {
        try {
          logger.info(`CSV parsing completed. Total rows: ${rowNumber}`);

          // Process remaining records
          if (records.length > 0) {
            await this.processBatch(records, schema, batchId, errors);
          }

          // Update batch with final results
          const finalBatch = await ImportBatchModel.findOne({ batchId });
          if (finalBatch) {
            finalBatch.totalRecords = rowNumber;
            finalBatch.errors = errors;
            finalBatch.status = errors.length > 0 && finalBatch.successfulRecords === 0 ? 'failed' : 'completed';
            finalBatch.completedAt = new Date();
            await finalBatch.save();
          }

          logger.info(`CSV import completed for batch: ${batchId}. Success: ${finalBatch?.successfulRecords}, Failed: ${errors.length}`);
          resolve();
        } catch (error) {
          logger.error(`Error completing CSV processing: ${error.message}`);
          await this.updateBatchStatus(batchId, 'failed', { error: error.message });
          reject(error);
        }
      });

      stream.on('error', async (error) => {
        logger.error(`CSV parsing error: ${error.message}`);
        await this.updateBatchStatus(batchId, 'failed', { error: error.message });
        reject(error);
      });
    });
  }

  /**
   * Process a batch of records
   */
  private async processBatch(
    records: Array<{ rowNumber: number; data: any }>,
    schema: any,
    batchId: string,
    errors: any[],
  ): Promise<void> {
    try {
      // First, process any image fields in the records
      logger.info(`Processing images for batch of ${records.length} records`);
      const imageProcessingResult = await this.imageProcessingService.batchProcessImages(
        records,
        schema,
        schema.tenantId,
        batchId
      );

      // Add image processing errors to the main errors array
      errors.push(...imageProcessingResult.errors);

      // Use the processed records for validation
      const processedRecords = imageProcessingResult.processedRecords;
      const userData = processedRecords.map(record => record.data);
      
      // Validate batch
      const validationResult = await this.validationService.batchValidateUserData(userData, schema);

      // Add validation errors
      validationResult.invalidRecords.forEach(invalid => {
        const record = processedRecords[invalid.index];
        errors.push({
          row: record.rowNumber,
          message: invalid.errors.join('; '),
          data: invalid.data,
        });
      });

      // Bulk create valid users
      if (validationResult.validRecords.length > 0) {
        const bulkResult = await this.dynamicUserService.bulkCreateDynamicUsers(
          validationResult.validRecords,
          schema.tenantId,
          schema._id.toString(),
          batchId,
        );

        // Update batch counters
        await ImportBatchModel.updateOne(
          { batchId },
          {
            $inc: {
              successfulRecords: bulkResult.created,
              failedRecords: bulkResult.errors.length,
            },
          }
        );

        // Add bulk create errors
        bulkResult.errors.forEach(error => {
          const record = processedRecords[error.index];
          errors.push({
            row: record?.rowNumber || error.index + 1,
            message: error.error,
            data: error.data,
          });
        });
      }
    } catch (error) {
      logger.error(`Error processing batch: ${error.message}`);
      
      // Mark all records in this batch as failed
      records.forEach(record => {
        errors.push({
          row: record.rowNumber,
          message: `Batch processing failed: ${error.message}`,
          data: record.data,
        });
      });

      await ImportBatchModel.updateOne(
        { batchId },
        { $inc: { failedRecords: records.length } }
      );
    }
  }

  /**
   * Clean CSV data by trimming whitespace and handling empty values
   */
  private cleanCsvData(data: Record<string, any>): Record<string, any> {
    const cleaned: Record<string, any> = {};
    
    Object.keys(data).forEach(key => {
      const value = data[key];
      
      if (typeof value === 'string') {
        const trimmed = value.trim();
        cleaned[key] = trimmed === '' ? null : trimmed;
      } else {
        cleaned[key] = value;
      }
    });
    
    return cleaned;
  }

  /**
   * Update import batch status
   */
  private async updateBatchStatus(
    batchId: string,
    status: 'processing' | 'completed' | 'failed' | 'cancelled',
    additionalData?: any,
  ): Promise<void> {
    try {
      const updateData: any = { status };
      
      if (status === 'completed' || status === 'failed') {
        updateData.completedAt = new Date();
      }
      
      if (additionalData?.error) {
        updateData.$push = {
          errors: {
            row: 0,
            message: additionalData.error,
          },
        };
      }

      await ImportBatchModel.updateOne({ batchId }, updateData);
    } catch (error) {
      logger.error(`Error updating batch status: ${error.message}`);
    }
  }

  /**
   * Get import batch status
   */
  public async getImportStatus(batchId: string, tenantId: string): Promise<IImportBatch> {
    try {
      const batch = await ImportBatchModel.findOne({ batchId, tenantId }).populate('schemaId');
      
      if (!batch) {
        throw new HttpException(404, 'Import batch not found');
      }

      return batch;
    } catch (error) {
      logger.error(`Error getting import status: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to get import status');
    }
  }

  /**
   * Cancel import batch
   */
  public async cancelImport(batchId: string, tenantId: string): Promise<void> {
    try {
      const batch = await ImportBatchModel.findOne({ batchId, tenantId });
      
      if (!batch) {
        throw new HttpException(404, 'Import batch not found');
      }

      if (batch.status !== 'processing') {
        throw new HttpException(400, 'Can only cancel processing imports');
      }

      await this.updateBatchStatus(batchId, 'cancelled');
      logger.info(`Import batch cancelled: ${batchId}`);
    } catch (error) {
      logger.error(`Error cancelling import: ${error.message}`);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(500, 'Failed to cancel import');
    }
  }

  /**
   * Get import history for tenant
   */
  public async getImportHistory(tenantId: string, page: number = 1, limit: number = 10): Promise<{
    batches: IImportBatch[];
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      const skip = (page - 1) * limit;

      const [batches, total] = await Promise.all([
        ImportBatchModel.find({ tenantId })
          .populate('schemaId')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        ImportBatchModel.countDocuments({ tenantId }),
      ]);

      return {
        batches: batches as IImportBatch[],
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error(`Error getting import history: ${error.message}`);
      throw new HttpException(500, 'Failed to get import history');
    }
  }
}