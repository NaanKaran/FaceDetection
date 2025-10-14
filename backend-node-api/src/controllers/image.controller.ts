import { NextFunction, Request, Response } from 'express';
import { Container } from 'typedi';
import { ImageProcessingService } from '@/services/image-processing.service';
import { logger } from '@/utils/logger';

export class ImageController {
  public imageProcessingService = Container.get(ImageProcessingService);

  /**
   * Get image from GridFS by file ID
   */
  public getImage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { fileId } = req.params;
      logger.info(`Attempting to serve image with ID: ${fileId}`);

      if (!fileId) {
        logger.warn('Image request missing file ID');
        res.status(400).json({ success: false, message: 'File ID is required' });
        return;
      }

      const result = await this.imageProcessingService.getImageFromGridFS(fileId);
      logger.info(`Successfully retrieved image metadata for ${fileId}: ${result.metadata.filename}`);

      // Set appropriate headers
      const metadata = result.metadata;
      const filename = metadata.filename || 'image';
      const contentType = this.getContentType(filename);

      res.set({
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
      });

      if (metadata.length) {
        res.set('Content-Length', metadata.length.toString());
      }

      // Pipe the GridFS stream to the response
      result.stream.pipe(res);

      result.stream.on('error', (error: Error) => {
        logger.error(`Error streaming image: ${error.message}`, { fileId });
        if (!res.headersSent) {
          res.status(500).json({ success: false, message: 'Error streaming image' });
        }
      });

    } catch (error) {
      logger.error(`Error getting image: ${error.message}`, { fileId: req.params.fileId, error: error.stack });
      
      // Send a proper error response instead of calling next()
      if (!res.headersSent) {
        res.status(404).json({ success: false, message: 'Image not found' });
      }
    }
  };

  /**
   * Get image metadata
   */
  public getImageInfo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { fileId } = req.params;

      if (!fileId) {
        res.status(400).json({ success: false, message: 'File ID is required' });
        return;
      }

      const result = await this.imageProcessingService.getImageFromGridFS(fileId);
      
      // Close the stream since we only want metadata
      result.stream.destroy();

      const imageInfo = {
        id: result.metadata._id,
        filename: result.metadata.filename,
        uploadDate: result.metadata.uploadDate,
        length: result.metadata.length,
        contentType: this.getContentType(result.metadata.filename || ''),
        metadata: result.metadata.metadata || {}
      };

      res.json({
        success: true,
        data: imageInfo
      });

    } catch (error) {
      logger.error(`Error getting image info: ${error.message}`, { fileId: req.params.fileId });
      next(error);
    }
  };

  /**
   * Delete image from GridFS
   */
  public deleteImage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { fileId } = req.params;

      if (!fileId) {
        res.status(400).json({ success: false, message: 'File ID is required' });
        return;
      }

      await this.imageProcessingService.deleteImageFromGridFS(fileId);

      res.json({
        success: true,
        message: 'Image deleted successfully'
      });

    } catch (error) {
      logger.error(`Error deleting image: ${error.message}`, { fileId: req.params.fileId });
      next(error);
    }
  };

  /**
   * Get content type based on file extension
   */
  private getContentType(filename: string): string {
    const ext = filename.toLowerCase().split('.').pop();
    
    const contentTypes: Record<string, string> = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'webp': 'image/webp',
      'svg': 'image/svg+xml'
    };

    return contentTypes[ext || ''] || 'image/jpeg';
  }
}