#!/usr/bin/env node
/**
 * Capstone 4 — CDK Application Entry Point
 *
 * This file instantiates the CDK App and registers the top-level stacks.
 *
 * PRIMARY DEPLOYMENT (via CI/CD pipeline — recommended):
 *   Deploy only the PipelineStack.  Once deployed, the pipeline will
 *   automatically deploy (and keep updated) the WorkflowStack on every
 *   push to the `main` branch of your GitHub repository.
 *
 *   $ cdk deploy Capstone4PipelineStack
 *
 * DIRECT DEPLOYMENT (testing / first-time verification without pipeline):
 *   Uncomment the WorkflowStack block below to deploy the application
 *   resources directly from your local machine.
 *
 *   $ cdk deploy WorkflowStack
 *
 * See INSTRUCTIONS.md for the complete step-by-step walkthrough.
 */
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { PipelineStack } from '../lib/pipeline-stack';
import { WorkflowStack } from '../lib/workflow-stack';

const app = new cdk.App();

// ── Environment resolution ────────────────────────────────────────────────
// CDK_DEFAULT_ACCOUNT and CDK_DEFAULT_REGION are populated by the AWS CLI
// when you run `aws configure` or set AWS_PROFILE / AWS_DEFAULT_REGION.
const env: cdk.Environment = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region:  process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

// ── Stack 1: CI/CD Pipeline (PRIMARY) ────────────────────────────────────
// Deploys a self-mutating CodePipeline that watches the GitHub `main` branch
// and re-deploys the WorkflowStack on every commit.
new PipelineStack(app, 'Capstone4PipelineStack', {
  env,
  description:
    'Capstone 4 — Self-mutating CDK Pipeline (CodePipeline) that deploys the WorkflowStack',
  tags: {
    Project:     'Capstone4',
    Environment: 'Production',
    ManagedBy:   'CDK',
  },
});

// ── Stack 2: Workflow Stack (DIRECT / LOCAL TESTING) ─────────────────────
// Uncomment the block below to deploy the application resources directly
// without going through the pipeline.  Useful for rapid iteration and
// verifying that the SSM/Lambda/StepFunctions integration works before
// enabling CI/CD.
//
// new WorkflowStack(app, 'WorkflowStack', {
//   env,
//   description:
//     'Capstone 4 — SSM Parameter Store, Lambda function, and Step Functions State Machine',
//   tags: {
//     Project:     'Capstone4',
//     Environment: 'Production',
//     ManagedBy:   'CDK',
//   },
// });
