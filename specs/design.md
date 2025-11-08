# Technical Design Document

## Architecture Overview

The ETL pipeline system consists of a React frontend, Node.js backend API, AWS Glue for ETL processing, S3 for file storage, and DynamoDB for metadata management. The system follows a serverless architecture pattern for scalability and cost efficiency.

## System Components

### Frontend (React)
- **Technology**: React.js hosted locally
- **Purpose**: User interface for file upload, job management, and result viewing
- **Key Features**:
  - File upload component with drag-and-drop support
  - Job status dashboard with real-time updates
  - JSON output viewer and download functionality
  - Error handling and user feedback

### Backend API (Node.js)
- **Technology**: Node.js with Express framework
- **Runtime**: Node.js 18.x
- **Purpose**: API layer for frontend-AWS services integration
- **Endpoints**:
  - `POST /api/upload` - Handle file uploads to S3
  - `POST /api/jobs/start` - Trigger AWS Glue ETL jobs
  - `GET /api/jobs/status` - Retrieve job status from DynamoDB
  - `GET /api/jobs/:id/output` - Download transformed JSON files
  - `GET /api/jobs` - List all jobs with metadata

### AWS Services

#### S3 Buckets
- **Input Bucket**: Stores uploaded parquet files
- **Output Bucket**: Stores transformed JSON files
- **Bucket Structure**:
  ```
  etl-input-bucket/
  ├── raw/
  │   └── [uploaded-parquet-files]
  
  etl-output-bucket/
  ├── processed/
  │   └── [transformed-json-files]
  ```

#### AWS Glue
- **ETL Job**: Transforms parquet to JSON format
- **Job Configuration**:
  - Worker Type: G.1X
  - Number of Workers: 2
  - Script Location: S3 bucket for Glue scripts
  - Input: Parquet files from S3 input bucket
  - Output: JSON files to S3 output bucket

#### DynamoDB
- **Table Name**: `etl-job-metadata`
- **Primary Key**: `jobId` (String)
- **Attributes**:
  - `jobId`: Unique identifier for each job
  - `fileName`: Original parquet file name
  - `uploadTimestamp`: File upload time
  - `status`: Job status (PENDING, RUNNING, COMPLETED, FAILED)
  - `inputLocation`: S3 path to input parquet file
  - `outputLocation`: S3 path to output JSON file
  - `errorMessage`: Error details if job fails
  - `completedTimestamp`: Job completion time

## Data Flow

### Upload and Processing Sequence
1. User uploads parquet file through React frontend
2. Frontend sends file to Node.js backend API
3. Backend uploads file to S3 input bucket
4. Backend creates job metadata record in DynamoDB
5. User triggers ETL job through frontend
6. Backend starts AWS Glue job with input/output S3 paths
7. Glue job processes parquet file and outputs JSON to S3
8. Backend updates job status in DynamoDB upon completion
9. User downloads JSON output through frontend

### Error Handling Flow
1. File upload failures return error to frontend
2. Glue job failures update DynamoDB with error status
3. Backend API validates requests and handles AWS service errors
4. Frontend displays user-friendly error messages

## Infrastructure as Code (CDK)

### CDK Stack Components
- **S3 Buckets**: Input and output buckets with appropriate policies
- **DynamoDB Table**: Job metadata table with on-demand billing
- **Glue Job**: ETL job definition with IAM roles and permissions
- **IAM Roles**: Service roles for Glue job execution
- **Lambda Functions**: Optional for job status notifications

### CDK Deployment Structure
```
cdk-app/
├── lib/
│   ├── etl-pipeline-stack.ts
│   ├── s3-stack.ts
│   ├── dynamodb-stack.ts
│   └── glue-stack.ts
├── bin/
│   └── app.ts
└── package.json
```

## Security Considerations

### Access Control
- IAM roles with least privilege access for Glue jobs
- S3 bucket policies restricting access to specific resources
- API authentication for backend endpoints (basic implementation)

### Data Protection
- S3 server-side encryption for stored files
- DynamoDB encryption at rest
- HTTPS for all API communications

## Performance Considerations

### Scalability
- DynamoDB on-demand scaling for variable workloads
- S3 automatic scaling for file storage
- Glue job auto-scaling based on data volume

### Optimization
- Parquet file partitioning for large datasets
- JSON output compression to reduce storage costs
- Efficient DynamoDB query patterns for job status retrieval

## Monitoring and Logging

### CloudWatch Integration
- Glue job execution logs and metrics
- API Gateway request/response logging
- DynamoDB operation metrics

### Error Tracking
- Comprehensive error logging in backend API
- Glue job failure notifications
- Frontend error boundary implementation

## Development and Testing Strategy

### Local Development
- React development server for frontend
- Node.js local server for backend API
- AWS CLI for service interaction during development

### Testing Approach
- Unit tests for backend API endpoints
- Integration tests for AWS service interactions
- End-to-end testing with sample parquet files
- Frontend component testing with Jest/React Testing Library
