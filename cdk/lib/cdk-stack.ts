import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as glue from 'aws-cdk-lib/aws-glue';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export class EtlPipelineStack110820251519 extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const suffix = '110820251519';

    // S3 Buckets
    const inputBucket = new s3.Bucket(this, `EtlInputBucket${suffix}`, {
      bucketName: `etl-input-bucket-${suffix}`,
      cors: [{
        allowedHeaders: ['*'],
        allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST, s3.HttpMethods.DELETE, s3.HttpMethods.HEAD],
        allowedOrigins: ['*'],
        exposedHeaders: ['ETag'],
        maxAge: 3000
      }],
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true
    });

    const outputBucket = new s3.Bucket(this, `EtlOutputBucket${suffix}`, {
      bucketName: `etl-output-bucket-${suffix}`,
      cors: [{
        allowedHeaders: ['*'],
        allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST, s3.HttpMethods.DELETE, s3.HttpMethods.HEAD],
        allowedOrigins: ['*'],
        exposedHeaders: ['ETag'],
        maxAge: 3000
      }],
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true
    });

    const scriptsBucket = new s3.Bucket(this, `GlueScriptsBucket${suffix}`, {
      bucketName: `glue-scripts-bucket-${suffix}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true
    });

    // DynamoDB Table
    const jobMetadataTable = new dynamodb.Table(this, `JobMetadataTable${suffix}`, {
      tableName: `etl-job-metadata-${suffix}`,
      partitionKey: { name: 'jobId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PROVISIONED,
      readCapacity: 5,
      writeCapacity: 5,
      removalPolicy: cdk.RemovalPolicy.DESTROY
    });

    // Enable auto scaling
    jobMetadataTable.autoScaleReadCapacity({
      minCapacity: 1,
      maxCapacity: 10
    });

    jobMetadataTable.autoScaleWriteCapacity({
      minCapacity: 1,
      maxCapacity: 10
    });

    // IAM Role for Glue Job
    const glueRole = new iam.Role(this, `GlueJobRole${suffix}`, {
      assumedBy: new iam.ServicePrincipal('glue.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSGlueServiceRole')
      ]
    });

    // Grant permissions to Glue role
    inputBucket.grantRead(glueRole);
    outputBucket.grantWrite(glueRole);
    scriptsBucket.grantRead(glueRole);
    jobMetadataTable.grantReadWriteData(glueRole);

    // Glue Job
    const glueJob = new glue.CfnJob(this, `EtlGlueJob${suffix}`, {
      name: `etl-parquet-to-json-${suffix}`,
      role: glueRole.roleArn,
      command: {
        name: 'glueetl',
        scriptLocation: `s3://${scriptsBucket.bucketName}/etl-script.py`,
        pythonVersion: '3'
      },
      defaultArguments: {
        '--job-language': 'python',
        '--job-bookmark-option': 'job-bookmark-disable',
        '--enable-metrics': 'true',
        '--enable-continuous-cloudwatch-log': 'true',
        '--INPUT_BUCKET': inputBucket.bucketName,
        '--OUTPUT_BUCKET': outputBucket.bucketName,
        '--DYNAMODB_TABLE': jobMetadataTable.tableName
      },
      glueVersion: '4.0',
      workerType: 'G.1X',
      numberOfWorkers: 2,
      timeout: 60
    });

    // Output values
    new cdk.CfnOutput(this, 'InputBucketName', {
      value: inputBucket.bucketName,
      exportName: `InputBucket${suffix}`
    });

    new cdk.CfnOutput(this, 'OutputBucketName', {
      value: outputBucket.bucketName,
      exportName: `OutputBucket${suffix}`
    });

    new cdk.CfnOutput(this, 'ScriptsBucketName', {
      value: scriptsBucket.bucketName,
      exportName: `ScriptsBucket${suffix}`
    });

    new cdk.CfnOutput(this, 'DynamoDBTableName', {
      value: jobMetadataTable.tableName,
      exportName: `DynamoDBTable${suffix}`
    });

    new cdk.CfnOutput(this, 'GlueJobName', {
      value: glueJob.name!,
      exportName: `GlueJobName${suffix}`
    });
  }
}
