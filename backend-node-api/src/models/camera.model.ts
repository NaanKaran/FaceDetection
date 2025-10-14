import { Document, Model, Schema, model } from 'mongoose';

export interface ICamera extends Document {
  name: string;
  type: 'webcam' | 'rtsp' | 'ip_camera';
  connectionString: string;
  isActive: boolean;
  location?: string;
  description?: string;
  settings: {
    resolution?: string;
    fps?: number;
    quality?: number;
  };
  lastConnected?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CameraSchema = new Schema<ICamera>({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['webcam', 'rtsp', 'ip_camera'],
  },
  connectionString: {
    type: String,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  location: {
    type: String,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
  },
  settings: {
    resolution: {
      type: String,
      default: '1080p',
    },
    fps: {
      type: Number,
      default: 30,
      min: 1,
      max: 60,
    },
    quality: {
      type: Number,
      default: 80,
      min: 1,
      max: 100,
    },
  },
  lastConnected: {
    type: Date,
  },
}, {
  timestamps: true,
});

CameraSchema.index({ name: 1 });
CameraSchema.index({ type: 1 });
CameraSchema.index({ isActive: 1 });

export const CameraModel: Model<ICamera> = model<ICamera>('Camera', CameraSchema);