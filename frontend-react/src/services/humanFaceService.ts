import * as Human from '@vladmandic/human';

export interface FaceDetectionResult {
  bbox: number[];
  confidence: number;
  embedding: number[];
  mesh?: number[][];
}

export interface FaceRecognitionResult {
  userId?: string;
  name: string;
  similarity: number;
  bbox: number[];
  isMatch: boolean;
}

class HumanFaceService {
  private human: Human.Human | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize Human library with browser-optimized configuration
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const config: Partial<Human.Config> = {
          backend: 'webgl', // Use WebGL for browser
          modelBasePath: 'https://cdn.jsdelivr.net/npm/@vladmandic/human/models',
          face: {
            enabled: true,
            detector: {
              enabled: true,
              rotation: true,
              maxDetected: 10,
              minConfidence: 0.5,
            },
            mesh: { enabled: true },
            iris: { enabled: false },
            description: { enabled: true }, // Face embeddings
            emotion: { enabled: false },
            antispoof: { enabled: false },
            liveness: { enabled: false },
          },
          body: { enabled: false },
          hand: { enabled: false },
          object: { enabled: false },
          gesture: { enabled: false },
        };

        this.human = new Human.Human(config);
        await this.human.load();
        await this.human.warmup();

        this.isInitialized = true;
        console.log('Human face detection service initialized');
      } catch (error) {
        console.error('Failed to initialize Human service:', error);
        throw error;
      }
    })();

    return this.initPromise;
  }

  /**
   * Detect faces in an image
   */
  async detectFaces(
    image: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageData | ImageBitmap
  ): Promise<FaceDetectionResult[]> {
    if (!this.human) {
      await this.initialize();
    }

    try {
      const result = await this.human!.detect(image);

      if (!result.face || result.face.length === 0) {
        return [];
      }

      const faces: FaceDetectionResult[] = result.face
        .filter(face => face.embedding && face.embedding.length > 0)
        .map(face => ({
          bbox: [face.box[0], face.box[1], face.box[2], face.box[3]],
          confidence: face.boxScore || face.score || 0,
          embedding: face.embedding ? Array.from(face.embedding) : [],
          mesh: face.mesh ? face.mesh.map((point: any) => [point[0] || 0, point[1] || 0]) : undefined,
        }));

      return faces;
    } catch (error) {
      console.error('Error detecting faces:', error);
      return [];
    }
  }

  /**
   * Detect faces from image file
   */
  async detectFacesFromFile(file: File): Promise<FaceDetectionResult[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const img = new Image();
        img.onload = async () => {
          try {
            const faces = await this.detectFaces(img);
            resolve(faces);
          } catch (error) {
            reject(error);
          }
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Detect faces from video element
   */
  async detectFacesFromVideo(video: HTMLVideoElement): Promise<FaceDetectionResult[]> {
    return this.detectFaces(video);
  }

  /**
   * Detect faces from canvas
   */
  async detectFacesFromCanvas(canvas: HTMLCanvasElement): Promise<FaceDetectionResult[]> {
    return this.detectFaces(canvas);
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  cosineSimilarity(embeddingA: number[], embeddingB: number[]): number {
    if (embeddingA.length !== embeddingB.length) {
      throw new Error('Embeddings must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < embeddingA.length; i++) {
      dotProduct += embeddingA[i] * embeddingB[i];
      normA += embeddingA[i] * embeddingA[i];
      normB += embeddingB[i] * embeddingB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Match detected face against stored embeddings
   */
  matchFace(
    detectedEmbedding: number[],
    storedEmbeddings: Array<{ userId: string; name: string; embedding: number[] }>,
    threshold: number = 0.5
  ): FaceRecognitionResult | null {
    let bestMatch: FaceRecognitionResult | null = null;
    let bestSimilarity = threshold;

    for (const stored of storedEmbeddings) {
      const similarity = this.cosineSimilarity(detectedEmbedding, stored.embedding);

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestMatch = {
          userId: stored.userId,
          name: stored.name,
          similarity,
          bbox: [],
          isMatch: true,
        };
      }
    }

    return bestMatch;
  }

  /**
   * Get Human instance for direct access
   */
  getHuman(): Human.Human | null {
    return this.human;
  }

  /**
   * Check if service is initialized
   */
  isReady(): boolean {
    return this.isInitialized;
  }
}

// Export singleton instance
export const humanFaceService = new HumanFaceService();
export default humanFaceService;
