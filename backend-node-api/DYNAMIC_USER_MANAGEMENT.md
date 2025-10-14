# Dynamic User Management System

A production-ready Node.js system for managing dynamic user schemas and CSV imports with tenant isolation.

## Features

- **Dynamic Schema Management**: Admins can define custom user schemas per tenant
- **CSV Import with Streaming**: Efficient processing of large CSV files
- **Schema Validation**: Real-time validation against admin-defined schemas
- **Tenant Isolation**: Multi-tenant architecture with data separation
- **Batch Processing**: Async CSV processing with progress tracking
- **Clean Architecture**: SOLID principles, OOP patterns, and separation of concerns

## API Endpoints

### Schema Management

#### Create Schema
```http
POST /schemas
Content-Type: application/json
x-tenant-id: your-tenant-id
x-user-id: admin-user-id

{
  "schemaName": "Employee Schema",
  "fields": [
    {
      "name": "firstName",
      "type": "string",
      "required": true,
      "minLength": 2,
      "maxLength": 50
    },
    {
      "name": "lastName",
      "type": "string",
      "required": true,
      "minLength": 2,
      "maxLength": 50
    },
    {
      "name": "email",
      "type": "email",
      "required": true,
      "unique": true
    },
    {
      "name": "age",
      "type": "number",
      "required": false,
      "min": 18,
      "max": 120,
      "defaultValue": 25
    },
    {
      "name": "isActive",
      "type": "boolean",
      "required": false,
      "defaultValue": true
    },
    {
      "name": "hireDate",
      "type": "date",
      "required": false
    }
  ]
}
```

#### Get Schemas
```http
GET /schemas?page=1&limit=10&schemaName=Employee
x-tenant-id: your-tenant-id
```

#### Get Schema by ID
```http
GET /schemas/{schemaId}
x-tenant-id: your-tenant-id
```

#### Update Schema
```http
PUT /schemas/{schemaId}
Content-Type: application/json
x-tenant-id: your-tenant-id

{
  "schemaName": "Updated Employee Schema",
  "isActive": true
}
```

#### Delete Schema
```http
DELETE /schemas/{schemaId}
x-tenant-id: your-tenant-id
```

### Dynamic User Management

#### Create Dynamic User
```http
POST /dynamic-users
Content-Type: application/json
x-tenant-id: your-tenant-id

{
  "schemaId": "64a1b2c3d4e5f6789abcdef0",
  "userData": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@company.com",
    "age": 30,
    "isActive": true,
    "hireDate": "2023-01-15"
  }
}
```

#### Get Dynamic Users
```http
GET /dynamic-users?page=1&limit=10&search=john&schemaId=64a1b2c3d4e5f6789abcdef0
x-tenant-id: your-tenant-id
```

#### Upload CSV
```http
POST /dynamic-users/upload-csv
Content-Type: multipart/form-data
x-tenant-id: your-tenant-id
x-user-id: admin-user-id

Form Data:
- csvFile: [CSV file]
- schemaId: 64a1b2c3d4e5f6789abcdef0
```

#### Get Import Status
```http
GET /dynamic-users/import-status/{batchId}
x-tenant-id: your-tenant-id
```

#### Get Import History
```http
GET /dynamic-users/import-history?page=1&limit=10
x-tenant-id: your-tenant-id
```

## Field Types and Validation

### String Type
```json
{
  "name": "firstName",
  "type": "string",
  "required": true,
  "minLength": 2,
  "maxLength": 50,
  "pattern": "^[A-Za-z]+$"
}
```

### Number Type
```json
{
  "name": "age",
  "type": "number",
  "required": false,
  "min": 18,
  "max": 120,
  "defaultValue": 25
}
```

### Email Type
```json
{
  "name": "email",
  "type": "email",
  "required": true,
  "unique": true
}
```

### Boolean Type
```json
{
  "name": "isActive",
  "type": "boolean",
  "required": false,
  "defaultValue": true
}
```

### Date Type
```json
{
  "name": "hireDate",
  "type": "date",
  "required": false
}
```

## CSV Import Format

### Example CSV Structure
```csv
firstName,lastName,email,age,isActive,hireDate
John,Doe,john.doe@company.com,30,true,2023-01-15
Jane,Smith,jane.smith@company.com,28,true,2023-02-20
Bob,Wilson,bob.wilson@company.com,35,false,2023-03-10
```

### CSV Import Process
1. Upload CSV file with schema ID
2. System validates headers against schema
3. Async processing begins, returns batch ID
4. Monitor progress using batch ID
5. Review import results and errors

### Import Status Response
```json
{
  "success": true,
  "data": {
    "batchId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "completed",
    "totalRecords": 1000,
    "successfulRecords": 985,
    "failedRecords": 15,
    "fileName": "employees.csv",
    "createdAt": "2023-12-01T10:30:00.000Z",
    "completedAt": "2023-12-01T10:35:00.000Z",
    "errors": [
      {
        "row": 5,
        "field": "email",
        "message": "Email format is invalid",
        "data": { "email": "invalid-email" }
      }
    ]
  }
}
```

## Error Handling

### Validation Errors
- Missing required fields
- Invalid data types
- Constraint violations (min/max length, range)
- Unique constraint violations
- Invalid email formats

### CSV Import Errors
- Invalid file format
- Missing headers
- File size too large (>50MB)
- Schema validation failures
- Batch processing errors

## Performance Features

- **Streaming CSV Processing**: Handles large files efficiently
- **Batch Validation**: Processes records in batches
- **Async Processing**: Non-blocking CSV imports
- **Database Indexing**: Optimized queries with proper indexes
- **Memory Management**: Controlled memory usage during processing

## Security Features

- **Tenant Isolation**: Data separation per tenant
- **Input Validation**: Comprehensive data validation
- **File Type Validation**: Only CSV files accepted
- **Size Limits**: File size restrictions
- **Error Sanitization**: Safe error message handling

## Testing

Run the test suite:
```bash
npm test
```

Run specific test files:
```bash
npm test -- --testPathPattern=schema.test.ts
npm test -- --testPathPattern=dynamic-user.test.ts
npm test -- --testPathPattern=validation.service.test.ts
```

## Development Setup

1. Install dependencies:
```bash
npm install
```

2. Set environment variables:
```bash
cp .env.example .env
# Configure MongoDB connection and other settings
```

3. Start development server:
```bash
npm run dev
```

4. Run tests:
```bash
npm test
```

5. Build for production:
```bash
npm run build
npm start
```

## Architecture

The system follows clean architecture principles:

- **Models**: Database schemas and interfaces
- **DTOs**: Data transfer objects for API validation
- **Services**: Business logic and data processing
- **Controllers**: Request handling and response formatting
- **Middlewares**: Authentication, validation, and error handling
- **Routes**: API endpoint definitions

## SOLID Principles Implementation

- **Single Responsibility**: Each class has one clear purpose
- **Open/Closed**: Services are extensible through composition
- **Liskov Substitution**: Interfaces allow substitutable implementations
- **Interface Segregation**: Focused, minimal interfaces
- **Dependency Inversion**: Dependency injection with TypeDI