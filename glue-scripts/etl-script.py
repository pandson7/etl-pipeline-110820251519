import sys
import boto3
import json
from datetime import datetime
from awsglue.transforms import *
from awsglue.utils import getResolvedOptions
from pyspark.context import SparkContext
from awsglue.context import GlueContext
from awsglue.job import Job

# Get job parameters
args = getResolvedOptions(sys.argv, ['JOB_NAME', 'INPUT_BUCKET', 'OUTPUT_BUCKET', 'DYNAMODB_TABLE', 'INPUT_KEY', 'JOB_ID'])

sc = SparkContext()
glueContext = GlueContext(sc)
spark = glueContext.spark_session
job = Job(glueContext)
job.init(args['JOB_NAME'], args)

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(args['DYNAMODB_TABLE'])

def update_job_status(job_id, status, error_message=None, output_location=None):
    """Update job status in DynamoDB"""
    update_expression = "SET #status = :status, completedTimestamp = :timestamp"
    expression_attribute_names = {"#status": "status"}
    expression_attribute_values = {
        ":status": status,
        ":timestamp": datetime.utcnow().isoformat()
    }
    
    if error_message:
        update_expression += ", errorMessage = :error"
        expression_attribute_values[":error"] = error_message
    
    if output_location:
        update_expression += ", outputLocation = :output"
        expression_attribute_values[":output"] = output_location
    
    table.update_item(
        Key={'jobId': job_id},
        UpdateExpression=update_expression,
        ExpressionAttributeNames=expression_attribute_names,
        ExpressionAttributeValues=expression_attribute_values
    )

try:
    # Update status to RUNNING
    update_job_status(args['JOB_ID'], 'RUNNING')
    
    # Read parquet file from S3
    input_path = f"s3://{args['INPUT_BUCKET']}/{args['INPUT_KEY']}"
    
    # Create dynamic frame from parquet
    datasource = glueContext.create_dynamic_frame.from_options(
        format_options={},
        connection_type="s3",
        format="parquet",
        connection_options={
            "paths": [input_path],
            "recurse": True
        },
        transformation_ctx="datasource"
    )
    
    # Convert to DataFrame for easier manipulation
    df = datasource.toDF()
    
    # Convert DataFrame to JSON and collect
    json_data = df.toJSON().collect()
    
    # Combine all JSON records into a single JSON array
    json_output = "[" + ",".join(json_data) + "]"
    
    # Generate output key
    input_filename = args['INPUT_KEY'].split('/')[-1]
    output_key = f"processed/{input_filename.replace('.parquet', '.json')}"
    output_path = f"s3://{args['OUTPUT_BUCKET']}/{output_key}"
    
    # Write JSON to S3
    s3_client = boto3.client('s3')
    s3_client.put_object(
        Bucket=args['OUTPUT_BUCKET'],
        Key=output_key,
        Body=json_output,
        ContentType='application/json'
    )
    
    # Update status to COMPLETED
    update_job_status(args['JOB_ID'], 'COMPLETED', output_location=output_path)
    
    print(f"ETL job completed successfully. Output written to: {output_path}")

except Exception as e:
    error_message = str(e)
    print(f"ETL job failed: {error_message}")
    
    # Update status to FAILED
    update_job_status(args['JOB_ID'], 'FAILED', error_message=error_message)
    
    raise e

finally:
    job.commit()
