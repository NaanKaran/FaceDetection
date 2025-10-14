import { Document, Model, Schema, model } from 'mongoose';

export interface FieldDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'email' | 'image';
  required: boolean;
  unique?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  defaultValue?: any;
}

export interface IUserSchema extends Document {
  tenantId: string;
  schemaName: string;
  version: number;
  fields: FieldDefinition[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

const FieldDefinitionSchema = new Schema<FieldDefinition>({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['string', 'number', 'boolean', 'date', 'email', 'image'],
    required: true,
  },
  required: {
    type: Boolean,
    default: false,
  },
  unique: {
    type: Boolean,
    default: false,
  },
  minLength: {
    type: Number,
    min: 0,
  },
  maxLength: {
    type: Number,
    min: 1,
  },
  min: {
    type: Number,
  },
  max: {
    type: Number,
  },
  pattern: {
    type: String,
  },
  defaultValue: {
    type: Schema.Types.Mixed,
  },
}, { _id: false });

const UserSchemaDefinition = new Schema<IUserSchema>({
  tenantId: {
    type: String,
    required: true,
    index: true,
  },
  schemaName: {
    type: String,
    required: true,
    trim: true,
  },
  version: {
    type: Number,
    required: true,
    default: 1,
    min: 1,
  },
  fields: {
    type: [FieldDefinitionSchema],
    required: true,
    validate: {
      validator: (fields: FieldDefinition[]) => fields.length > 0,
      message: 'Schema must have at least one field',
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: String,
    required: true,
  },
}, {
  timestamps: true,
});

UserSchemaDefinition.index({ tenantId: 1, schemaName: 1, version: 1 }, { unique: true });
UserSchemaDefinition.index({ tenantId: 1, isActive: 1 });

export const UserSchemaModel: Model<IUserSchema> = model<IUserSchema>('UserSchema', UserSchemaDefinition);