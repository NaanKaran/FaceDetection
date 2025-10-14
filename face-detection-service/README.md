# Face Detection Service

A high-performance face detection and recognition service using InsightFace and Pinecone vector database.

## Features

- **Face Detection**: Detect multiple faces in images using InsightFace
- **Face Recognition**: Recognize faces against a stored database
- **Vector Search**: Fast similarity search using Pinecone
- **RESTful API**: FastAPI-based REST endpoints
- **Multiple Formats**: Support for file uploads and base64 images
- **Docker Support**: Containerized deployment
- **Scalable**: Handle millions of face embeddings

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│  Client Apps    │───▶│  FastAPI Service │───▶│  Pinecone DB    │
│                 │    │                  │    │                 │
│ • Node.js API   │    │ • Face Detection │    │ • Vector Search │
│ • React App     │    │ • Recognition    │    │ • Embeddings    │
│ • Mobile Apps   │    │ • RESTful API    │    │ • Similarity    │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │   InsightFace    │
                       │                  │
                       │ • Face Detection │
                       │ • Embeddings     │
                       │ • 512D Vectors   │
                       └──────────────────┘
```

## Quick Start

### Prerequisites

- Python 3.11+
- Pinecone API account
- Docker (optional)

### Installation

1. **Clone the repository**
   ```bash
   cd face-detection-service
   ```

2. **Create virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # Linux/Mac
   # or
   venv\\Scripts\\activate  # Windows
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your Pinecone API key
   ```

5. **Run the service**
   ```bash
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
   ```

### Docker Deployment

1. **Build and run with Docker Compose**
   ```bash
   docker-compose up --build
   ```

2. **Environment variables**
   Create `.env` file:
   ```env
   PINECONE_API_KEY=your_api_key_here
   PINECONE_ENVIRONMENT=gcp-starter
   PINECONE_INDEX_NAME=face-embeddings
   ```

## API Endpoints

### Health Check
- `GET /health/` - Health check
- `GET /health/ready` - Readiness check

### Face Operations
- `POST /api/v1/faces/register` - Register new face
- `POST /api/v1/faces/register/base64` - Register face from base64
- `POST /api/v1/faces/recognize` - Recognize faces in image
- `POST /api/v1/faces/recognize/base64` - Recognize from base64
- `POST /api/v1/faces/search` - Search similar faces
- `DELETE /api/v1/faces/{face_id}` - Delete specific face
- `DELETE /api/v1/faces/user/{user_id}` - Delete user's faces
- `GET /api/v1/faces/stats` - Database statistics

### API Documentation
- Interactive docs: `http://localhost:8001/docs`
- OpenAPI schema: `http://localhost:8001/openapi.json`

## Usage Examples

### Register a Face
```bash
curl -X POST "http://localhost:8001/api/v1/faces/register" \\
  -H "Content-Type: multipart/form-data" \\
  -F "user_id=user123" \\
  -F "name=John Doe" \\
  -F "file=@/path/to/photo.jpg"
```

### Recognize Faces
```bash
curl -X POST "http://localhost:8001/api/v1/faces/recognize" \\
  -H "Content-Type: multipart/form-data" \\
  -F "file=@/path/to/photo.jpg"
```

### Search Similar Faces
```bash
curl -X POST "http://localhost:8001/api/v1/faces/search?top_k=5&threshold=0.7" \\
  -H "Content-Type: multipart/form-data" \\
  -F "file=@/path/to/photo.jpg"
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PINECONE_API_KEY` | Pinecone API key | Required |
| `PINECONE_ENVIRONMENT` | Pinecone environment | `gcp-starter` |
| `PINECONE_INDEX_NAME` | Index name | `face-embeddings` |
| `FACE_THRESHOLD` | Recognition threshold | `0.30` |
| `MAX_FACES_PER_IMAGE` | Max faces to process | `10` |
| `MAX_FILE_SIZE` | Max upload size (bytes) | `10485760` |
| `DEBUG` | Debug mode | `false` |
| `LOG_LEVEL` | Logging level | `INFO` |

### Face Recognition Threshold

The similarity threshold determines match sensitivity:
- `0.2-0.3`: Very strict (high precision, low recall)
- `0.3-0.4`: Balanced (recommended)
- `0.4-0.5`: Relaxed (high recall, lower precision)

## Performance

### Benchmarks (CPU)
- Face detection: ~200ms per image
- Face recognition: ~50ms per face
- Vector search: <10ms in Pinecone

### Optimization Tips
- Use GPU for faster inference
- Batch process multiple images
- Implement caching for frequent queries
- Use appropriate detection size (640x640 recommended)

## Integration with Node.js Backend

### Add HTTP Client
```javascript
// services/faceDetectionClient.js
const axios = require('axios');

class FaceDetectionClient {
  constructor(baseURL = 'http://localhost:8001') {
    this.client = axios.create({ baseURL });
  }

  async registerFace(userId, name, imageBuffer) {
    const formData = new FormData();
    formData.append('user_id', userId);
    formData.append('name', name);
    formData.append('file', imageBuffer, 'image.jpg');

    const response = await this.client.post('/api/v1/faces/register', formData);
    return response.data;
  }

  async recognizeFaces(imageBuffer) {
    const formData = new FormData();
    formData.append('file', imageBuffer, 'image.jpg');

    const response = await this.client.post('/api/v1/faces/recognize', formData);
    return response.data;
  }
}

module.exports = FaceDetectionClient;
```

### Use in Controllers
```javascript
// controllers/face.controller.ts
import { FaceDetectionClient } from '../services/faceDetectionClient';

const faceClient = new FaceDetectionClient();

export const registerUserFace = async (req, res) => {
  try {
    const { userId, name } = req.body;
    const imageFile = req.file;

    const result = await faceClient.registerFace(
      userId, 
      name, 
      imageFile.buffer
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
```

## Error Handling

The service returns structured error responses:

```json
{
  "detail": "Error message",
  "status_code": 400,
  "type": "validation_error"
}
```

Common errors:
- `400`: Invalid image format, file too large
- `404`: Face not found
- `422`: Validation error
- `500`: Internal server error

## Monitoring

### Health Checks
- Service health: `GET /health/`
- Dependencies: `GET /health/ready`

### Logging
- Application logs: `face_detection.log`
- Request/response logging via FastAPI
- Structured JSON logs for production

### Metrics
- Face detection latency
- Recognition accuracy
- Database query performance
- Error rates

## Security

### Best Practices
- Use HTTPS in production
- Implement rate limiting
- Validate file uploads
- Sanitize user inputs
- Use proper authentication

### Environment Security
- Store API keys in environment variables
- Use secrets management in production
- Implement proper CORS policies
- Regular security updates

## Troubleshooting

### Common Issues

1. **Pinecone Connection Error**
   ```
   Solution: Check API key and environment configuration
   ```

2. **InsightFace Model Loading Error**
   ```
   Solution: Ensure sufficient memory and proper dependencies
   ```

3. **Image Processing Error**
   ```
   Solution: Verify image format and file size limits
   ```

### Debug Mode
```bash
export DEBUG=true
export LOG_LEVEL=DEBUG
python -m uvicorn app.main:app --reload
```

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Add tests
5. Submit pull request

## License

MIT License - see LICENSE file for details