// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Field Definition Types
export type FieldType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "email"
  | "image";

export interface FieldDefinition {
  name: string;
  type: FieldType;
  required: boolean;
  unique?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  defaultValue?: any;
}

// Schema Types
export interface Schema {
  _id: string;
  tenantId: string;
  schemaName: string;
  version: number;
  fields: FieldDefinition[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface CreateSchemaRequest {
  tenantId?: string;
  schemaName: string;
  fields: FieldDefinition[];
  version?: number;
  createdBy?: string;
}

export interface UpdateSchemaRequest {
  schemaName?: string;
  fields?: FieldDefinition[];
  isActive?: boolean;
}

// Dynamic User Types
export interface DynamicUser {
  _id: string;
  tenantId: string;
  schemaId: string;
  schemaVersion: number;
  userData: Record<string, any>;
  isActive: boolean;
  importBatch?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDynamicUserRequest {
  tenantId?: string;
  schemaId: string;
  userData: Record<string, any>;
  importBatch?: string;
}

export interface UpdateDynamicUserRequest {
  userData?: Record<string, any>;
  isActive?: boolean;
}

// Query Types
export interface QueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface SchemaQueryParams extends QueryParams {
  tenantId?: string;
  schemaName?: string;
  isActive?: boolean;
}

export interface DynamicUserQueryParams extends QueryParams {
  tenantId?: string;
  schemaId?: string;
  importBatch?: string;
  isActive?: boolean;
}

// CSV Import Types
export interface CsvImportResponse {
  batchId: string;
  message: string;
}

export interface ImportBatch {
  batchId: string;
  tenantId: string;
  schemaId: string;
  fileName: string;
  status: "processing" | "completed" | "failed" | "cancelled";
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  createdAt: string;
  completedAt?: string;
  errors: ImportError[];
}

export interface ImportError {
  row: number;
  field?: string;
  message: string;
  data?: any;
}

// UI State Types
export interface LoadingState {
  [key: string]: boolean;
}

export interface NotificationMessage {
  id: string;
  type: "success" | "error" | "info" | "warning";
  title: string;
  message?: string;
}
