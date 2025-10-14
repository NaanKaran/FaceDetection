import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

/**
 * CSV file upload configuration
 */
const csvStorage = multer.memoryStorage();

const csvFileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Check file type
  if (file.mimetype === 'text/csv' || file.originalname.toLowerCase().endsWith('.csv')) {
    cb(null, true);
  } else {
    logger.warn(`Invalid file type uploaded: ${file.mimetype}, filename: ${file.originalname}`);
    cb(new HttpException(400, 'Only CSV files are allowed') as any, false);
  }
};

const csvUpload = multer({
  storage: csvStorage,
  fileFilter: csvFileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    fieldSize: 1024 * 1024, // 1MB field size limit
  },
});

/**
 * Middleware for single CSV file upload
 */
export const uploadCsvFile = csvUpload.single('csvFile');

/**
 * Error handler for multer errors
 */
export const handleUploadErrors = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    logger.error(`Multer error: ${error.message}`);
    
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(400).json({
          success: false,
          message: 'File size too large. Maximum size is 50MB.',
          error: 'FILE_TOO_LARGE'
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          success: false,
          message: 'Too many files. Only one file is allowed.',
          error: 'TOO_MANY_FILES'
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          success: false,
          message: 'Unexpected field name. Use "csvFile" as the field name.',
          error: 'UNEXPECTED_FIELD'
        });
      default:
        return res.status(400).json({
          success: false,
          message: `Upload error: ${error.message}`,
          error: 'UPLOAD_ERROR'
        });
    }
  }

  // Handle custom validation errors
  if (error instanceof HttpException) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
      error: 'VALIDATION_ERROR'
    });
  }

  next(error);
};

/**
 * Middleware to validate CSV file content before processing
 */
export const validateCsvContent = (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      throw new HttpException(400, 'CSV file is required');
    }

    // Check if file is empty
    if (req.file.size === 0) {
      throw new HttpException(400, 'CSV file is empty');
    }

    // Basic CSV format validation - check if it contains at least one comma or newline
    const fileContent = req.file.buffer.toString('utf8', 0, Math.min(1000, req.file.size));
    
    if (!fileContent.includes(',') && !fileContent.includes('\n') && !fileContent.includes('\r')) {
      throw new HttpException(400, 'File does not appear to be a valid CSV format');
    }

    // Check for potential encoding issues
    if (fileContent.includes('\uFFFD')) {
      logger.warn('CSV file may have encoding issues');
    }

    logger.info(`CSV file validated: ${req.file.originalname}, size: ${req.file.size} bytes`);
    next();
  } catch (error) {
    logger.error(`CSV validation error: ${error.message}`);
    next(error);
  }
};