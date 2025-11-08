const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { DynamoDBClient, PutItemCommand, ScanCommand } = require('@aws-sdk/client-dynamodb');
const { GlueClient, StartJobRunCommand } = require('@aws-sdk/client-glue');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

const s3Client = new S3Client({ region: 'us-east-1' });
const dynamoClient = new DynamoDBClient({ region: 'us-east-1' });
const glueClient = new GlueClient({ region: 'us-east-1' });

const CONFIG = {
  INPUT_BUCKET: 'etl-input-bucket-110820251444',
  OUTPUT_BUCKET: 'etl-output-bucket-110820251444',
  DYNAMODB_TABLE: 'etl-jobs-110820251444',
  GLUE_JOB_NAME: 'etl-parquet-to-json-110820251444'
};

const upload = multer({ storage: multer.memoryStorage() });

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    const jobId = uuidv4();
    const fileName = req.file.originalname;
    const s3Key = `raw/${jobId}-${fileName}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: CONFIG.INPUT_BUCKET,
      Key: s3Key,
      Body: req.file.buffer
    }));

    await dynamoClient.send(new PutItemCommand({
      TableName: CONFIG.DYNAMODB_TABLE,
      Item: {
        jobId: { S: jobId },
        fileName: { S: fileName },
        uploadTimestamp: { S: new Date().toISOString() },
        status: { S: 'PENDING' },
        inputLocation: { S: `s3://${CONFIG.INPUT_BUCKET}/${s3Key}` }
      }
    }));

    res.json({ success: true, jobId, fileName });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/jobs/start', async (req, res) => {
  try {
    const { jobId } = req.body;
    const jobRun = await glueClient.send(new StartJobRunCommand({
      JobName: CONFIG.GLUE_JOB_NAME,
      Arguments: {
        '--INPUT_BUCKET': CONFIG.INPUT_BUCKET,
        '--OUTPUT_BUCKET': CONFIG.OUTPUT_BUCKET,
        '--DYNAMODB_TABLE': CONFIG.DYNAMODB_TABLE,
        '--INPUT_KEY': `raw/${jobId}-*.parquet`,
        '--JOB_ID': jobId
      }
    }));
    res.json({ success: true, jobRunId: jobRun.JobRunId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jobs', async (req, res) => {
  try {
    const result = await dynamoClient.send(new ScanCommand({
      TableName: CONFIG.DYNAMODB_TABLE
    }));
    
    const jobs = result.Items.map(item => ({
      jobId: item.jobId?.S || 'unknown',
      fileName: item.fileName?.S || item.fileId?.S || 'unknown',
      status: item.status?.S || 'UNKNOWN',
      uploadTimestamp: item.uploadTimestamp?.S || item.startTime?.S || new Date().toISOString(),
      completedTimestamp: item.completedTimestamp?.S || item.endTime?.S,
      outputLocation: item.outputLocation?.S,
      errorMessage: item.errorMessage?.S
    }));

    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jobs/:jobId/output', async (req, res) => {
  try {
    const { jobId } = req.params;
    const outputKey = `processed/${jobId}-output.json`;
    
    const signedUrl = await getSignedUrl(s3Client, new GetObjectCommand({
      Bucket: CONFIG.OUTPUT_BUCKET,
      Key: outputKey
    }), { expiresIn: 3600 });

    res.json({ downloadUrl: signedUrl, fileName: 'output.json' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.listen(3001, () => {
  console.log('ETL Pipeline API running on port 3001');
});
