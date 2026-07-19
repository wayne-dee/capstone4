# INSTRUCTIONS — Capstone 4: End-to-End Deployment & Verification Runbook

> **Purpose:** This file is your personal step-by-step guide.  
> Follow every section in order to go from zero to a fully deployed, verified, and documented project that is ready to submit.

---

## Table of Contents

- [Prerequisites Checklist](#section-0-prerequisites-checklist)
- [Section 1 — Local Setup](#section-1-local-setup)
- [Section 2 — GitHub & CodeStar Connection](#section-2-github--codestar-connection)
- [Section 3 — Configure the CDK Code](#section-3-configure-the-cdk-code)
- [Section 4 — Bootstrap CDK](#section-4-bootstrap-cdk)
- [Section 5 — Deploy the Pipeline](#section-5-deploy-the-pipeline)
- [Section 6 — Verify the Pipeline Ran](#section-6-verify-the-pipeline-ran)
- [Section 7 — Run the Step Functions Workflow](#section-7-run-the-step-functions-workflow)
- [Section 8 — View CloudWatch Logs](#section-8-view-cloudwatch-logs)
- [Section 9 — Take the Required Screenshots](#section-9-take-the-required-screenshots)
- [Section 10 — Final Submission Checklist](#section-10-final-submission-checklist)
- [Section 11 — Tear Down & Avoid Ongoing Charges](#section-11-tear-down--avoid-ongoing-charges)
- [Troubleshooting Reference](#troubleshooting-reference)

---

## Section 0: Prerequisites Checklist

Complete every item before proceeding.

- [ ] **AWS Account** — you have console and programmatic access
- [ ] **AWS CLI v2** installed and configured  
  ```bash
  aws --version            # should print aws-cli/2.x.x
  aws sts get-caller-identity   # should return your Account ID and ARN
  ```
- [ ] **Node.js 18+** installed  
  ```bash
  node --version    # v18.x.x or higher
  npm --version
  ```
- [ ] **AWS CDK CLI v2** installed globally  
  ```bash
  npm install -g aws-cdk
  cdk --version     # 2.x.x
  ```
- [ ] **Git** installed and configured  
  ```bash
  git --version
  git config --global user.name  "Your Name"
  git config --global user.email "you@example.com"
  ```
- [ ] **GitHub account** — you are logged in and can create public repositories

---

## Section 1: Local Setup

### 1.1 — Clone / initialise the repository

```bash
# If you already have this folder open in VS Code, skip to 1.2
cd ~/Desktop/DEVOPS/kevin/capstone4
```

### 1.2 — Install Node.js dependencies

```bash
npm ci
```

Expected output: a `node_modules/` folder is created.  No errors.

### 1.3 — Compile the TypeScript source

```bash
npm run build
```

Expected output: TypeScript compiles without errors.  A `dist/` folder is created.

### 1.4 — Synthesise the CDK app (dry-run check)

```bash
npx cdk synth --all
```

> ⚠️  This will print a warning about placeholder values (`YOUR_GITHUB_USERNAME`, etc.).  
> That is expected at this stage — the synth still succeeds and you can review the CloudFormation JSON in `cdk.out/`.

---

## Section 2: GitHub & CodeStar Connection

### 2.1 — Create a public GitHub repository

1. Go to [https://github.com/new](https://github.com/new)
2. Repository name: `capstone4` (or any name you prefer)
3. Set visibility to **Public**
4. Do **not** initialise with a README (you already have one)
5. Click **Create repository**
6. Note your repository details:
   - **GitHub username:** `________________`
   - **Repository name:** `________________`

### 2.2 — Push the project code to GitHub

```bash
cd ~/Desktop/DEVOPS/kevin/capstone4

git init
git add .
git commit -m "feat: initial Capstone 4 project — CDK + Lambda + Step Functions"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME.git
git push -u origin main
```

Verify: your code should now be visible at `https://github.com/YOUR_USERNAME/capstone4`.

### 2.3 — Create a GitHub CodeStar Connection in AWS

The CDK Pipeline connects to GitHub through AWS CodeStar Connections (OAuth-based).

1. Open the AWS Console and navigate to:  
   **Developer Tools → Settings → Connections**  
   (Direct URL: `https://console.aws.amazon.com/codesuite/settings/connections`)

2. Click **Create connection**

3. Select **GitHub** as the provider

4. Connection name: `capstone4-github-connection`

5. Click **Connect to GitHub**  
   → A GitHub OAuth popup will appear  
   → Click **Authorize AWS Connector for GitHub**

6. Back in the AWS console, click **Create connection**

7. The connection status should change to **Available**

8. Copy the **Connection ARN** — it looks like:  
   `arn:aws:codestar-connections:us-east-1:123456789012:connection/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`

   Note it here: `____________________________________________`

---

## Section 3: Configure the CDK Code

Open `lib/pipeline-stack.ts` and update the three placeholder constants at the top of the file:

```typescript
// ── ⚠️  UPDATE THESE THREE VALUES BEFORE DEPLOYING ──
const GITHUB_OWNER = 'YOUR_GITHUB_USERNAME';        // ← replace
const GITHUB_REPO  = 'YOUR_REPO_NAME';              // ← replace
const CODESTAR_CONNECTION_ARN =
  'arn:aws:codestar-connections:...';               // ← replace with the ARN from 2.3
```

After editing, save the file and commit:

```bash
git add lib/pipeline-stack.ts
git commit -m "config: set GitHub owner, repo name, and CodeStar connection ARN"
git push
```

---

## Section 4: Bootstrap CDK

CDK Bootstrap creates the S3 bucket, IAM roles, and other resources that the CDK toolkit needs to deploy stacks into your account and region.  **This is a one-time operation per account/region.**

```bash
# Replace ACCOUNT_ID with your AWS account number (from `aws sts get-caller-identity`)
# Replace REGION with your target region (e.g. us-east-1)
cdk bootstrap aws://ACCOUNT_ID/REGION
```

Example:
```bash
cdk bootstrap aws://123456789012/us-east-1
```

Expected output:
```
 ⏳  Bootstrapping environment aws://123456789012/us-east-1...
 ✅  Environment aws://123456789012/us-east-1 bootstrapped.
```

> If you see `Environment ... already bootstrapped`, you are good to continue.

---

## Section 5: Deploy the Pipeline

```bash
# Synthesise one final time to confirm no errors
npx cdk synth Capstone4PipelineStack

# Deploy the pipeline stack
cdk deploy Capstone4PipelineStack --require-approval never
```

This command:
1. Deploys a CloudFormation stack named `Capstone4PipelineStack`
2. Creates the CodePipeline named `capstone4-cicd-pipeline`
3. The pipeline immediately triggers its first execution, which will deploy the `WorkflowStack`

Expected output:
```
✅  Capstone4PipelineStack

Outputs:
...

Stack ARN:
arn:aws:cloudformation:us-east-1:...:stack/Capstone4PipelineStack/...
```

---

## Section 6: Verify the Pipeline Ran

### 6.1 — Open CodePipeline in the console

Navigate to:  
**AWS Console → CodePipeline → Pipelines → capstone4-cicd-pipeline**

### 6.2 — Watch the pipeline execute

The first run will progress through these stages (each takes a few minutes):
1. **Source** — pulls code from GitHub  
2. **Build** — `npm ci && npm run build && cdk synth`  
3. **UpdatePipeline** — self-mutation (if the pipeline definition changed)  
4. **Assets** — uploads Lambda ZIP to S3  
5. **Production** — creates/updates the `WorkflowStack` CloudFormation stack  

### 6.3 — Confirm success

All stages should show a green **Succeeded** badge.  
If a stage fails, expand it to read the CodeBuild logs — see [Troubleshooting](#troubleshooting-reference).

### 6.4 — Verify WorkflowStack outputs

```bash
aws cloudformation describe-stacks \
  --stack-name Production-WorkflowStack \
  --query "Stacks[0].Outputs" \
  --output table
```

You should see four outputs:
- `StateMachineArn`
- `LambdaFunctionName`
- `SSMParameterName`
- `LambdaLogGroupName`

---

## Section 7: Run the Step Functions Workflow

### 7.1 — Get the State Machine ARN

```bash
aws cloudformation describe-stacks \
  --stack-name Production-WorkflowStack \
  --query "Stacks[0].Outputs[?OutputKey=='StateMachineArn'].OutputValue" \
  --output text
```

Copy the ARN — it looks like:  
`arn:aws:states:us-east-1:123456789012:stateMachine:capstone4-workflow-state-machine`

### 7.2 — Start an execution (CLI)

```bash
aws stepfunctions start-execution \
  --state-machine-arn "PASTE_STATE_MACHINE_ARN_HERE" \
  --input '{"source": "manual-test"}' \
  --name "capstone4-test-run-$(date +%s)"
```

Note the `executionArn` in the response.

### 7.3 — Start an execution (Console — for screenshot)

1. Navigate to:  
   **AWS Console → Step Functions → State machines → capstone4-workflow-state-machine**

2. Click **Start execution**

3. Leave the input as `{}` (or paste `{"source": "console-test"}`)

4. Click **Start execution**

5. The execution detail page opens — watch the **Graph view** panel as states turn green

6. Wait until the execution reaches **Succeeded** status

7. ✅ **Take Screenshot 2 now** (see Section 9)

---

## Section 8: View CloudWatch Logs

### 8.1 — Open the Lambda log group

```bash
# List the most recent log streams
aws logs describe-log-streams \
  --log-group-name "/aws/lambda/capstone4-workflow-task" \
  --order-by LastEventTime \
  --descending \
  --max-items 5 \
  --query "logStreams[0].logStreamName" \
  --output text
```

### 8.2 — Print the log events to terminal

```bash
LOG_STREAM=$(aws logs describe-log-streams \
  --log-group-name "/aws/lambda/capstone4-workflow-task" \
  --order-by LastEventTime \
  --descending \
  --max-items 1 \
  --query "logStreams[0].logStreamName" \
  --output text)

aws logs get-log-events \
  --log-group-name "/aws/lambda/capstone4-workflow-task" \
  --log-stream-name "$LOG_STREAM" \
  --query "events[*].message" \
  --output text
```

Expected output will include lines like:
```
=== WorkflowTask Lambda STARTED ===
Input event received from Step Functions:
...
Resolved SSM parameter name: /app/config/greeting
Calling SSM GetParameter...
Retrieved from SSM: Hello from CI/CD Automated Infrastructure!
=== WorkflowTask Lambda COMPLETED SUCCESSFULLY ===
```

### 8.3 — View in the Console (for screenshot)

1. Navigate to:  
   **AWS Console → CloudWatch → Log groups → /aws/lambda/capstone4-workflow-task**

2. Click the most recent **log stream** (sorted by Last Event Time)

3. Find the log line:  
   `Retrieved from SSM: Hello from CI/CD Automated Infrastructure!`

4. ✅ **Take Screenshot 3 now** (see Section 9)

---

## Section 9: Take the Required Screenshots

You need exactly **3 screenshots** for the README.  Save each file to the `screenshots/` folder.

---

### Screenshot 1 — CodePipeline Successful Execution

| | Details |
|---|---|
| **What to show** | The `capstone4-cicd-pipeline` pipeline with all stages green (Succeeded) |
| **Console path** | CodePipeline → Pipelines → capstone4-cicd-pipeline |
| **Save as** | `screenshots/01-codepipeline-success.png` |

**Checklist for this screenshot:**
- [ ] Pipeline name `capstone4-cicd-pipeline` is visible
- [ ] At least 4 stages are visible (Source, Build, UpdatePipeline/Assets, Production)
- [ ] All stages show green "Succeeded" status
- [ ] The execution timestamp is visible

---

### Screenshot 2 — Step Functions Execution Graph

| | Details |
|---|---|
| **What to show** | Visual workflow graph of a completed execution with all states green |
| **Console path** | Step Functions → State machines → capstone4-workflow-state-machine → [execution] |
| **Save as** | `screenshots/02-stepfunctions-execution.png` |

**Checklist for this screenshot:**
- [ ] All three states visible: `InitializeWorkflow`, `InvokeWorkflowTask`, `WorkflowSucceeded`
- [ ] All states are highlighted green (succeeded)
- [ ] Execution status shows "Succeeded"
- [ ] Execution input/output panel is visible (optional but recommended)

---

### Screenshot 3 — CloudWatch Logs (Lambda + SSM retrieval)

| | Details |
|---|---|
| **What to show** | CloudWatch log stream with the SSM retrieval log line clearly visible |
| **Console path** | CloudWatch → Log groups → /aws/lambda/capstone4-workflow-task → [log stream] |
| **Save as** | `screenshots/03-cloudwatch-ssm-retrieval.png` |

**Checklist for this screenshot:**
- [ ] Log group name `/aws/lambda/capstone4-workflow-task` is visible
- [ ] The log line `Retrieved from SSM: Hello from CI/CD Automated Infrastructure!` is clearly visible
- [ ] Surrounding log lines visible (e.g. "=== WorkflowTask Lambda STARTED ===" and "COMPLETED SUCCESSFULLY")
- [ ] Timestamp is visible

---

### Adding screenshots to the README

After saving your screenshots, open `README.md` and replace the placeholder images.  
Each placeholder block looks like this — just make sure the file path matches your saved filename:

```markdown
![Screenshot 1 — CodePipeline Successful Execution](screenshots/01-codepipeline-success.png)
```

Then commit and push:

```bash
git add screenshots/ README.md
git commit -m "docs: add deployment evidence screenshots"
git push
```

---

## Section 10: Final Submission Checklist

Before submitting, verify every item below:

### Repository Structure

- [ ] Repository is **public** on GitHub
- [ ] `lib/workflow-stack.ts` — CDK stack with SSM, Lambda, and Step Functions
- [ ] `lib/pipeline-stack.ts` — CDK Pipeline connected to GitHub
- [ ] `bin/capstone4.ts` — CDK app entry point
- [ ] `lambda/index.js` — Lambda handler source code
- [ ] `README.md` — documentation file (see below)
- [ ] `cdk.json`, `package.json`, `tsconfig.json` — project configuration

### README.md Content

- [ ] **Screenshot 1** — CodePipeline execution (all stages green) ← actual screenshot, not placeholder
- [ ] **Screenshot 2** — Step Functions visual graph (all states green) ← actual screenshot, not placeholder
- [ ] **Screenshot 3** — CloudWatch Logs showing SSM retrieval ← actual screenshot, not placeholder
- [ ] Architecture overview section is present
- [ ] Project structure is documented

### Rubric Alignment

| Criteria (35 pts) | Evidence location |
|---|---|
| CDK/CloudFormation code is clean and modular | `lib/workflow-stack.ts`, `lib/pipeline-stack.ts` |
| SSM Parameter Store defined in IaC | `WorkflowStack` → `ssm.StringParameter` |
| Lambda retrieves config via SSM at runtime | `lambda/index.js` lines 44-55 |
| Least-privilege IAM (no wildcard policies) | `configParam.grantRead(workflowLambda)` |

| Criteria (35 pts) | Evidence location |
|---|---|
| Step Functions state machine is operational | Screenshot 2 + CDK code |
| At least two states defined | `InitializeWorkflow` (Pass) + `InvokeWorkflowTask` (Task) |
| Retries configured on Lambda invocation | `invokeTask.addRetry(...)` in workflow-stack.ts |
| Catch / error handling configured | `invokeTask.addCatch(failState, ...)` |

| Criteria (30 pts) | Evidence location |
|---|---|
| Fully automated CI/CD pipeline | Screenshot 1 |
| Pipeline triggers on GitHub push | `triggerOnPush: true` in pipeline-stack.ts |
| CloudWatch Logs confirm SSM retrieval | Screenshot 3 |
| README with all required screenshots | README.md |

### How to Submit

1. Go to your GitHub repository
2. Copy the **URL** from your browser address bar, e.g.:  
   `https://github.com/YOUR_USERNAME/capstone4`
3. Submit that URL to the assignment on Canvas

---

## Troubleshooting Reference

### Pipeline build fails at "Synth" stage

**Symptom:** CodeBuild log shows TypeScript compile errors  
**Fix:** Run `npm run build` locally, fix any errors, push again

### `cdk bootstrap` fails with `AccessDenied`

**Symptom:** `User is not authorized to perform: cloudformation:CreateStack`  
**Fix:** Ensure your AWS CLI profile has `AdministratorAccess` or the CDK bootstrap IAM permissions

### Step Functions execution fails immediately

**Symptom:** Execution moves to `WorkflowFailed` state  
**Fix:** Check CloudWatch Logs at `/aws/lambda/capstone4-workflow-task` for the error message.  
Most common cause: the Lambda does not have SSM permissions — verify `configParam.grantRead(workflowLambda)` is in the stack and the stack deployed successfully.

### Lambda logs are empty / log group does not exist

**Symptom:** No log group at `/aws/lambda/capstone4-workflow-task`  
**Fix:** The log group is created when the Lambda is first invoked.  Run the Step Functions execution (Section 7) first, then check CloudWatch.

### `cdk deploy` shows `already bootstrapped` message but fails

**Symptom:** Bootstrap version mismatch  
**Fix:** Re-run bootstrap with `--force`:  
```bash
cdk bootstrap aws://ACCOUNT_ID/REGION --force
```

### CodeStar Connection shows "Pending" instead of "Available"

**Symptom:** Pipeline source stage fails immediately  
**Fix:** The connection requires manual authorisation. Go to **Developer Tools → Connections**, select the connection, and click **Update pending connection** to complete the GitHub OAuth flow.

---

## Section 11: Tear Down & Avoid Ongoing Charges

> **Run this section after you have submitted your assignment and no longer need the live AWS resources.**  
> All resources created by this project cost money while they exist (CodePipeline charges per active pipeline per month, Lambda/Step Functions charge per invocation, S3 charges for stored artifacts, etc.).

### 11.1 — Destroy the application resources (WorkflowStack)

This removes: Lambda function, Step Functions state machine, SSM parameter, CloudWatch log groups.

```bash
cdk destroy Production-WorkflowStack --force
```

Expected output:
```
Are you sure you want to delete: Production-WorkflowStack (y/n)? (skipped by --force)
✅  Production-WorkflowStack: destroyed
```

### 11.2 — Destroy the CI/CD pipeline (PipelineStack)

This removes: CodePipeline, CodeBuild project, pipeline IAM roles, pipeline S3 artifact bucket.

```bash
cdk destroy Capstone4PipelineStack --force
```

Expected output:
```
✅  Capstone4PipelineStack: destroyed
```

> ⚠️  If this fails with a "bucket not empty" error, empty the artifact bucket first:
> ```bash
> BUCKET=$(aws s3api list-buckets \
>   --query "Buckets[?contains(Name, 'capstone4pipeline')].Name" \
>   --output text)
> aws s3 rm s3://$BUCKET --recursive
> cdk destroy Capstone4PipelineStack --force
> ```

### 11.3 — Delete the CDK Bootstrap stack (optional)

> Only do this if you are **not** using CDK for any other projects in this account and region.  
> If you have other CDK projects, skip this step.

```bash
# Delete the bootstrap CloudFormation stack
aws cloudformation delete-stack --stack-name CDKToolkit

# Empty and delete the CDK staging S3 bucket
BUCKET=$(aws s3api list-buckets \
  --query "Buckets[?starts_with(Name, 'cdk-hnb659fds')].Name" \
  --output text)
aws s3 rm s3://$BUCKET --recursive
aws s3api delete-bucket --bucket $BUCKET
```

### 11.4 — Manual cleanup in the AWS Console

A few resources are created outside of CDK and must be deleted manually:

**CodeStar Connection**
1. Navigate to: **Developer Tools → Settings → Connections**
2. Select `capstone4-github-connection`
3. Click **Delete** and confirm

**Verify no orphaned CloudWatch Log Groups remain**
1. Navigate to: **CloudWatch → Log groups**
2. Search for `/aws/lambda/capstone4` — delete if found
3. Search for `/aws/states/capstone4` — delete if found

**Verify no orphaned CloudFormation stacks remain**
```bash
aws cloudformation list-stacks \
  --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
  --query "StackSummaries[?contains(StackName, 'capstone4') || contains(StackName, 'Capstone4')].StackName" \
  --output table
```

If any stacks are listed, delete them:
```bash
aws cloudformation delete-stack --stack-name STACK_NAME_HERE
```

### 11.5 — Confirm all resources are gone

Run this checklist to confirm there is nothing left billable:

```bash
# Should return empty / no matching stacks
aws cloudformation list-stacks \
  --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
  --query "StackSummaries[?contains(StackName, 'apstone4')].StackName" \
  --output text

# Should return "None" or empty
aws stepfunctions list-state-machines \
  --query "stateMachines[?contains(name, 'capstone4')].name" \
  --output text

# Should return "None" or empty
aws lambda list-functions \
  --query "Functions[?contains(FunctionName, 'capstone4')].FunctionName" \
  --output text

# Should return "None" or empty  
aws ssm describe-parameters \
  --parameter-filters "Key=Name,Option=BeginsWith,Values=/app/config" \
  --query "Parameters[].Name" \
  --output text
```

All commands returning empty = ✅ you will not be billed for any project resources.

---

*End of Instructions — Good luck! 🎓*
