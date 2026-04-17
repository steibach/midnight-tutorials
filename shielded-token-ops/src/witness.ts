/**
 * Shielded Token Operations - TypeScript Witness Implementation
 * 
 * This file provides TypeScript witnesses for shielded token operations.
 * Witnesses handle:
 * - Preparing private inputs
 * - Generating zero-knowledge proofs
 * - Managing Merkle tree paths
 * - Handling change coins
 */

import {
  ContractOperation,
  QueryContext,
  ContractAddress,
  UserAddress,
  ShieldedCoinInfo,
  QualifiedShieldedCoinInfo,
  ZswapCoinPublicKey,
  MerkleTreePath
} from '@midnight-ntwrk/ledger';

/**
 * Witness for initialize circuit
 */
export async function initializeWitness(): Promise<ContractOperation> {
  return {
    kind: 'initialize',
    arguments: []
  };
}

/**
 * Witness for mintShielded circuit
 * 
 * @param domainSep - Domain separator for token type
 * @param value - Amount to mint (bigint for Uint<64>)
 * @param nonce - Unique nonce for this mint
 */
export async function mintShieldedWitness(
  domainSep: Uint8Array,
  value: bigint,
  nonce: Uint8Array
): Promise<ContractOperation> {
  return {
    kind: 'mintShielded',
    arguments: [domainSep, value, nonce]
  };
}

/**
 * Witness for mintAndSend atomic operation
 * 
 * This is the recommended pattern for minting and immediately sending
 * as it avoids the Merkle tree timing constraint.
 * 
 * @param domainSep - Domain separator
 * @param mintValue - Amount to mint
 * @param mintNonce - Nonce for minting
 * @param publicKey - Recipient's shielded public key
 * @param sendValue - Amount to send
 */
export async function mintAndSendWitness(
  domainSep: Uint8Array,
  mintValue: bigint,
  mintNonce: Uint8Array,
  publicKey: ZswapCoinPublicKey,
  sendValue: bigint
): Promise<ContractOperation> {
  return {
    kind: 'mintAndSend',
    arguments: [domainSep, mintValue, mintNonce, publicKey, sendValue]
  };
}

/**
 * Witness for sendShieldedTokens circuit
 * 
 * CRITICAL: The input coin must have a valid Merkle tree path.
 * Freshly minted coins cannot be spent in the same transaction.
 * 
 * @param input - Qualified coin info with Merkle tree path
 * @param publicKey - Recipient's shielded public key
 * @param value - Amount to send
 */
export async function sendShieldedWitness(
  input: QualifiedShieldedCoinInfo,
  publicKey: ZswapCoinPublicKey,
  value: bigint
): Promise<ContractOperation> {
  return {
    kind: 'sendShieldedTokens',
    arguments: [input, publicKey, value]
  };
}

/**
 * Witness for receiveShieldedTokens circuit
 * 
 * @param coin - Shielded coin info being received
 */
export async function receiveShieldedWitness(
  coin: ShieldedCoinInfo
): Promise<ContractOperation> {
  return {
    kind: 'receiveShieldedTokens',
    arguments: [coin]
  };
}

/**
 * Witness for burnShielded circuit
 * 
 * Burns tokens by sending to the shielded burn address.
 * This is irreversible - tokens are permanently removed from circulation.
 * 
 * @param input - Qualified coin info to burn
 */
export async function burnShieldedWitness(
  input: QualifiedShieldedCoinInfo
): Promise<ContractOperation> {
  return {
    kind: 'burnShielded',
    arguments: [input]
  };
}

/**
 * Witness for batchSend circuit
 * 
 * Send to multiple recipients in a single transaction.
 * Efficient for airdrops, payroll, or distributions.
 * 
 * @param input - Coin to spend
 * @param recipients - Array of [publicKey, amount] pairs
 */
export async function batchSendWitness(
  input: QualifiedShieldedCoinInfo,
  recipients: Array<[ZswapCoinPublicKey, bigint]>
): Promise<ContractOperation> {
  return {
    kind: 'batchSend',
    arguments: [input, recipients]
  };
}

// ============================================================================
// Query Functions
// ============================================================================

/**
 * Query total minted tokens
 */
export async function getTotalMinted(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getTotalMinted',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

/**
 * Query total burned tokens
 */
export async function getTotalBurned(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getTotalBurned',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

/**
 * Query pending coins count
 * 
 * Pending coins are those awaiting Merkle tree commitment.
 * They cannot be spent until committed.
 */
export async function getPendingCoinsCount(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getPendingCoinsCount',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

/**
 * Query circulating supply
 * 
 * Circulating supply = totalMinted - totalBurned
 */
export async function getCirculatingSupply(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getCirculatingSupply',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a qualified shielded coin info from a coin and Merkle path
 * 
 * This is essential for spending shielded tokens - you need the Merkle
 * tree path to prove the coin exists in the tree.
 * 
 * @param coin - The shielded coin
 * @param merklePath - Merkle tree path proving coin inclusion
 * @param mtIndex - Index in the Merkle tree
 */
export function createQualifiedCoinInfo(
  coin: ShieldedCoinInfo,
  merklePath: MerkleTreePath,
  mtIndex: bigint
): QualifiedShieldedCoinInfo {
  return {
    nonce: coin.nonce,
    color: coin.color,
    value: coin.value,
    mt_index: mtIndex
  };
}

/**
 * Generate a unique nonce for minting
 * 
 * Nonces must be unique to prevent coin commitment collisions.
 * This helper creates a nonce from timestamp + randomness.
 */
export function generateNonce(): Uint8Array {
  const timestamp = BigInt(Date.now());
  const random = crypto.getRandomValues(new Uint8Array(24));
  
  // Combine timestamp (8 bytes) + random (24 bytes) = 32 bytes
  const timestampBytes = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    timestampBytes[i] = Number((timestamp >> BigInt(i * 8)) & BigInt(0xff));
  }
  
  const nonce = new Uint8Array(32);
  nonce.set(timestampBytes, 0);
  nonce.set(random, 8);
  
  return nonce;
}

/**
 * Calculate change from a shielded send
 * 
 * When sending shielded tokens, if the input coin value is greater
 * than the send amount, the difference is returned as a change coin.
 * 
 * @param inputValue - Input coin value
 * @param sendValue - Amount being sent
 * @returns Change amount (inputValue - sendValue)
 */
export function calculateChange(inputValue: bigint, sendValue: bigint): bigint {
  if (inputValue < sendValue) {
    throw new Error('Insufficient funds');
  }
  return inputValue - sendValue;
}
