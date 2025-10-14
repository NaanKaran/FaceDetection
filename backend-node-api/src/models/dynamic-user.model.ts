import { Document, Model, Schema, model } from 'mongoose';

export interface IDynamicUser extends Document {
  tenantId: string;
  schemaId: string;
  schemaVersion: number;
  userData: Record<string, any>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  importBatch?: string;
}

const DynamicUserSchema = new Schema<IDynamicUser>({
  tenantId: {
    type: String,
    required: true,
    index: true,
  },
  schemaId: {
    type: Schema.Types.ObjectId,
    ref: 'UserSchema',
    required: true,
    index: true,
  },
  schemaVersion: {
    type: Number,
    required: true,
    min: 1,
  },
  userData: {
    type: Schema.Types.Mixed,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  importBatch: {
    type: String,
    index: true,
  },
}, {
  timestamps: true,
});

DynamicUserSchema.index({ tenantId: 1, isActive: 1 });
DynamicUserSchema.index({ tenantId: 1, schemaId: 1 });
DynamicUserSchema.index({ importBatch: 1 });

export const DynamicUserModel: Model<IDynamicUser> = model<IDynamicUser>('DynamicUser', DynamicUserSchema);