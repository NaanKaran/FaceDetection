import { Document, Model, Schema, model } from 'mongoose';

export interface IEvent extends Document {
  name: string;
  description?: string;
  type: 'attendance' | 'meeting' | 'training' | 'conference';
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  startTime: Date;
  endTime: Date;
  assignedUsers: string[]; // Array of user IDs from DynamicUser
  assignedCameras: Schema.Types.ObjectId[]; // Array of Camera IDs
  location?: string;
  settings: {
    autoMarkAttendance: boolean;
    requireMinConfidence: number;
    allowLateJoin: boolean;
    maxLateJoinMinutes: number;
    notifyAbsent: boolean;
  };
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const EventSchema = new Schema<IEvent>({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['attendance', 'meeting', 'training', 'conference'],
    default: 'attendance',
  },
  status: {
    type: String,
    required: true,
    enum: ['scheduled', 'active', 'completed', 'cancelled'],
    default: 'scheduled',
  },
  startTime: {
    type: Date,
    required: true,
  },
  endTime: {
    type: Date,
    required: true,
  },
  assignedUsers: [{
    type: String,
    required: true,
  }],
  assignedCameras: [{
    type: Schema.Types.ObjectId,
    ref: 'Camera',
    required: true,
  }],
  location: {
    type: String,
    trim: true,
  },
  settings: {
    autoMarkAttendance: {
      type: Boolean,
      default: true,
    },
    requireMinConfidence: {
      type: Number,
      default: 0.7,
      min: 0.1,
      max: 1.0,
    },
    allowLateJoin: {
      type: Boolean,
      default: true,
    },
    maxLateJoinMinutes: {
      type: Number,
      default: 15,
      min: 0,
    },
    notifyAbsent: {
      type: Boolean,
      default: false,
    },
  },
  createdBy: {
    type: String,
    required: true,
  },
}, {
  timestamps: true,
});

// Indexes for efficient queries
EventSchema.index({ status: 1 });
EventSchema.index({ startTime: 1, endTime: 1 });
EventSchema.index({ assignedUsers: 1 });
EventSchema.index({ assignedCameras: 1 });
EventSchema.index({ createdBy: 1 });

// Compound index for active events
EventSchema.index({ status: 1, startTime: 1, endTime: 1 });

export const EventModel: Model<IEvent> = model<IEvent>('Event', EventSchema);