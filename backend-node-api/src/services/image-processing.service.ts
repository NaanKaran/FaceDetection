import { Service } from 'typedi';
import { GridFSBucket, ObjectId } from 'mongodb';
import mongoose from 'mongoose';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createReadStream } from 'fs';
import * as https from 'https';
import * as http from 'http';
import { logger } from '@/utils/logger';
import { HttpException } from '@/exceptions/HttpException';

export interface ImageProcessingResult {
  originalValue: string;
  processedValue: string; // GridFS file ID or validated URL
  type: 'url' | 'gridfs';
  error?: string;
}

@Service()
export class ImageProcessingService {
  private gridFSBucket: GridFSBucket | null = null;

  constructor() {
    // GridFS will be initialized lazily when first needed
  }

  /**
   * Get or initialize GridFS bucket
   */
  private getGridFSBucket(): GridFSBucket {
    if (!this.gridFSBucket) {
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB connection not established');
      }
      
      this.gridFSBucket = new GridFSBucket(mongoose.connection.db, { bucketName: 'images' });
      logger.info('GridFS bucket initialized successfully');
    }
    
    return this.gridFSBucket;
  }

  /**
   * Process image field value - either URL or file path
   */
  public async processImageValue(value: string, tenantId: string, batchId: string): Promise<ImageProcessingResult> {
    try {
      if (!value || typeof value !== 'string') {
        return {
          originalValue: value,
          processedValue: value,
          type: 'url',
          error: 'Invalid image value'
        };
      }

      const trimmedValue = value.trim();

      // Check if it's a URL
      if (this.isUrl(trimmedValue)) {
        const validatedUrl = await this.validateImageUrl(trimmedValue);
        return {
          originalValue: value,
          processedValue: validatedUrl,
          type: 'url'
        };
      }

      // Check if it's a local file path
      if (await this.isValidFilePath(trimmedValue)) {
        const gridFSId = await this.storeFileInGridFS(trimmedValue, tenantId, batchId);
        return {
          originalValue: value,
          processedValue: `/images/${gridFSId}`, // Return URL to access the image
          type: 'gridfs'
        };
      }

      // If neither URL nor valid file path, return as-is with error
      return {
        originalValue: value,
        processedValue: trimmedValue,
        type: 'url',
        error: 'Invalid image URL or file path not accessible'
      };

    } catch (error) {
      logger.error(`Error processing image value: ${error.message}`, { value, tenantId, batchId });
      return {
        originalValue: value,
        processedValue: value,
        type: 'url',
        error: error.message
      };
    }
  }

  /**
   * Check if string is a valid URL
   */
  private isUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Validate that URL points to an accessible image
   */
  private async validateImageUrl(url: string): Promise<string> {
    return new Promise((resolve) => {
      try {
        const urlObj = new URL(url);
        const client = urlObj.protocol === 'https:' ? https : http;
        
        const req = client.request(url, { method: 'HEAD', timeout: 10000 }, (res) => {
          if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
            logger.warn(`Image URL not accessible: ${url}`, { statusCode: res.statusCode });
            resolve(url); // Return original URL even if not accessible
            return;
          }

          const contentType = res.headers['content-type'];
          if (!contentType || !contentType.startsWith('image/')) {
            logger.warn(`URL does not point to an image: ${url}`, { contentType });
            // Don't throw error, just warn - some valid images might not have proper content-type
          }

          resolve(url);
        });

        req.on('error', (error) => {
          logger.warn(`Failed to validate image URL: ${url}`, { error: error.message });
          resolve(url); // Return original URL even if validation fails
        });

        req.on('timeout', () => {
          logger.warn(`Timeout validating image URL: ${url}`);
          req.destroy();
          resolve(url);
        });

        req.end();
      } catch (error) {
        logger.warn(`Error parsing image URL: ${url}`, { error: error.message });
        resolve(url);
      }
    });
  }

  /**
   * Check if file path exists and is accessible
   */
  private async isValidFilePath(filePath: string): Promise<boolean> {
    try {
      const absolutePath = path.resolve(filePath);
      const stats = await fs.stat(absolutePath);
      
      // Check if it's a file and has a common image extension
      if (!stats.isFile()) {
        return false;
      }

      const ext = path.extname(absolutePath).toLowerCase();
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
      
      return imageExtensions.includes(ext);
    } catch {
      return false;
    }
  }

  /**
   * Store file in GridFS and return the file ID
   */
  private async storeFileInGridFS(filePath: string, tenantId: string, batchId: string): Promise<string> {
    const gridFSBucket = this.getGridFSBucket();

    try {
      const absolutePath = path.resolve(filePath);
      const fileName = path.basename(absolutePath);
      const stats = await fs.stat(absolutePath);

      // Create metadata
      const metadata = {
        tenantId,
        batchId,
        originalPath: filePath,
        uploadedAt: new Date(),
        contentLength: stats.size
      };

      // Create upload stream
      const uploadStream = gridFSBucket.openUploadStream(fileName, {
        metadata
      });

      // Create read stream and pipe to GridFS
      const readStream = createReadStream(absolutePath);
      
      return new Promise((resolve, reject) => {
        uploadStream.on('error', (error) => {
          logger.error(`GridFS upload error: ${error.message}`, { filePath, tenantId, batchId });
          reject(new Error(`Failed to upload image to GridFS: ${error.message}`));
        });

        uploadStream.on('finish', () => {
          logger.info(`File uploaded to GridFS successfully`, { 
            fileId: uploadStream.id.toString(), 
            fileName, 
            tenantId, 
            batchId 
          });
          resolve(uploadStream.id.toString());
        });

        readStream.on('error', (error) => {
          logger.error(`File read error: ${error.message}`, { filePath });
          reject(new Error(`Failed to read image file: ${error.message}`));
        });

        readStream.pipe(uploadStream);
      });

    } catch (error) {
      logger.error(`Error storing file in GridFS: ${error.message}`, { filePath, tenantId, batchId });
      throw new Error(`Failed to store image file: ${error.message}`);
    }
  }

  /**
   * Get image from GridFS by ID
   */
  public async getImageFromGridFS(fileId: string): Promise<{ stream: any; metadata: any }> {
    try {
      const gridFSBucket = this.getGridFSBucket();
      logger.info(`GridFS bucket initialized, attempting to find file: ${fileId}`);
      
      const objectId = new ObjectId(fileId);
      
      // Get file info
      const fileInfo = await gridFSBucket.find({ _id: objectId }).toArray();
      logger.info(`GridFS file search result: ${fileInfo.length} files found`);
      
      if (fileInfo.length === 0) {
        // List all files in GridFS for debugging
        const allFiles = await gridFSBucket.find({}).limit(10).toArray();
        logger.error(`Image not found in GridFS. FileId: ${fileId}, Available files: ${JSON.stringify(allFiles.map(f => ({ id: f._id, filename: f.filename })))}`);
        throw new HttpException(404, 'Image not found in GridFS');
      }

      logger.info(`Found file in GridFS: ${fileInfo[0].filename}, size: ${fileInfo[0].length} bytes`);

      // Create download stream
      const downloadStream = gridFSBucket.openDownloadStream(objectId);

      return {
        stream: downloadStream,
        metadata: fileInfo[0]
      };

    } catch (error) {
      logger.error(`Error retrieving image from GridFS: ${error.message}`, { fileId });
      
      if (error instanceof HttpException) {
        throw error;
      }
      
      throw new HttpException(500, 'Failed to retrieve image');
    }
  }

  /**
   * Delete image from GridFS
   */
  public async deleteImageFromGridFS(fileId: string): Promise<void> {
    const gridFSBucket = this.getGridFSBucket();

    try {
      const objectId = new ObjectId(fileId);
      await gridFSBucket.delete(objectId);
      
      logger.info(`Image deleted from GridFS`, { fileId });
    } catch (error) {
      logger.error(`Error deleting image from GridFS: ${error.message}`, { fileId });
      throw new HttpException(500, 'Failed to delete image');
    }
  }

  /**
   * Batch process image values for CSV import
   */
  public async batchProcessImages(
    records: Array<{ data: Record<string, any>; rowNumber: number }>,
    schema: any,
    tenantId: string,
    batchId: string
  ): Promise<{
    processedRecords: Array<{ data: Record<string, any>; rowNumber: number }>;
    errors: Array<{ row: number; field: string; message: string; data?: any }>;
  }> {
    const processedRecords: Array<{ data: Record<string, any>; rowNumber: number }> = [];
    const errors: Array<{ row: number; field: string; message: string; data?: any }> = [];

    // Find image fields in schema
    const imageFields = schema.fields
      .filter((field: any) => field.type === 'image')
      .map((field: any) => field.name);

    if (imageFields.length === 0) {
      return { processedRecords: records, errors };
    }

    // Process each record
    for (const record of records) {
      const processedData = { ...record.data };
      let hasErrors = false;

      // Process each image field in the record
      for (const fieldName of imageFields) {
        const fieldValue = record.data[fieldName];
        
        if (fieldValue != null && fieldValue !== '') {
          try {
            const result = await this.processImageValue(fieldValue, tenantId, batchId);
            
            if (result.error) {
              errors.push({
                row: record.rowNumber,
                field: fieldName,
                message: `Image processing error: ${result.error}`,
                data: { originalValue: fieldValue }
              });
              hasErrors = true;
            } else {
              processedData[fieldName] = result.processedValue;
            }
          } catch (error) {
            errors.push({
              row: record.rowNumber,
              field: fieldName,
              message: `Failed to process image: ${error.message}`,
              data: { originalValue: fieldValue }
            });
            hasErrors = true;
          }
        }
      }

      // Only include record if no critical errors occurred
      if (!hasErrors || processedData) {
        processedRecords.push({
          ...record,
          data: processedData
        });
      }
    }

    return { processedRecords, errors };
  }
}