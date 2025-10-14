import React, { useState, useRef } from 'react';
import type { FC } from 'react';
import { DocumentArrowUpIcon, CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Button from './ui/Button';
import Select from './ui/Select';
import Modal from './ui/Modal';
import type { Schema, ImportBatch } from '../types';
import { toast } from 'react-hot-toast';
import clsx from 'clsx';

interface CsvUploadProps {
  isOpen: boolean;
  onClose: () => void;
  schemas: Schema[];
  onUpload: (file: File, schemaId: string) => Promise<{ batchId: string; message: string }>;
  onCheckStatus: (batchId: string) => Promise<ImportBatch>;
  loading?: boolean;
}

const CsvUpload: FC<CsvUploadProps> = ({
  isOpen,
  onClose,
  schemas,
  onUpload,
  onCheckStatus,
  loading = false,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedSchema, setSelectedSchema] = useState<string>('');
  const [dragOver, setDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    batchId?: string;
    status?: 'uploading' | 'processing' | 'completed' | 'failed' | 'cancelled';
    batch?: ImportBatch;
  }>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const schemaOptions = schemas.map(schema => ({
    value: schema._id,
    label: schema.schemaName,
  }));

  const handleFileSelect = (file: File) => {
    if (file.type !== 'text/csv' && !file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Please select a CSV file');
      return;
    }

    if (file.size > 50 * 1024 * 1024) { // 50MB limit
      toast.error('File size must be less than 50MB');
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedSchema) {
      toast.error('Please select both a file and schema');
      return;
    }

    try {
      setUploadStatus({ status: 'uploading' });
      const result = await onUpload(selectedFile, selectedSchema);
      
      setUploadStatus({
        batchId: result.batchId,
        status: 'processing',
      });

      toast.success('CSV upload started! Checking progress...');
      
      // Start polling for status
      pollImportStatus(result.batchId);
    } catch (error: any) {
      console.error('Upload error:', error);
      setUploadStatus({ status: 'failed' });
      toast.error(error.response?.data?.message || 'Upload failed');
    }
  };

  const pollImportStatus = async (batchId: string) => {
    try {
      const batch = await onCheckStatus(batchId);
      setUploadStatus({
        batchId,
        status: batch.status,
        batch,
      });

      if (batch.status === 'processing') {
        // Continue polling every 2 seconds
        setTimeout(() => pollImportStatus(batchId), 2000);
      } else if (batch.status === 'completed') {
        toast.success(`Import completed! ${batch.successfulRecords} records imported successfully`);
      } else if (batch.status === 'failed') {
        toast.error('Import failed. Please check the errors and try again.');
      }
    } catch (error) {
      console.error('Status check error:', error);
      setUploadStatus({ status: 'failed' });
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setSelectedSchema('');
    setUploadStatus({});
    onClose();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return 'text-blue-600';
      case 'completed':
        return 'text-green-600';
      case 'failed':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircleIcon className="h-5 w-5 text-green-600" />;
      case 'failed':
        return <ExclamationTriangleIcon className="h-5 w-5 text-red-600" />;
      case 'uploading':
      case 'processing':
        return (
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
        );
      default:
        return null;
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Upload CSV File" size="lg">
      <div className="space-y-6">
        {/* Schema Selection */}
        <Select
          label="Select Schema"
          value={selectedSchema}
          onChange={(e) => setSelectedSchema(e.target.value)}
          options={[
            { value: '', label: 'Choose a schema...' },
            ...schemaOptions,
          ]}
        />

        {/* File Upload Area */}
        <div>
          <label className="block text-sm font-medium leading-6 text-gray-900 mb-2">
            CSV File
          </label>
          <div
            className={clsx(
              'mt-2 flex justify-center rounded-lg border border-dashed px-6 py-10 transition-colors',
              {
                'border-gray-900/25 hover:border-gray-900/50': !dragOver,
                'border-blue-500 bg-blue-50': dragOver,
              }
            )}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <div className="text-center">
              <DocumentArrowUpIcon className="mx-auto h-12 w-12 text-gray-300" />
              <div className="mt-4 flex text-sm leading-6 text-gray-600">
                <label
                  htmlFor="file-upload"
                  className="relative cursor-pointer rounded-md bg-white font-semibold text-blue-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 hover:text-blue-500"
                >
                  <span>Upload a file</span>
                  <input
                    ref={fileInputRef}
                    id="file-upload"
                    name="file-upload"
                    type="file"
                    className="sr-only"
                    accept=".csv"
                    onChange={handleFileInputChange}
                  />
                </label>
                <p className="pl-1">or drag and drop</p>
              </div>
              <p className="text-xs leading-5 text-gray-600">CSV files up to 50MB</p>
            </div>
          </div>
        </div>

        {/* Selected File Info */}
        {selectedFile && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Selected File</h4>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-700">{selectedFile.name}</p>
                <p className="text-xs text-gray-500">{formatFileSize(selectedFile.size)}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedFile(null)}
              >
                Remove
              </Button>
            </div>
          </div>
        )}

        {/* Upload Status */}
        {uploadStatus.status && (
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-gray-900">Import Status</h4>
              <div className="flex items-center space-x-2">
                {getStatusIcon(uploadStatus.status)}
                <span className={clsx('text-sm font-medium', getStatusColor(uploadStatus.status))}>
                  {uploadStatus.status?.toUpperCase()}
                </span>
              </div>
            </div>

            {uploadStatus.batch && (
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>Total Records:</span>
                  <span className="font-medium">{uploadStatus.batch.totalRecords}</span>
                </div>
                <div className="flex justify-between">
                  <span>Successful:</span>
                  <span className="font-medium text-green-600">{uploadStatus.batch.successfulRecords}</span>
                </div>
                <div className="flex justify-between">
                  <span>Failed:</span>
                  <span className="font-medium text-red-600">{uploadStatus.batch.failedRecords}</span>
                </div>
                
                {uploadStatus.batch.errors.length > 0 && (
                  <div className="mt-4">
                    <h5 className="text-sm font-medium text-gray-900 mb-2">Errors:</h5>
                    <div className="bg-red-50 rounded-md p-3 max-h-32 overflow-y-auto">
                      {uploadStatus.batch.errors.slice(0, 5).map((error, index) => (
                        <p key={index} className="text-xs text-red-700">
                          Row {error.row}: {error.message}
                        </p>
                      ))}
                      {uploadStatus.batch.errors.length > 5 && (
                        <p className="text-xs text-red-600 mt-1">
                          ... and {uploadStatus.batch.errors.length - 5} more errors
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={handleClose}>
            Close
          </Button>
          <Button
            onClick={handleUpload}
            loading={loading || uploadStatus.status === 'uploading'}
            disabled={!selectedFile || !selectedSchema || uploadStatus.status === 'processing'}
          >
            Upload CSV
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default CsvUpload;