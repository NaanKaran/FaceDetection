import { Schema, model, Document, Types } from 'mongoose';

export interface IFaceEmbedding extends Document {
  _id: Types.ObjectId;
  userId: string;
  name: string;
  embedding: number[];
  metadata: {
    tenantId?: string;
    schemaId?: string;
    importBatch?: string;
    [key: string]: any;
  };
  createdAt: Date;
  updatedAt: Date;
}

const FaceEmbeddingSchema = new Schema<IFaceEmbedding>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'face_embeddings',
  }
);

// Indexes for efficient querying
FaceEmbeddingSchema.index({ userId: 1 });
FaceEmbeddingSchema.index({ 'metadata.tenantId': 1 });
FaceEmbeddingSchema.index({ createdAt: -1 });

export const FaceEmbeddingModel = model<IFaceEmbedding>('FaceEmbedding', FaceEmbeddingSchema);
