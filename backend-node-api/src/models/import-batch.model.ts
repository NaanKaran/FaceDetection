import { Document, Model, Schema, model } from 'mongoose';

export interface IImportBatch extends Document {
  batchId: string;
  tenantId: string;
  schemaId: string;
  fileName: string;
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  status: 'processing' | 'completed' | 'failed' | 'cancelled';
  errors: Array<{
    row: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  createdBy: string;
}

const ImportErrorSchema = new Schema({
  row: {
    type: Number,
    required: true,
  },
  field: {
    type: String,
  },
  message: {
    type: String,
    required: true,
  },
  data: {
    type: Schema.Types.Mixed,
  },
}, { _id: false });

const ImportBatchSchema = new Schema<IImportBatch>({
  batchId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  tenantId: {
    type: String,
    required: true,
    index: true,
  },
  schemaId: {
    type: Schema.Types.ObjectId,
    ref: 'UserSchema',
    required: true,
  },
  fileName: {
    type: String,
    required: true,
  },
  totalRecords: {
    type: Number,
    default: 0,
    min: 0,
  },
  successfulRecords: {
    type: Number,
    default: 0,
    min: 0,
  },
  failedRecords: {
    type: Number,
    default: 0,
    min: 0,
  },
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed', 'cancelled'],
    default: 'processing',
  },
  errors: {
    type: [ImportErrorSchema],
    default: [],
  },
  completedAt: {
    type: Date,
  },
  createdBy: {
    type: String,
    required: true,
  },
}, {
  timestamps: true,
});

ImportBatchSchema.index({ tenantId: 1, status: 1 });
ImportBatchSchema.index({ createdBy: 1, status: 1 });

export const ImportBatchModel: Model<IImportBatch> = model<IImportBatch>('ImportBatch', ImportBatchSchema);