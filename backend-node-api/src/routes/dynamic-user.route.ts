import { Router } from 'express';
import { DynamicUserController } from '@/controllers/dynamic-user.controller';
import { CreateDynamicUserDto, UpdateDynamicUserDto } from '@/dtos/dynamic-user.dto';
import { ValidationMiddleware } from '@/middlewares/validation.middleware';
import { uploadCsvFile, handleUploadErrors, validateCsvContent } from '@/middlewares/upload.middleware';
import { Routes } from '@/interfaces/routes.interface';

export class DynamicUserRoute implements Routes {
  public path = '/dynamic-users';
  public router = Router();
  public dynamicUserController = new DynamicUserController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    /**
     * @route   POST /dynamic-users
     * @desc    Create a new dynamic user
     * @access  Private (Admin)
     */
    this.router.post(
      `${this.path}`,
      ValidationMiddleware(CreateDynamicUserDto),
      this.dynamicUserController.createDynamicUser
    );

    /**
     * @route   GET /dynamic-users
     * @desc    Get dynamic users with pagination and filtering
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}`,
      this.dynamicUserController.getDynamicUsers
    );

    /**
     * @route   GET /dynamic-users/:userId
     * @desc    Get dynamic user by ID
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/:userId`,
      this.dynamicUserController.getDynamicUserById
    );

    /**
     * @route   PUT /dynamic-users/:userId
     * @desc    Update dynamic user
     * @access  Private (Admin)
     */
    this.router.put(
      `${this.path}/:userId`,
      ValidationMiddleware(UpdateDynamicUserDto),
      this.dynamicUserController.updateDynamicUser
    );

    /**
     * @route   DELETE /dynamic-users/:userId
     * @desc    Delete dynamic user (soft delete)
     * @access  Private (Admin)
     */
    this.router.delete(
      `${this.path}/:userId`,
      this.dynamicUserController.deleteDynamicUser
    );

    /**
     * @route   POST /dynamic-users/upload-csv
     * @desc    Upload CSV file to create multiple users
     * @access  Private (Admin)
     */
    this.router.post(
      `${this.path}/upload-csv`,
      uploadCsvFile,
      handleUploadErrors,
      validateCsvContent,
      this.dynamicUserController.uploadCsv
    );

    /**
     * @route   GET /dynamic-users/import-status/:batchId
     * @desc    Get import status
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/import-status/:batchId`,
      this.dynamicUserController.getImportStatus
    );

    /**
     * @route   POST /dynamic-users/cancel-import/:batchId
     * @desc    Cancel import
     * @access  Private (Admin)
     */
    this.router.post(
      `${this.path}/cancel-import/:batchId`,
      this.dynamicUserController.cancelImport
    );

    /**
     * @route   GET /dynamic-users/import-history
     * @desc    Get import history
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/import-history`,
      this.dynamicUserController.getImportHistory
    );

    /**
     * @route   GET /dynamic-users/batch/:batchId
     * @desc    Get users by import batch
     * @access  Private (Admin)
     */
    this.router.get(
      `${this.path}/batch/:batchId`,
      this.dynamicUserController.getUsersByImportBatch
    );
  }
}