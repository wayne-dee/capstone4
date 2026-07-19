# Capstone 4 — Multi-Account, Automated, and Governed Cloud Platform

> **Course:** DAWSB-PT03M1 | **Assignment:** Capstone Project 4  
> **Stack:** AWS CDK (TypeScript) · CodePipeline · Step Functions · Lambda · SSM Parameter Store

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Project Structure](#project-structure)
3. [Prerequisites](#prerequisites)
4. [Quick Start](#quick-start)
5. [Evidence of Deployment](#evidence-of-deployment)
   - [Screenshot 1 — CodePipeline Execution](#screenshot-1--codepipeline-execution)
   - [Screenshot 2 — Step Functions Execution Graph](#screenshot-2--step-functions-execution-graph)
   - [Screenshot 3 — CloudWatch Logs (Lambda + SSM)](#screenshot-3--cloudwatch-logs-lambda--ssm)
6. [Component Deep-Dive](#component-deep-dive)
7. [Cleanup](#cleanup)

---

## Architecture Overview

```
GitHub (main branch)
        │  push event
        ▼
┌─────────────────────────────────────────────────────────────┐
│  AWS CodePipeline  (capstone4-cicd-pipeline)                │
│                                                             │
│  ┌──────────┐  ┌──────────┐  ┌────────────────────────┐   │
│  │  Source  │→ │  Build   │→ │  UpdatePipeline/Deploy │   │
│  │ (GitHub) │  │(CodeBuild│  │  (CloudFormation)      │   │
│  └──────────┘  └──────────┘  └────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                                          │
                        deploys / updates │
                                          ▼
┌─────────────────────────────────────────────────────────────┐
│  WorkflowStack (CloudFormation)                             │
│                                                             │
│  SSM Parameter Store                                        │
│  /app/config/greeting = "Hello from CI/CD Automated..."    │
│           │ grantRead (IAM)                                 │
│           ▼                                                 │
│  Lambda Function  (capstone4-workflow-task, Node 18.x)     │
│           │ invoked by                                      │
│           ▼                                                 │
│  Step Functions State Machine                               │
│    [Pass] InitializeWorkflow                                │
│         │                                                   │
│         ▼                                                   │
│    [Task] InvokeWorkflowTask  ──(retry×2, catch)──► [Fail] │
│         │                                                   │
│         ▼                                                   │
│    [Succeed] WorkflowSucceeded                             │
└─────────────────────────────────────────────────────────────┘
```

| Layer | Service | Purpose |
|---|---|---|
| IaC | AWS CDK (TypeScript) | Declares all AWS resources as code |
| CI/CD | CodePipeline + CodeBuild | Auto-deploys on every push to `main` |
| Orchestration | Step Functions | Multi-state workflow with error handling |
| Compute | Lambda (Node.js 18.x) | Executes the workflow task |
| Configuration | SSM Parameter Store | Stores runtime config — no hardcoded values |
| Observability | CloudWatch Logs | Captures Lambda output and Step Functions events |

---

## Project Structure

```
capstone4/
├── bin/
│   └── capstone4.ts          # CDK App entry point — registers all stacks
├── lib/
│   ├── pipeline-stack.ts     # Self-mutating CDK Pipeline (CodePipeline)
│   └── workflow-stack.ts     # Application resources: SSM + Lambda + Step Functions
├── lambda/
│   └── index.js              # Lambda handler — reads SSM, logs to CloudWatch
├── screenshots/              # Add your evidence screenshots here
│   └── .gitkeep
├── cdk.json                  # CDK toolkit configuration
├── package.json              # Node.js dependencies
├── tsconfig.json             # TypeScript compiler options
├── README.md                 # This file
└── INSTRUCTIONS.md           # End-to-end deployment & verification runbook
```

---

## Prerequisites

| Tool | Minimum Version | Check |
|---|---|---|
| Node.js | 18.x | `node --version` |
| AWS CLI | 2.x | `aws --version` |
| AWS CDK CLI | 2.x | `cdk --version` |
| Git | any | `git --version` |
| AWS Account | — | Console access required |

---

## Quick Start

> For the **full step-by-step walkthrough** including GitHub connection setup, CDK bootstrap, and verification, see [INSTRUCTIONS.md](INSTRUCTIONS.md).

```bash
# 1. Install dependencies
npm ci

# 2. (One-time) Bootstrap CDK in your AWS account + region
cdk bootstrap aws://ACCOUNT_ID/us-east-1

# 3. Update pipeline-stack.ts with your GitHub owner, repo name, and
#    CodeStar Connection ARN (see INSTRUCTIONS.md Section 2)

# 4. Deploy the pipeline (it self-deploys from here on)
cdk deploy Capstone4PipelineStack
```

---

## Evidence of Deployment

> The three screenshots below satisfy the README evidence requirements for full marks.

---

### Screenshot 1 — CodePipeline Execution

> **What to capture:** Navigate to **AWS Console → CodePipeline → capstone4-cicd-pipeline**.  
> Take a screenshot showing all pipeline stages (Source, Build, UpdatePipeline, Assets, Production) with a **green "Succeeded"** status.

**Console path:** `CodePipeline → Pipelines → capstone4-cicd-pipeline`

<!-- ============================================================
     SCREENSHOT PLACEHOLDER
     Replace the image below with your actual screenshot file.
     Save the file as: screenshots/01-codepipeline-success.png
     ============================================================ -->

![Screenshot 1 — CodePipeline Successful Execution](screenshots/01-codepipeline-success.png)

> _Replace this placeholder image with a screenshot of the CodePipeline console showing all stages completed successfully (green checkmarks)._

---

### Screenshot 2 — Step Functions Execution Graph

> **What to capture:** Navigate to **AWS Console → Step Functions → capstone4-workflow-state-machine**.  
> Click **"Start execution"**, use the default input `{}`, then click the completed execution.  
> Take a screenshot of the **visual workflow graph** with all states highlighted green (succeeded).

**Console path:** `Step Functions → State machines → capstone4-workflow-state-machine → [execution ID]`

<!-- ============================================================
     SCREENSHOT PLACEHOLDER
     Replace the image below with your actual screenshot file.
     Save the file as: screenshots/02-stepfunctions-execution.png
     ============================================================ -->

![Screenshot 2 — Step Functions Execution Graph](screenshots/02-stepfunctions-execution.png)

> _Replace this placeholder image with a screenshot of the Step Functions visual graph showing InitializeWorkflow → InvokeWorkflowTask → WorkflowSucceeded, all in green._

---

### Screenshot 3 — CloudWatch Logs (Lambda retrieving SSM value)

> **What to capture:** Navigate to **AWS Console → CloudWatch → Log groups → /aws/lambda/capstone4-workflow-task**.  
> Open the most recent log stream and take a screenshot clearly showing the log line:  
> `Retrieved from SSM: Hello from CI/CD Automated Infrastructure!`

**Console path:** `CloudWatch → Log groups → /aws/lambda/capstone4-workflow-task → [latest log stream]`

<!-- ============================================================
     SCREENSHOT PLACEHOLDER
     Replace the image below with your actual screenshot file.
     Save the file as: screenshots/03-cloudwatch-ssm-retrieval.png
     ============================================================ -->

![Screenshot 3 — CloudWatch Logs showing SSM retrieval](screenshots/03-cloudwatch-ssm-retrieval.png)

> _Replace this placeholder image with a screenshot of CloudWatch Logs showing the Lambda successfully printing "Retrieved from SSM: Hello from CI/CD Automated Infrastructure!"_

---

## Component Deep-Dive

### SSM Parameter Store (`/app/config/greeting`)

Defined in `lib/workflow-stack.ts` using `aws-cdk-lib/aws-ssm`.  The Lambda function receives the parameter name as an **environment variable** — no hardcoded configuration exists in the function code.  CDK's `configParam.grantRead(workflowLambda)` automatically generates a least-privilege IAM policy restricted to that single parameter ARN.

### Lambda Function (`lambda/index.js`)

- **Runtime:** Node.js 18.x (AWS SDK v3 included in runtime — no bundling needed)
- **Handler:** `index.handler`
- **Invocation source:** Step Functions Task state
- **Logs:** `/aws/lambda/capstone4-workflow-task` (1-week retention)

### Step Functions State Machine

| State | Type | Description |
|---|---|---|
| `InitializeWorkflow` | Pass | Enriches execution context; no compute cost |
| `InvokeWorkflowTask` | Task (LambdaInvoke) | Calls the Lambda; retries up to 2× on transient errors |
| `WorkflowSucceeded` | Succeed | Terminal success state |
| `WorkflowFailed` | Fail | Terminal error state (reached via Catch on `States.ALL`) |

**Error handling:**
- **Retry** — `Lambda.ServiceException`, `Lambda.AWSLambdaException`, `Lambda.TooManyRequestsException`, `Lambda.SdkClientException` — max 2 attempts, 2-second interval, 2× back-off
- **Catch** — `States.ALL` → `WorkflowFailed` (ensures execution always terminates cleanly)

### CI/CD Pipeline (`lib/pipeline-stack.ts`)

A **self-mutating** CDK Pipeline (`aws-cdk-lib/pipelines`) that:
1. Triggers on every push to the `main` branch via GitHub CodeStar Connection
2. Synthesises the CDK app inside CodeBuild (`npm ci && npm run build && npx cdk synth`)
3. Mutates itself if `pipeline-stack.ts` changed
4. Deploys `WorkflowStage` → `WorkflowStack` via CloudFormation

---

## Cleanup

```bash
# Remove the WorkflowStack (deployed by the pipeline)
cdk destroy WorkflowStack

# Remove the pipeline itself
cdk destroy Capstone4PipelineStack
```

> **Note:** The S3 bucket created for pipeline artifacts and the CloudWatch Log Groups are set to `DESTROY` removal policy so they are cleaned up automatically.
