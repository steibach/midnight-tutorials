# Decoding Error 1010: What 'Invalid Transaction' Actually Means in Midnight Network

> A comprehensive guide to understanding, diagnosing, and resolving transaction validation errors in Midnight Network

---

## Introduction

If you're developing on Midnight Network, you've probably encountered **Error 1010** — the dreaded "Invalid Transaction" message. This error is more than just a generic failure notification; it's a structured error code that tells you exactly what went wrong during transaction validation.

In this tutorial, we'll decode the error code structure, map common custom error codes, walk through diagnostic steps for each error type, and explain the ledger cost model that governs transaction fees on Midnight.

By the end of this guide, you'll be able to:
- Decode any Midnight transaction error code
- Diagnose the root cause of validation failures
- Fix common issues in your Compact smart contracts
- Optimize your transactions for the 5-dimensional cost model

---

## Understanding Midnight's Error Code Structure

### The Foundation: POOL_INVALID_TX = AUTHOR(1000) + 10

Midnight Network uses a hierarchical error code system. The base error code **1010** (POOL_INVALID_TX) is calculated as:

```
POOL_INVALID_TX = AUTHOR_BASE + OFFSET
POOL_INVALID_TX = 1000 + 10 = 1010
```

This structure allows developers to quickly identify:
- **Author category** (1000s): Which component generated the error
- **Specific offset** (10): The exact failure condition

### Error Code Categories

| Range | Category | Description |
|-------|----------|-------------|
| 1000-1099 | Author Errors | Transaction authorization failures |
| 1100-1199 | Pool Errors | Transaction pool validation |
| 1200-1299 | Ledger Errors | State transition failures |
| 1300-1399 | Runtime Errors | Compact VM execution errors |

---

## Common Error Codes and Their Meanings

### Error 1010: POOL_INVALID_TX (Base Error)

**What it means:** The transaction failed basic pool validation before even reaching execution.

**Common causes:**
- Malformed transaction structure
- Missing required fields
- Invalid signature format
- Expired transaction TTL

**Diagnostic steps:**
```typescript
import { CompactError } from '@midnight-ntwrk/compact-runtime';

try {
  await submitTransaction(tx);
} catch (error) {
  if (error instanceof CompactError) {
    console.log('Error code:', error.code); // Should be 1010
    console.log('Error message:', error.message);
    
    // Check transaction structure
    validateTransactionStructure(tx);
  }
}
```

**Fix:** Ensure your transaction includes all required fields and follows the Midnight transaction schema.

---

### Error 1139: Transaction Builder Error

**What it means:** The transaction builder encountered an error during construction.

**Common causes:**
- Invalid witness data
- Missing proof inputs
- Incorrect Merkle path construction
- Type mismatches in Compact code

**Diagnostic steps:**
```typescript
// Enable verbose logging in transaction builder
const builder = new TransactionBuilder({
  verbose: true,
  debugMode: 'full'
});

try {
  const tx = await builder
    .addInput(coin)
    .addOutput(newCoin)
    .build();
} catch (error) {
  console.log('Builder error at step:', error.step);
  console.log('Failed input index:', error.inputIndex);
}
```

**Fix:** 
1. Verify all input coins exist and are unspent
2. Check Merkle proofs are correctly constructed
3. Ensure witness data matches the expected type schema

---

### Error 1154: BlockLimitExceeded

**What it means:** The transaction exceeds block resource limits.

**Common causes:**
- Transaction too large (byte size)
- Too many inputs/outputs
- Proof size exceeds limits
- Gas limit exceeded

**Diagnostic steps:**
```typescript
// Check transaction size before submission
const txSize = transaction.serialize().length;
const maxBlockSize = 4 * 1024 * 1024; // 4MB

console.log(`Transaction size: ${txSize} bytes`);
console.log(`Block limit: ${maxBlockSize} bytes`);
console.log(`Utilization: ${(txSize / maxBlockSize * 100).toFixed(2)}%`);

// Check input/output count
console.log(`Inputs: ${transaction.inputs.length}`);
console.log(`Outputs: ${transaction.outputs.length}`);
```

**Fix:**
- Split large transactions into multiple smaller ones
- Optimize proof sizes using batch verification
- Reduce the number of inputs/outputs per transaction

---

### Error 1168: Batch Settlement Error

**What it means:** Failed during batch transaction settlement.

**Common causes:**
- Conflicting transactions in batch
- Double-spend attempt detected
- State root mismatch
- Batch proof verification failed

**Diagnostic steps:**
```typescript
// Validate batch before submission
const batchValidation = await validateBatch(transactions);

console.log('Batch validation results:');
console.log('- Conflicts:', batchValidation.conflicts);
console.log('- Double spends:', batchValidation.doubleSpends);
console.log('- State mismatches:', batchValidation.stateMismatches);

// Check individual transaction validity
for (const tx of transactions) {
  const validity = await checkTransactionValidity(tx);
  if (!validity.valid) {
    console.log(`Invalid transaction: ${tx.hash}`);
    console.log('Reason:', validity.reason);
  }
}
```

**Fix:**
- Ensure no double-spends in the batch
- Verify all transactions reference the same state root
- Check batch proof generation parameters

---

### Error 1170: Merkle Root Pruning Error

**What it means:** The Merkle tree state has been pruned, making proofs invalid.

**Common causes:**
- Referencing old/obsolete state
- Proof depth exceeds pruning threshold
- Node synchronization issues
- Checkpoint mismatch

**Diagnostic steps:**
```typescript
// Check current state height vs proof height
const currentState = await node.getState();
const proofHeight = proof.blockHeight;

console.log(`Current state height: ${currentState.height}`);
console.log(`Proof height: ${proofHeight}`);
console.log(`Height difference: ${currentState.height - proofHeight}`);

// Check pruning threshold
const pruningThreshold = await node.getPruningThreshold();
if (currentState.height - proofHeight > pruningThreshold) {
  console.log('ERROR: Proof is too old, state has been pruned');
}
```

**Fix:**
- Refresh proofs from the latest state
- Implement automatic proof renewal in your dApp
- Ensure node is fully synchronized

---

### Error 1186: EffectsCheckFailure

**What it means:** Transaction effects failed validation during execution.

**Common causes:**
- Invalid state transitions
- Constraint violations in Compact code
- Insufficient balance for operation
- Permission/authorization failure

**Diagnostic steps:**
```typescript
// Enable effects tracing
const tracer = new EffectsTracer({
  traceLevel: 'detailed',
  captureState: true
});

const result = await executeWithTrace(transaction, tracer);

console.log('Effects trace:');
result.effects.forEach((effect, index) => {
  console.log(`Effect ${index}: ${effect.type}`);
  console.log(`  Status: ${effect.status}`);
  console.log(`  Details:`, effect.details);
});

// Check constraint violations
if (result.violations.length > 0) {
  console.log('Constraint violations:');
  result.violations.forEach(v => {
    console.log(`  - ${v.constraint}: ${v.message}`);
  });
}
```

**Fix:**
- Review Compact contract constraints
- Verify sufficient balance/permissions
- Check state transition logic

---

## The Midnight Ledger Cost Model (5 Dimensions)

Midnight uses a sophisticated 5-dimensional cost model to calculate transaction fees. Understanding this model is crucial for optimizing your transactions.

### Dimension 1: Computation (Gas)

**What it measures:** CPU cycles consumed during transaction execution.

**Cost factors:**
- Smart contract operation count
- Cryptographic operations (proofs, hashes)
- Loop iterations
- Function call depth

**Optimization tips:**
```compact
// ❌ Inefficient: Multiple separate operations
let result = a + b;
result = result + c;
result = result + d;

// ✅ Efficient: Single operation
let result = a + b + c + d;

// ❌ Inefficient: Unnecessary loops
for (let i = 0; i < items.length; i++) {
  if (items[i].active) {
    process(items[i]);
  }
}

// ✅ Efficient: Filter first
let activeItems = items.filter(item => item.active);
activeItems.forEach(process);
```

---

### Dimension 2: Storage (State Size)

**What it measures:** Persistent state space consumed.

**Cost factors:**
- New state entries created
- Existing state entries modified
- State entry size (bytes)
- Merkle tree depth impact

**Optimization tips:**
```compact
// ❌ Inefficient: Storing redundant data
state.userData = {
  id: userId,
  name: userName,
  email: userEmail,
  // ... many more fields
};

// ✅ Efficient: Store only necessary data
state.userHash = hash(userId, userName, userEmail);
// Store full data off-chain, verify with proofs
```

---

### Dimension 3: Bandwidth (Transaction Size)

**What it measures:** Network bandwidth consumed by transaction propagation.

**Cost factors:**
- Serialized transaction size (bytes)
- Proof size
- Witness data size
- Signature count

**Optimization tips:**
```typescript
// Use compressed proofs where possible
const compressedProof = await ProofCompressor.compress(proof);
console.log(`Original: ${proof.size} bytes`);
console.log(`Compressed: ${compressedProof.size} bytes`);
console.log(`Savings: ${((1 - compressedProof.size / proof.size) * 100).toFixed(1)}%`);

// Batch multiple operations into single transaction
const batchTx = await createBatchTransaction([
  operation1,
  operation2,
  operation3
]);
// Single proof for all operations
```

---

### Dimension 4: Privacy (ZK Proof Complexity)

**What it measures:** Zero-knowledge proof generation and verification cost.

**Cost factors:**
- Proof circuit size
- Number of private inputs
- Constraint count in circuit
- Proof verification time

**Optimization tips:**
```compact
// ❌ Inefficient: Separate proofs for each operation
proof1 = prove(operation1);
proof2 = prove(operation2);
proof3 = prove(operation3);

// ✅ Efficient: Single aggregated proof
proof = prove_aggregated([
  operation1,
  operation2,
  operation3
]);
```

---

### Dimension 5: Priority (Network Congestion)

**What it measures:** Dynamic pricing based on network demand.

**Cost factors:**
- Current mempool size
- Recent block utilization
- Transaction urgency level
- Fee market dynamics

**Optimization tips:**
```typescript
// Check network congestion before submitting
const networkStatus = await node.getNetworkStatus();

console.log(`Mempool size: ${networkStatus.mempoolSize}`);
console.log(`Block utilization: ${networkStatus.blockUtilization}%`);
console.log(`Recommended fee: ${networkStatus.recommendedFee} NIGHT`);

// Adjust fee based on urgency
let fee = networkStatus.recommendedFee;
if (transaction.urgency === 'high') {
  fee *= 1.5; // 50% premium for priority
} else if (transaction.urgency === 'low') {
  fee *= 0.8; // 20% discount for patient transactions
}
```

---

## Complete Diagnostic Workflow

When you encounter Error 1010 or related errors, follow this systematic approach:

### Step 1: Identify the Error Code

```typescript
try {
  await submitTransaction(tx);
} catch (error) {
  const errorCode = error.code || parseErrorCode(error.message);
  console.log(`Error code: ${errorCode}`);
  
  // Map to error category
  const category = categorizeError(errorCode);
  console.log(`Category: ${category.name}`);
}
```

### Step 2: Gather Context

```typescript
const diagnosticInfo = {
  errorCode: errorCode,
  transactionHash: tx.hash,
  blockHeight: await node.getCurrentHeight(),
  mempoolSize: await node.getMempoolSize(),
  transactionSize: tx.serialize().length,
  inputCount: tx.inputs.length,
  outputCount: tx.outputs.length,
  proofSize: tx.proof.size,
  timestamp: Date.now()
};

console.log('Diagnostic information:', diagnosticInfo);
```

### Step 3: Apply Targeted Fix

Based on the error code, apply the specific fix from the sections above.

### Step 4: Verify and Resubmit

```typescript
// Validate the fixed transaction
const validation = await validateTransaction(fixedTx);

if (validation.valid) {
  console.log('Transaction validation passed');
  await submitTransaction(fixedTx);
} else {
  console.log('Validation failed:', validation.errors);
}
```

---

## Best Practices for Error Prevention

### 1. Implement Comprehensive Error Handling

```typescript
class TransactionHandler {
  async submitWithRetry(tx, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.submit(tx);
      } catch (error) {
        const errorCode = error.code;
        
        // Don't retry certain errors
        if ([1170, 1186].includes(errorCode)) {
          throw new Error(`Non-retryable error: ${errorCode}`);
        }
        
        // Retry with backoff for transient errors
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000;
          console.log(`Retry ${attempt} after ${delay}ms`);
          await sleep(delay);
          
          // Refresh transaction for certain errors
          if ([1154, 1168].includes(errorCode)) {
            tx = await this.refreshTransaction(tx);
          }
        }
      }
    }
  }
}
```

### 2. Pre-Validation Before Submission

```typescript
async function preValidate(tx) {
  const checks = [
    checkTransactionStructure(tx),
    checkSignatures(tx),
    checkProofValidity(tx),
    checkMerkleProofs(tx),
    checkGasLimit(tx),
    checkTTL(tx)
  ];
  
  const results = await Promise.all(checks);
  const failures = results.filter(r => !r.valid);
  
  if (failures.length > 0) {
    throw new PreValidationError(failures);
  }
}
```

### 3. Monitor and Log Everything

```typescript
const errorLogger = {
  log(error, context) {
    const logEntry = {
      timestamp: Date.now(),
      errorCode: error.code,
      errorMessage: error.message,
      stack: error.stack,
      context: context,
      nodeVersion: await getNodeVersion(),
      networkId: await getNetworkId()
    };
    
    // Send to monitoring service
    await monitoringService.report(logEntry);
    
    // Also log locally for debugging
    fs.appendFileSync('error-log.json', JSON.stringify(logEntry) + '\n');
  }
};
```

---

## Conclusion

Error 1010 and related transaction validation errors in Midnight Network follow a logical, decodable structure. By understanding:

1. **The error code hierarchy** (AUTHOR + OFFSET)
2. **Common error codes** (139, 154, 168, 170, 186)
3. **Diagnostic workflows** for each error type
4. **The 5-dimensional cost model** (Computation, Storage, Bandwidth, Privacy, Priority)

You can quickly identify root causes and implement effective fixes. Remember: most transaction errors are preventable with proper pre-validation and error handling.

### Quick Reference Card

| Error Code | Name | Quick Fix |
|------------|------|-----------|
| 1010 | POOL_INVALID_TX | Check transaction structure |
| 1139 | Builder Error | Verify witnesses and proofs |
| 1154 | BlockLimitExceeded | Split or optimize transaction |
| 1168 | Batch Settlement | Check for conflicts/double-spends |
| 1170 | Merkle Pruning | Refresh from latest state |
| 1186 | EffectsCheckFailure | Review contract constraints |

---

## Resources

- [Midnight Documentation](https://docs.midnight.network/getting-started)
- [Compact Language Guide](https://docs.midnight.network/compact)
- [Midnight MCP Package](https://www.npmjs.com/package/midnight-mcp)
- [Developer Forum](https://forum.midnight.network/)
- [Discord Community](https://discord.com/invite/midnightnetwork)

---

*Have questions or found an error not covered here? Join the Midnight Developer Discord or post on the Developer Forum. Happy building!*
