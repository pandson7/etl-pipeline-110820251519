# AWS ETL Pipeline Pricing Analysis

## Executive Summary

This document provides a comprehensive cost analysis for the ETL pipeline solution that transforms parquet files to JSON format using AWS services. The solution leverages AWS Glue for ETL processing, S3 for storage, and DynamoDB for metadata management.

**Key Cost Components:**
- AWS Glue ETL Jobs: $0.44 per DPU-Hour
- S3 Storage: $0.023 per GB-Month (first 50TB)
- DynamoDB: Pay-per-request pricing
- Data Transfer: Minimal within same region

## Architecture Overview

The ETL pipeline consists of:
- **Frontend**: React.js application (hosted locally - no AWS cost)
- **Backend**: Node.js API (hosted locally - no AWS cost)
- **AWS Glue**: ETL job processing (2 G.1X workers)
- **S3 Buckets**: Input and output file storage
- **DynamoDB**: Job metadata and status tracking

## Detailed Pricing Breakdown

### 1. AWS Glue ETL Jobs

**Pricing Model**: Pay-per-use
- **Rate**: $0.44 per DPU-Hour
- **Configuration**: 2 G.1X workers (2 DPUs total)
- **Minimum billing**: 10 minutes per job

**Cost Calculations:**
- **Per Job**: $0.44 × 2 DPUs × (job duration in hours)
- **Minimum cost per job**: $0.44 × 2 × (10/60) = $0.147

### 2. Amazon S3 Storage

**Pricing Model**: Tiered storage pricing
- **First 50 TB/month**: $0.023 per GB-Month
- **Next 450 TB/month**: $0.022 per GB-Month
- **Over 500 TB/month**: $0.021 per GB-Month

**Additional S3 Costs:**
- **PUT/COPY/POST requests**: $0.0005 per 1,000 requests
- **GET/SELECT requests**: $0.0004 per 1,000 requests
- **Data transfer out**: $0.09 per GB (first 1 GB free monthly)

### 3. Amazon DynamoDB

**Pricing Model**: Pay-per-request (On-Demand)
- **Read Request Units**: $0.125 per million requests
- **Write Request Units**: $0.625 per million requests
- **Storage**: $0.25 per GB-Month

**Request Unit Consumption:**
- **Write operations**: 1 WRU per item ≤ 1KB
- **Read operations**: 1 RRU per item ≤ 4KB (eventually consistent)

## Usage Scenarios and Cost Estimates

### Scenario 1: Low Usage (Development/Testing)
**Monthly Volume:**
- 100 ETL jobs
- Average job duration: 5 minutes
- Input files: 10 GB total storage
- Output files: 8 GB total storage
- DynamoDB operations: 1,000 reads, 500 writes

**Monthly Costs:**
- **AWS Glue**: 100 jobs × $0.44 × 2 DPUs × (5/60) hours = $7.33
- **S3 Storage**: (10 + 8) GB × $0.023 = $0.41
- **S3 Requests**: ~200 PUT + 100 GET = $0.0004
- **DynamoDB**: (1,000 × $0.125/1M) + (500 × $0.625/1M) + (0.001 GB × $0.25) = $0.0006
- **Total Monthly Cost**: ~$7.74

### Scenario 2: Medium Usage (Production)
**Monthly Volume:**
- 1,000 ETL jobs
- Average job duration: 10 minutes
- Input files: 100 GB total storage
- Output files: 80 GB total storage
- DynamoDB operations: 10,000 reads, 5,000 writes

**Monthly Costs:**
- **AWS Glue**: 1,000 jobs × $0.44 × 2 DPUs × (10/60) hours = $146.67
- **S3 Storage**: (100 + 80) GB × $0.023 = $4.14
- **S3 Requests**: ~2,000 PUT + 1,000 GET = $0.004
- **DynamoDB**: (10,000 × $0.125/1M) + (5,000 × $0.625/1M) + (0.01 GB × $0.25) = $0.007
- **Total Monthly Cost**: ~$150.82

### Scenario 3: High Usage (Enterprise)
**Monthly Volume:**
- 10,000 ETL jobs
- Average job duration: 15 minutes
- Input files: 1,000 GB total storage
- Output files: 800 GB total storage
- DynamoDB operations: 100,000 reads, 50,000 writes

**Monthly Costs:**
- **AWS Glue**: 10,000 jobs × $0.44 × 2 DPUs × (15/60) hours = $2,200.00
- **S3 Storage**: (1,000 + 800) GB × $0.023 = $41.40
- **S3 Requests**: ~20,000 PUT + 10,000 GET = $0.04
- **DynamoDB**: (100,000 × $0.125/1M) + (50,000 × $0.625/1M) + (0.1 GB × $0.25) = $0.07
- **Total Monthly Cost**: ~$2,241.51

## Cost Optimization Recommendations

### Immediate Optimizations
1. **Job Duration Optimization**
   - Optimize Glue scripts to reduce processing time
   - Use appropriate worker types (G.1X vs G.2X) based on data size
   - Implement efficient data partitioning

2. **S3 Storage Optimization**
   - Implement lifecycle policies to transition old files to cheaper storage classes
   - Use S3 Intelligent-Tiering for automatic cost optimization
   - Compress output files to reduce storage costs

3. **DynamoDB Optimization**
   - Use efficient query patterns to minimize RRU consumption
   - Implement TTL for temporary job records
   - Consider provisioned capacity for predictable workloads

### Long-term Optimizations
1. **Reserved Capacity**
   - Consider DynamoDB reserved capacity for consistent workloads
   - Evaluate S3 storage commitments for predictable storage needs

2. **Alternative Architectures**
   - Consider AWS Lambda for smaller transformations
   - Evaluate Amazon EMR for large-scale processing
   - Implement batch processing to reduce per-job overhead

3. **Monitoring and Alerting**
   - Set up CloudWatch billing alarms
   - Monitor Glue job performance metrics
   - Track S3 storage growth trends

## Cost Monitoring and Governance

### Key Metrics to Track
- **Glue job duration trends**
- **S3 storage growth rate**
- **DynamoDB request patterns**
- **Failed job retry costs**

### Recommended Alerts
- Monthly spend exceeding budget thresholds
- Unusual spikes in Glue job duration
- High DynamoDB throttling rates
- S3 storage growth anomalies

## Assumptions and Exclusions

### Assumptions
- All resources deployed in US East (N. Virginia) region
- Standard ON DEMAND pricing model
- No Reserved Instance or Savings Plans discounts
- Minimal data transfer between regions
- Average parquet file size: 100MB
- Average JSON output compression ratio: 80%

### Exclusions
- Data transfer costs between regions
- CloudWatch logging and monitoring costs
- IAM and security service costs
- Development and maintenance costs
- Network costs for local frontend/backend
- Backup and disaster recovery costs

## Conclusion

The ETL pipeline solution provides a cost-effective approach for parquet-to-JSON transformation:

- **Low usage scenarios**: ~$7.74/month - suitable for development and testing
- **Medium usage scenarios**: ~$150.82/month - appropriate for production workloads
- **High usage scenarios**: ~$2,241.51/month - enterprise-scale processing

The primary cost driver is AWS Glue processing time, making job optimization the most impactful cost reduction strategy. S3 storage and DynamoDB costs remain minimal for typical ETL workloads.

For accurate cost projections, monitor actual usage patterns and adjust estimates based on real-world job durations and data volumes.

---

**Report Generated**: November 8, 2025  
**Pricing Data Source**: AWS Pricing API  
**Region**: US East (N. Virginia)  
**Currency**: USD
