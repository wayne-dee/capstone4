import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as pipelines from 'aws-cdk-lib/pipelines';
import { WorkflowStack } from './workflow-stack';

// ══════════════════════════════════════════════════════════════════════════
// WorkflowStage
//
// A CDK Stage is a deployable unit — it groups one or more stacks that are
// always deployed together.  The pipeline will instantiate this stage and
// produce a CloudFormation change set for each stack inside it.
// ══════════════════════════════════════════════════════════════════════════
class WorkflowStage extends cdk.Stage {
  constructor(scope: Construct, id: string, props?: cdk.StageProps) {
    super(scope, id, props);

    // All application resources live here
    new WorkflowStack(this, 'WorkflowStack', {
      description:
        'Capstone 4 — SSM Parameter, Lambda function, and Step Functions State Machine',
    });
  }
}

// ══════════════════════════════════════════════════════════════════════════
// PipelineStack
//
// A SELF-MUTATING CDK Pipeline powered by AWS CodePipeline + CodeBuild.
//
// Pipeline stages (auto-created by CDK Pipelines):
//
//   Source       — Pulls code from your GitHub repository via a CodeStar
//                  Connection whenever a commit lands on `main`.
//
//   Build        — Runs `npm ci && npm run build && npx cdk synth` inside
//                  a CodeBuild project to produce a Cloud Assembly.
//
//   UpdatePipeline — If the pipeline definition itself changed, this stage
//                    applies the mutation before continuing (self-mutation).
//
//   Assets       — Publishes Lambda ZIP assets to S3 / ECR.
//
//   Production   — Deploys the WorkflowStage (creates/updates the
//                  WorkflowStack CloudFormation stack).
//
// ── BEFORE DEPLOYING ─────────────────────────────────────────────────────
//   1. Create a GitHub CodeStar Connection in the AWS Console:
//      Console → Developer Tools → Connections → Create connection → GitHub
//      After authorising GitHub, copy the Connection ARN.
//
//   2. Replace the three placeholder values below with your own:
//        GITHUB_OWNER        e.g.  'jdoe'
//        GITHUB_REPO         e.g.  'capstone4'
//        CODESTAR_CONNECTION_ARN  (the ARN you copied in step 1)
//
//   See INSTRUCTIONS.md Section 2 for the full walkthrough.
// ══════════════════════════════════════════════════════════════════════════

// ── ⚠️  UPDATE THESE THREE VALUES BEFORE DEPLOYING ── ────────────────────
const GITHUB_OWNER = 'YOUR_GITHUB_USERNAME';   // e.g. 'jdoe'
const GITHUB_REPO  = 'YOUR_REPO_NAME';          // e.g. 'capstone4'
const CODESTAR_CONNECTION_ARN =
  'arn:aws:codestar-connections:us-east-1:123456789012:connection/YOUR_CONNECTION_ID';
// ─────────────────────────────────────────────────────────────────────────

export class PipelineStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ── Source: GitHub via CodeStar Connection ────────────────────────────
    // A CodeStar Connection is an OAuth-based link between CodePipeline and
    // GitHub.  It is created once in the Console (see instructions above)
    // and then referenced here by its ARN.
    const source = pipelines.CodePipelineSource.connection(
      `${GITHUB_OWNER}/${GITHUB_REPO}`,
      'main', // branch that triggers the pipeline
      {
        connectionArn: CODESTAR_CONNECTION_ARN,
        triggerOnPush: true, // auto-trigger on every push to main
      }
    );

    // ── Synth Step: compile TypeScript and synthesise the CDK app ────────
    const synthStep = new pipelines.ShellStep('Synth', {
      input: source,
      // Install exact dependency versions from the lock-file (reproducible)
      installCommands: ['npm ci'],
      commands: [
        'npm run build',    // tsc — compile TypeScript to JavaScript
        'npx cdk synth',    // produce the Cloud Assembly (cdk.out/)
      ],
    });

    // ── Pipeline construct ────────────────────────────────────────────────
    const pipeline = new pipelines.CodePipeline(this, 'Capstone4Pipeline', {
      pipelineName: 'capstone4-cicd-pipeline',
      // Self-mutation: if pipeline.ts changes, the pipeline updates itself
      // before deploying the application stages.
      selfMutation: true,
      synth: synthStep,
      // Publish Docker assets in parallel where possible (speeds up deploys)
      publishAssetsInParallel: true,
      // Enable CloudWatch detailed metrics on the pipeline
      enableKeyRotation: false,
    });

    // ── Application Stage: deploy the WorkflowStack to Production ────────
    pipeline.addStage(new WorkflowStage(this, 'Production', {
      env: {
        // Inherit the account/region from the environment that bootstrapped
        // the pipeline.  Explicit values can also be used here.
        account: props?.env?.account ?? process.env.CDK_DEFAULT_ACCOUNT,
        region:  props?.env?.region  ?? process.env.CDK_DEFAULT_REGION,
      },
    }));
  }
}
