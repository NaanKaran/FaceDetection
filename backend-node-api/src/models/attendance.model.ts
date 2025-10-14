import { Document, Model, Schema, model } from 'mongoose';

export interface IAttendance extends Document {
  eventId: Schema.Types.ObjectId;
  userId: string; // Reference to DynamicUser ID
  userName: string; // Cached name for quick display
  status: 'present' | 'absent' | 'late' | 'partial';
  detectionData: {
    cameraId: Schema.Types.ObjectId;
    detectedAt: Date;
    confidence: number;
    faceId?: string; // Reference to face in face-detection-service
    bbox?: number[]; // Bounding box coordinates [x1, y1, x2, y2]
    image?: string; // Base64 encoded cropped face image
  }[];
  firstDetected?: Date;
  lastDetected?: Date;
  totalDetections: number;
  averageConfidence: number;
  minutesPresent: number;
  isManualOverride: boolean;
  manualOverrideReason?: string;
  manualOverrideBy?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>({
  eventId: {
    type: Schema.Types.ObjectId,
    ref: 'Event',
    required: true,
    index: true,
  },
  userId: {
    type: String,
    required: true,
    index: true,
  },
  userName: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    required: true,
    enum: ['present', 'absent', 'late', 'partial'],
    default: 'absent',
  },
  detectionData: [{
    cameraId: {
      type: Schema.Types.ObjectId,
      ref: 'Camera',
      required: true,
    },
    detectedAt: {
      type: Date,
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
    },
    faceId: {
      type: String,
    },
    bbox: [{
      type: Number,
    }],
    image: {
      type: String, // Base64 encoded image
    },
  }],
  firstDetected: {
    type: Date,
  },
  lastDetected: {
    type: Date,
  },
  totalDetections: {
    type: Number,
    default: 0,
  },
  averageConfidence: {
    type: Number,
    default: 0,
    min: 0.0,
    max: 1.0,
  },
  minutesPresent: {
    type: Number,
    default: 0,
  },
  isManualOverride: {
    type: Boolean,
    default: false,
  },
  manualOverrideReason: {
    type: String,
    trim: true,
  },
  manualOverrideBy: {
    type: String,
    trim: true,
  },
  notes: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

// Compound indexes for efficient queries
AttendanceSchema.index({ eventId: 1, userId: 1 }, { unique: true }); // One attendance record per user per event
AttendanceSchema.index({ eventId: 1, status: 1 });
AttendanceSchema.index({ userId: 1, createdAt: -1 });
AttendanceSchema.index({ 'detectionData.cameraId': 1 });
AttendanceSchema.index({ 'detectionData.detectedAt': -1 });

// Pre-save middleware to calculate statistics
AttendanceSchema.pre('save', function(this: IAttendance, next) {
  if (this.detectionData && this.detectionData.length > 0) {
    // Calculate statistics from detection data
    this.totalDetections = this.detectionData.length;
    
    const confidenceSum = this.detectionData.reduce((sum, detection) => sum + detection.confidence, 0);
    this.averageConfidence = Math.round((confidenceSum / this.totalDetections) * 100) / 100;
    
    // Find first and last detection times
    const sortedDetections = this.detectionData
      .map(d => d.detectedAt)
      .sort((a, b) => a.getTime() - b.getTime());
    
    this.firstDetected = sortedDetections[0];
    this.lastDetected = sortedDetections[sortedDetections.length - 1];
    
    // Calculate minutes present (rough estimate)
    if (this.firstDetected && this.lastDetected) {
      this.minutesPresent = Math.round((this.lastDetected.getTime() - this.firstDetected.getTime()) / (1000 * 60));
    }
    
    // Update status based on detections
    if (!this.isManualOverride) {
      this.status = this.totalDetections > 0 ? 'present' : 'absent';
    }
  }
  
  next();
});

export const AttendanceModel: Model<IAttendance> = model<IAttendance>('Attendance', AttendanceSchema);