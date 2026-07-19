import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as logs from 'aws-cdk-lib/aws-logs';

/**
 * WorkflowStack
 *
 * Defines all application-layer AWS resources for Capstone 4:
 *
 *   ┌─────────────────────────────────────────────────────────┐
 *   │  Step Functions State Machine                           │
 *   │                                                         │
 *   │   [Pass] InitializeWorkflow                             │
 *   │       │                                                 │
 *   │       ▼                                                 │
 *   │   [Task] InvokeWorkflowTask  ─(catch)─► [Fail]         │
 *   │       │  (retries: 2)                                   │
 *   │       ▼                                                 │
 *   │   [Succeed] WorkflowSucceeded                          │
 *   └─────────────────────────────────────────────────────────┘
 *
 *   Lambda ──reads──► SSM Parameter Store (/app/config/greeting)
 *
 * All resources are tagged and have removal policies suitable for
 * a demonstration/learning environment.
 */
export class WorkflowStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ══════════════════════════════════════════════════════════════════════
    // STEP 1 — SSM Parameter Store
    // Stores the greeting configuration value that the Lambda will retrieve
    // at runtime.  Using CDK to define this ensures it is version-controlled
    // and reproducible — no manual console steps required.
    // ══════════════════════════════════════════════════════════════════════
    const configParam = new ssm.StringParameter(this, 'AppGreeting', {
      parameterName: '/app/config/greeting',
      stringValue: 'Hello from CI/CD Automated Infrastructure!',
      description: 'Greeting message dynamically retrieved by the Lambda workflow task',
      tier: ssm.ParameterTier.STANDARD,
    });

    // ══════════════════════════════════════════════════════════════════════
    // STEP 2 — Lambda Function
    // Reads the SSM parameter at invocation time and logs the result.
    // The parameter name is passed in as an environment variable so the
    // function code never contains a hardcoded ARN or name.
    // ══════════════════════════════════════════════════════════════════════

    // Dedicated CloudWatch Log Group — controls retention and enables
    // easy navigation in the console for the required screenshot.
    const lambdaLogGroup = new logs.LogGroup(this, 'WorkflowLambdaLogGroup', {
      logGroupName: '/aws/lambda/capstone4-workflow-task',
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const workflowLambda = new lambda.Function(this, 'WorkflowTaskLambda', {
      functionName: 'capstone4-workflow-task',
      description:
        'Capstone 4 — Retrieves a greeting from SSM Parameter Store and returns it to Step Functions',
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      // Points to the local lambda/ directory; CDK zips and uploads it
      code: lambda.Code.fromAsset('lambda'),
      timeout: cdk.Duration.seconds(30),
      memorySize: 128,
      // Inject the SSM parameter name — no hardcoded values in Lambda code
      environment: {
        SSM_PARAMETER_NAME: configParam.parameterName,
      },
      logGroup: lambdaLogGroup,
    });

    // Grant the Lambda the minimum required IAM permission:
    // ssm:GetParameter on the specific parameter path only.
    configParam.grantRead(workflowLambda);

    // ══════════════════════════════════════════════════════════════════════
    // STEP 3 — AWS Step Functions State Machine
    //
    // The state machine models the workflow as a directed graph of states:
    //
    //   State 1 (Pass)  — InitializeWorkflow
    //     Enriches the execution context with metadata before any compute
    //     work begins.  A Pass state costs nothing and is ideal for
    //     initialisation or branching logic.
    //
    //   State 2 (Task)  — InvokeWorkflowTask
    //     Synchronously invokes the Lambda.  Configured with:
    //       • Retry  — up to 2 retries on transient Lambda errors, with
    //                  exponential back-off (interval 2 s, backoff rate 2×).
    //       • Catch  — any unhandled error transitions to the Fail state
    //                  so the execution always reaches a terminal state.
    //
    //   State 3 (Succeed / Fail) — terminal states
    // ══════════════════════════════════════════════════════════════════════

    // ── State 1: Pass ────────────────────────────────────────────────────
    const initState = new sfn.Pass(this, 'InitializeWorkflow', {
      comment: 'Initialise workflow execution context before invoking compute',
      result: sfn.Result.fromObject({
        workflowVersion: '1.0',
        project: 'Capstone4',
        stage: 'Production',
      }),
      resultPath: '$.workflowContext',
    });

    // ── Terminal states (defined first so they can be referenced in Catch) ─
    const successState = new sfn.Succeed(this, 'WorkflowSucceeded', {
      comment: 'Workflow completed — Lambda retrieved the SSM value successfully',
    });

    const failState = new sfn.Fail(this, 'WorkflowFailed', {
      comment: 'Workflow failed after exhausting all retry attempts',
      error: 'WorkflowExecutionError',
      cause: 'Lambda invocation failed after maximum retry attempts. Check CloudWatch Logs.',
    });

    // ── State 2: Task ────────────────────────────────────────────────────
    const invokeTask = new tasks.LambdaInvoke(this, 'InvokeWorkflowTask', {
      lambdaFunction: workflowLambda,
      comment: 'Invoke the workflow Lambda to retrieve the SSM greeting parameter',
      // $.Payload contains the function return value; the rest of the input
      // context is discarded at this step (can be changed to INCLUDE_INPUT).
      outputPath: '$.Payload',
    });

    // Retry on known transient Lambda service errors (exponential back-off)
    invokeTask.addRetry({
      errors: [
        'Lambda.ServiceException',
        'Lambda.AWSLambdaException',
        'Lambda.TooManyRequestsException',
        'Lambda.SdkClientException',
      ],
      maxAttempts: 2,
      interval: cdk.Duration.seconds(2),
      backoffRate: 2,
    });

    // Catch any other error and route to the Fail terminal state
    invokeTask.addCatch(failState, {
      errors: ['States.ALL'],
      resultPath: '$.errorInfo',
    });

    // ── Chain states into the execution order ────────────────────────────
    const workflowDefinition = initState.next(invokeTask).next(successState);

    // ── CloudWatch Log Group for Step Functions ──────────────────────────
    const sfnLogGroup = new logs.LogGroup(this, 'StateMachineLogGroup', {
      logGroupName: '/aws/states/capstone4-workflow',
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ── State Machine definition ─────────────────────────────────────────
    const stateMachine = new sfn.StateMachine(this, 'WorkflowStateMachine', {
      stateMachineName: 'capstone4-workflow-state-machine',
      definitionBody: sfn.DefinitionBody.fromChainable(workflowDefinition),
      timeout: cdk.Duration.minutes(5),
      // Log ALL events (entry, exit, error) for full observability
      logs: {
        destination: sfnLogGroup,
        level: sfn.LogLevel.ALL,
        includeExecutionData: true,
      },
      tracingEnabled: true,
    });

    // ══════════════════════════════════════════════════════════════════════
    // Stack Outputs — displayed after `cdk deploy` and visible in the
    // CloudFormation console.  These are the values you'll need when running
    // the verification steps in INSTRUCTIONS.md.
    // ══════════════════════════════════════════════════════════════════════
    new cdk.CfnOutput(this, 'StateMachineArn', {
      exportName: 'Capstone4-StateMachineArn',
      value: stateMachine.stateMachineArn,
      description: 'ARN of the Step Functions State Machine — use this to start an execution',
    });

    new cdk.CfnOutput(this, 'LambdaFunctionName', {
      exportName: 'Capstone4-LambdaFunctionName',
      value: workflowLambda.functionName,
      description: 'Name of the workflow Lambda function',
    });

    new cdk.CfnOutput(this, 'SSMParameterName', {
      exportName: 'Capstone4-SSMParameterName',
      value: configParam.parameterName,
      description: 'Name of the SSM Parameter read by the Lambda',
    });

    new cdk.CfnOutput(this, 'LambdaLogGroupName', {
      exportName: 'Capstone4-LambdaLogGroupName',
      value: lambdaLogGroup.logGroupName,
      description: 'CloudWatch Log Group for the workflow Lambda',
    });
  }
}
