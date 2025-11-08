const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { DynamoDBClient, PutItemCommand, GetItemCommand, ScanCommand, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');
const { GlueClient, StartJobRunCommand, GetJobRunCommand } = require('@aws-sdk/client-glue');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');

const app = express();
const port = 3001;

// CORS configuration
app.use(cors());
app.use(express.json());

// AWS clients
const s3Client = new S3Client({ region: 'us-east-1' });
const dynamoClient = new DynamoDBClient({ region: 'us-east-1' });
const glueClient = new GlueClient({ region: 'us-east-1' });

// Configuration - using existing resources
const CONFIG = {
  INPUT_BUCKET: 'etl-input-bucket-110820251444',
  OUTPUT_BUCKET: 'etl-output-bucket-110820251444',
  DYNAMODB_TABLE: 'etl-jobs-110820251444',
  GLUE_JOB_NAME: 'etl-parquet-to-json-110820251444'
};

// Multer configuration for file uploads
const upload = multer({ storage: multer.memoryStorage() });

// Upload file endpoint
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Validate file type
    if (!req.file.originalname.toLowerCase().endsWith('.parquet')) {
      return res.status(400).json({ error: 'Only parquet files are allowed' });
    }

    const jobId = uuidv4();
    const fileName = req.file.originalname;
    const s3Key = `raw/${jobId}-${fileName}`;

    // Upload to S3
    const uploadCommand = new PutObjectCommand({
      Bucket: CONFIG.INPUT_BUCKET,
      Key: s3Key,
      Body: req.file.buffer,
      ContentType: 'application/octet-stream'
    });

    await s3Client.send(uploadCommand);

    // Store metadata in DynamoDB
    const putItemCommand = new PutItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Item: {
        jobId: { S: jobId },
        fileName: { S: fileName },
        uploadTimestamp: { S: new Date().toISOString() },
        status: { S: 'PENDING' },
        inputLocation: { S: `s3://${CONFIG.INPUT_BUCKET}/${s3Key}` }
      }
    });

    await dynamoClient.send(putItemCommand);

    res.json({
      success: true,
      jobId,
      fileName,
      message: 'File uploaded successfully'
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Start ETL job endpoint
app.post('/api/jobs/start', async (req, res) => {
  try {
    const { jobId } = req.body;

    if (!jobId) {
      return res.status(400).json({ error: 'Job ID is required' });
    }

    // Get job details from DynamoDB
    const getItemCommand = new GetItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Key: { jobId: { S: jobId } }
    });

    const result = await dynamoClient.send(getItemCommand);
    
    if (!result.Item) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const inputLocation = result.Item.inputLocation.S;
    const inputKey = inputLocation.replace(`s3://${CONFIG.INPUT_BUCKET}/`, '');

    // Start Glue job
    const startJobCommand = new StartJobRunCommand({
      JobName: CONFIG.GLUE_JOB_NAME,
      Arguments: {
        '--INPUT_BUCKET': CONFIG.INPUT_BUCKET,
        '--OUTPUT_BUCKET': CONFIG.OUTPUT_BUCKET,
        '--DYNAMODB_TABLE': CONFIG.DYNAMODB_TABLE,
        '--INPUT_KEY': inputKey,
        '--JOB_ID': jobId
      }
    });

    const jobRun = await glueClient.send(startJobCommand);

    // Update status in DynamoDB
    const updateCommand = new UpdateItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Key: { jobId: { S: jobId } },
      UpdateExpression: 'SET #status = :status, glueJobRunId = :runId',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':status': { S: 'RUNNING' },
        ':runId': { S: jobRun.JobRunId }
      }
    });

    await dynamoClient.send(updateCommand);

    res.json({
      success: true,
      jobId,
      glueJobRunId: jobRun.JobRunId,
      message: 'ETL job started successfully'
    });

  } catch (error) {
    console.error('Start job error:', error);
    res.status(500).json({ error: 'Failed to start ETL job' });
  }
});

// Get job status endpoint
app.get('/api/jobs/status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    const getItemCommand = new GetItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Key: { jobId: { S: jobId } }
    });

    const result = await dynamoClient.send(getItemCommand);
    
    if (!result.Item) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = {
      jobId: result.Item.jobId.S,
      fileName: result.Item.fileName.S,
      status: result.Item.status.S,
      uploadTimestamp: result.Item.uploadTimestamp.S,
      completedTimestamp: result.Item.completedTimestamp?.S,
      outputLocation: result.Item.outputLocation?.S,
      errorMessage: result.Item.errorMessage?.S
    };

    res.json(job);

  } catch (error) {
    console.error('Get status error:', error);
    res.status(500).json({ error: 'Failed to get job status' });
  }
});

// List all jobs endpoint
app.get('/api/jobs', async (req, res) => {
  try {
    const scanCommand = new ScanCommand({
      TableName: CONFIG.DYNAMODB_TABLE
    });

    const result = await dynamoClient.send(scanCommand);
    
    const jobs = result.Items.map(item => ({
      jobId: item.jobId.S,
      fileName: item.fileName.S,
      status: item.status.S,
      uploadTimestamp: item.uploadTimestamp.S,
      completedTimestamp: item.completedTimestamp?.S,
      outputLocation: item.outputLocation?.S,
      errorMessage: item.errorMessage?.S
    }));

    res.json(jobs);

  } catch (error) {
    console.error('List jobs error:', error);
    res.status(500).json({ error: 'Failed to list jobs' });
  }
});

// Download output file endpoint
app.get('/api/jobs/:jobId/output', async (req, res) => {
  try {
    const { jobId } = req.params;

    // Get job details
    const getItemCommand = new GetItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Key: { jobId: { S: jobId } }
    });

    const result = await dynamoClient.send(getItemCommand);
    
    if (!result.Item) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (result.Item.status.S !== 'COMPLETED') {
      return res.status(400).json({ error: 'Job not completed yet' });
    }

    if (!result.Item.outputLocation?.S) {
      return res.status(404).json({ error: 'Output file not found' });
    }

    const outputLocation = result.Item.outputLocation.S;
    const outputKey = outputLocation.replace(`s3://${CONFIG.OUTPUT_BUCKET}/`, '');

    // Generate presigned URL for download
    const getObjectCommand = new GetObjectCommand({
      Bucket: CONFIG.OUTPUT_BUCKET,
      Key: outputKey
    });

    const signedUrl = await getSignedUrl(s3Client, getObjectCommand, { expiresIn: 3600 });

    res.json({
      downloadUrl: signedUrl,
      fileName: result.Item.fileName.S.replace('.parquet', '.json')
    });

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Failed to generate download link' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`ETL Pipeline API server running on port ${port}`);
  console.log(`Configuration:`, CONFIG);
});
