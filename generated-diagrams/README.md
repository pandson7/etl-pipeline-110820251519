# ETL Pipeline Architecture Diagrams

This directory contains AWS architecture diagrams for the ETL pipeline system that transforms Parquet files to JSON format.

## Generated Diagrams

### 1. etl-pipeline-architecture.png
**Overview**: High-level architecture diagram showing the main components and data flow
**Components**:
- React frontend for file upload and job management
- Node.js backend API
- AWS S3 buckets for input/output storage
- AWS Glue for ETL processing
- DynamoDB for job metadata
- CloudWatch for monitoring

### 2. etl-pipeline-detailed.png
**Overview**: Detailed architecture diagram with comprehensive AWS infrastructure
**Components**:
- Client layer (User, Browser)
- Frontend layer (React components)
- Backend API layer (Express endpoints)
- AWS infrastructure including:
  - Storage layer (S3 buckets)
  - ETL processing (Glue jobs and crawlers)
  - Metadata storage (DynamoDB)
  - Security (IAM roles and policies)
  - Monitoring (CloudWatch logs and metrics)

### 3. etl-data-flow.png
**Overview**: Step-by-step data flow diagram showing the ETL process sequence
**Process Flow**:
1. File Upload: User uploads Parquet files via React UI to S3
2. Job Initiation: Job metadata created in DynamoDB, Glue job started
3. ETL Processing: Parquet files read, transformed, and JSON output written
4. Status & Results: Job status updated, metrics logged, results available for download

## Architecture Highlights

- **Serverless Design**: Uses AWS Glue for scalable ETL processing
- **Decoupled Components**: Frontend, backend, and AWS services are loosely coupled
- **Metadata Tracking**: DynamoDB stores job status and file locations
- **Monitoring**: CloudWatch provides comprehensive logging and metrics
- **Security**: IAM roles and S3 policies ensure secure access control

## File Locations

All diagrams are stored in PNG format and can be viewed with any image viewer or embedded in documentation.
