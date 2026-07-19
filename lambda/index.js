'use strict';

/**
 * Capstone 4 — Workflow Task Lambda
 *
 * PURPOSE:
 *   This function is invoked by AWS Step Functions as a workflow "task" state.
 *   It retrieves a configuration value from AWS Systems Manager (SSM) Parameter
 *   Store and logs it to CloudWatch, demonstrating dynamic configuration
 *   management in a serverless architecture.
 *
 * IAM PERMISSIONS REQUIRED (granted by CDK WorkflowStack):
 *   - ssm:GetParameter on arn:aws:ssm:<region>:<account>:parameter/app/config/greeting
 *
 * RUNTIME: Node.js 18.x
 *   The AWS SDK v3 (@aws-sdk/client-ssm) is included in the Node.js 18
 *   Lambda runtime — no bundling required.
 */

const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');

// Re-use the client across warm invocations (performance best practice)
const ssmClient = new SSMClient({});

/**
 * Lambda handler function.
 *
 * @param {object} event - The input payload forwarded by Step Functions.
 *                         In production this would carry workflow context data.
 * @returns {object}     - A structured response containing the status, the
 *                         retrieved greeting, and a timestamp.
 */
exports.handler = async (event) => {
  // ── 1. Log the incoming event for CloudWatch visibility ─────────────────
  console.log('=== WorkflowTask Lambda STARTED ===');
  console.log('Input event received from Step Functions:');
  console.log(JSON.stringify(event, null, 2));

  // ── 2. Resolve the SSM parameter name ───────────────────────────────────
  //    The parameter name is injected via an environment variable set in the
  //    CDK WorkflowStack so it never needs to be hardcoded here.
  const parameterName = process.env.SSM_PARAMETER_NAME || '/app/config/greeting';
  console.log(`Resolved SSM parameter name: ${parameterName}`);

  // ── 3. Retrieve the parameter from SSM Parameter Store ──────────────────
  console.log('Calling SSM GetParameter...');

  const command = new GetParameterCommand({
    Name: parameterName,
    WithDecryption: false, // Parameter is of type String (not SecureString)
  });

  const result = await ssmClient.send(command);
  const greeting = result.Parameter.Value;

  // ── 4. Log the retrieved value ───────────────────────────────────────────
  //    This line is what the README screenshot of CloudWatch Logs must show.
  console.log(`Retrieved from SSM: ${greeting}`);
  console.log('=== WorkflowTask Lambda COMPLETED SUCCESSFULLY ===');

  // ── 5. Return a structured response to Step Functions ───────────────────
  return {
    status: 'Success',
    greeting,
    parameterName,
    timestamp: new Date().toISOString(),
  };
};
