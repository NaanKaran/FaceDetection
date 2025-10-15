# Frontend Face Detection Migration

## Overview
Migrated face detection from backend (Node.js + @vladmandic/human) to **frontend (Browser + @vladmandic/human)** to avoid TensorFlow.js compatibility issues on the server.

## Architecture Change

### Before (Backend Detection)
```
┌─────────┐     Image      ┌─────────┐     Embedding     ┌──────────┐
│ Browser │ ──────────────▶│ Node.js │ ─────────────────▶│ MongoDB  │
│         │                 │ + Human │ ◀─────────────────│          │
└─────────┘                 └─────────┘   Match Result    └──────────┘
```

### After (Frontend Detection)
```
┌──────────────────────────┐     Embedding    ┌──────────┐
│ Browser + Human          │ ────────────────▶│ Node.js  │
│ • Face Detection         │                   │ (Store)  │
│ • Embedding Generation   │ ◀────────────────│          │
│ • Local Matching         │   Match Result    └──────────┘
└──────────────────────────┘                        │
                                                    ▼
                                              ┌──────────┐
                                              │ MongoDB  │
                                              └──────────┘
```

## Benefits

✅ **No Server Compatibility Issues** - No TensorFlow.js Node.js bindings needed
✅ **Reduced Server Load** - Face detection runs on client's GPU (WebGL)
✅ **Better Privacy** - Images don't leave the browser
✅ **Faster Processing** - Direct GPU acceleration in browser
✅ **Easier Deployment** - No native dependencies to compile

## Implementation

### Frontend Service

**File:** `frontend-react/src/services/humanFaceService.ts`

```typescript
import * as Human from '@vladmandic/human';

class HumanFaceService {
  // Initialize with WebGL backend
  async initialize() {
    this.human = new Human.Human({
      backend: 'webgl',
      face: {
        detector: { enabled: true },
        description: { enabled: true }, // Embeddings
      }
    });
  }

  // Detect faces from image/video
  async detectFaces(image) {
    const result = await this.human.detect(image);
    return result.face.map(f => ({
      bbox: f.box,
      embedding: f.embedding,
      confidence: f.score
    }));
  }

  // Match face locally
  matchFace(embedding, storedEmbeddings, threshold = 0.5) {
    // Calculate cosine similarity
    // Return best match
  }
}
```

### Backend API

**File:** `backend-node-api/src/services/embedding.service.ts`

Backend now only handles:
- **Store** embeddings: `POST /api/embeddings/store`
- **Search** similar embeddings: `POST /api/embeddings/search`
- **Get** all embeddings: `GET /api/embeddings/all`
- **Delete** embeddings: `DELETE /api/embeddings/:id`
- **Stats**: `GET /api/embeddings/stats`

## Usage Examples

### 1. Register User Face (Frontend)

```typescript
import { humanFaceService } from '@/services/humanFaceService';
import axios from 'axios';

async function registerUserFace(userId: string, name: string, imageFile: File) {
  // 1. Detect face in browser
  const faces = await humanFaceService.detectFacesFromFile(imageFile);

  if (faces.length === 0) {
    throw new Error('No face detected');
  }

  // 2. Store embedding in backend
  const response = await axios.post('/api/embeddings/store', {
    userId,
    name,
    embedding: faces[0].embedding,
    metadata: { registeredAt: new Date() }
  });

  return response.data;
}
```

### 2. Recognize Face (Frontend)

```typescript
async function recognizeFace(imageFile: File) {
  // 1. Detect face in browser
  const faces = await humanFaceService.detectFacesFromFile(imageFile);

  if (faces.length === 0) {
    return { recognized: false };
  }

  // 2. Get all stored embeddings
  const { data } = await axios.get('/api/embeddings/all');
  const storedEmbeddings = data.embeddings;

  // 3. Match locally in browser
  const match = humanFaceService.matchFace(
    faces[0].embedding,
    storedEmbeddings,
    0.5 // threshold
  );

  return {
    recognized: match !== null,
    userId: match?.userId,
    name: match?.name,
    similarity: match?.similarity
  };
}
```

### 3. Recognize Face (Backend Search)

If you prefer server-side matching:

```typescript
async function recognizeFaceServerSide(imageFile: File) {
  // 1. Detect face in browser
  const faces = await humanFaceService.detectFacesFromFile(imageFile);

  if (faces.length === 0) {
    return { recognized: false };
  }

  // 2. Search on server
  const { data } = await axios.post('/api/embeddings/search', {
    embedding: faces[0].embedding,
    topK: 1,
    threshold: 0.5
  });

  const match = data.results[0];

  return {
    recognized: match !== undefined,
    userId: match?.userId,
    name: match?.name,
    similarity: match?.similarity
  };
}
```

### 4. Live Camera Face Recognition

```typescript
async function startLiveFaceRecognition(videoElement: HTMLVideoElement) {
  // Initialize human service
  await humanFaceService.initialize();

  // Get stored embeddings once
  const { data } = await axios.get('/api/embeddings/all');
  const storedEmbeddings = data.embeddings;

  // Process frames
  setInterval(async () => {
    const faces = await humanFaceService.detectFacesFromVideo(videoElement);

    for (const face of faces) {
      const match = humanFaceService.matchFace(
        face.embedding,
        storedEmbeddings,
        0.5
      );

      if (match) {
        console.log(`Recognized: ${match.name} (${match.similarity})`);
        // Mark attendance
        await markAttendance(match.userId);
      }
    }
  }, 2000); // Every 2 seconds
}
```

## API Reference

### Backend Endpoints

#### Store Embedding
```http
POST /api/embeddings/store
Content-Type: application/json

{
  "userId": "user123",
  "name": "John Doe",
  "embedding": [0.123, -0.456, ...], // Float array
  "metadata": {
    "tenantId": "tenant1",
    "registeredAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Search Similar Embeddings
```http
POST /api/embeddings/search
Content-Type: application/json

{
  "embedding": [0.123, -0.456, ...],
  "topK": 10,
  "threshold": 0.5
}
```

#### Get All Embeddings
```http
GET /api/embeddings/all

Response:
{
  "success": true,
  "embeddings": [
    {
      "userId": "user123",
      "name": "John Doe",
      "embedding": [...]
    }
  ],
  "total": 100
}
```

#### Delete Embedding
```http
DELETE /api/embeddings/:embeddingId
```

#### Get Stats
```http
GET /api/embeddings/stats

Response:
{
  "success": true,
  "totalEmbeddings": 100,
  "totalUsers": 95,
  "lastUpdated": "2024-01-01T00:00:00Z"
}
```

## Frontend Integration Checklist

### Initial Setup
- [x] Install @vladmandic/human: `npm install @vladmandic/human`
- [x] Create humanFaceService.ts
- [ ] Initialize service on app load
- [ ] Handle model loading states (show spinner)

### User Registration Flow
- [ ] Capture image from camera or file
- [ ] Detect face in browser
- [ ] Show face detection result to user
- [ ] Send embedding to backend
- [ ] Handle success/error states

### Face Recognition Flow
- [ ] Fetch stored embeddings on mount
- [ ] Cache embeddings locally
- [ ] Detect faces from live camera
- [ ] Match against cached embeddings
- [ ] Display recognition results
- [ ] Mark attendance when matched

### Camera Integration
- [ ] Request camera permissions
- [ ] Display live video stream
- [ ] Draw bounding boxes on detected faces
- [ ] Show confidence scores
- [ ] Handle camera errors

### Performance Optimization
- [ ] Load Human models asynchronously
- [ ] Cache embeddings in memory
- [ ] Throttle face detection (every 2s)
- [ ] Use Web Workers for heavy computation
- [ ] Implement face tracking (reduce re-detection)

## Configuration

### Human Library Config

```typescript
const config: Partial<Human.Config> = {
  backend: 'webgl', // or 'webgpu' for better performance
  modelBasePath: 'https://cdn.jsdelivr.net/npm/@vladmandic/human/models',
  face: {
    enabled: true,
    detector: {
      enabled: true,
      rotation: true,
      maxDetected: 10,
      minConfidence: 0.5,
    },
    mesh: { enabled: true }, // 468-point face mesh
    iris: { enabled: false },
    description: { enabled: true }, // REQUIRED for embeddings
    emotion: { enabled: false },
    antispoof: { enabled: false },
    liveness: { enabled: false },
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
};
```

### Matching Thresholds

```typescript
// Similarity threshold for matching
const THRESHOLD = 0.5; // 0.0 to 1.0

// Lower = stricter (fewer false positives)
// Higher = looser (fewer false negatives)

// Recommended thresholds:
const STRICT = 0.7;     // High security
const NORMAL = 0.5;     // Balanced
const RELAXED = 0.3;    // High recall
```

## Performance Notes

### Model Loading
- First load: ~2-5 seconds (downloads models)
- Subsequent loads: ~500ms (cached)
- Total model size: ~25MB

### Face Detection Speed
- Single face: ~50-100ms (WebGL)
- Multiple faces (5): ~150-300ms
- With embeddings: +50ms per face

### Memory Usage
- Human library: ~50MB
- 1000 embeddings: ~2MB
- Video processing: ~100MB

## Troubleshooting

### Issue: Models not loading
```typescript
// Use local models
const config = {
  modelBasePath: '/models' // Serve from public folder
};
```

### Issue: WebGL not supported
```typescript
// Fallback to WASM
const config = {
  backend: 'wasm'
};
```

### Issue: CORS errors
```typescript
// Use CDN with CORS enabled
const config = {
  modelBasePath: 'https://cdn.jsdelivr.net/npm/@vladmandic/human/models'
};
```

### Issue: Slow performance
```typescript
// Reduce face detection frequency
setInterval(detectFaces, 2000); // Instead of every frame

// Or use requestAnimationFrame with throttling
let lastDetection = 0;
function detect() {
  const now = Date.now();
  if (now - lastDetection > 2000) {
    detectFaces();
    lastDetection = now;
  }
  requestAnimationFrame(detect);
}
```

## Migration Steps

1. ✅ Remove @vladmandic/human from backend
2. ✅ Install @vladmandic/human in frontend
3. ✅ Create humanFaceService.ts
4. ✅ Create EmbeddingService in backend
5. ✅ Update backend API routes
6. ✅ Build and test backend
7. ⏳ Update frontend components to use humanFaceService
8. ⏳ Test face registration flow
9. ⏳ Test face recognition flow
10. ⏳ Test live camera detection

## Next Steps

1. **Update Frontend Components**
   - User registration form
   - Face recognition page
   - Live camera page
   - Attendance marking

2. **Add UI Feedback**
   - Model loading indicator
   - Face detection overlay
   - Recognition confidence display
   - Error handling

3. **Optimize Performance**
   - Cache embeddings
   - Throttle detection
   - Use Web Workers
   - Implement face tracking

4. **Testing**
   - Test with different browsers
   - Test with different lighting
   - Test with multiple faces
   - Test with edge cases

## Reference
- Human GitHub: https://github.com/vladmandic/human
- Human Docs: https://vladmandic.github.io/human/
- Demo: https://vladmandic.github.io/human/demo/
