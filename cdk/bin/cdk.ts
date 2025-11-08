#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { EtlPipelineStack110820251519 } from '../lib/cdk-stack';

const app = new cdk.App();
new EtlPipelineStack110820251519(app, 'EtlPipelineStack110820251519', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
