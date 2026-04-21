/**
 * Unshielded Token Contract - TypeScript Witness Implementation
 * 
 * This file provides TypeScript implementations for the Compact contract circuits.
 * Witnesses are the TypeScript counterparts to Compact circuits, enabling DApps
 * to interact with the smart contract.
 */

import {
  ContractReferenceLocations,
  ContractOperation,
  LedgerState,
  QueryContext,
  UserAddress,
  ContractAddress
} from '@midnight-ntwrk/ledger';

// Import the generated contract types (after compilation)
// These will be available after running: compact compile
import type { UnshieldedTokenContract } from './managed/unshielded-token/contract';

/**
 * Witness for the initialize circuit
 * Called once during contract deployment
 */
export async function initializeWitness(): Promise<ContractOperation> {
  return {
    kind: 'initialize',
    arguments: []
  };
}

/**
 * Witness for the mint circuit
 * @param amount - Number of tokens to mint (as bigint for Uint<64>)
 */
export async function mintWitness(amount: bigint): Promise<ContractOperation> {
  return {
    kind: 'mint',
    arguments: [amount]
  };
}

/**
 * Witness for the sendTokens circuit
 * @param recipient - User address to receive tokens
 * @param amount - Number of tokens to send
 */
export async function sendTokensWitness(
  recipient: UserAddress,
  amount: bigint
): Promise<ContractOperation> {
  return {
    kind: 'sendTokens',
    arguments: [recipient, amount]
  };
}

/**
 * Witness for the receiveTokens circuit
 * @param amount - Number of tokens to receive
 */
export async function receiveTokensWitness(amount: bigint): Promise<ContractOperation> {
  return {
    kind: 'receiveTokens',
    arguments: [amount]
  };
}

/**
 * Witness for the burn circuit
 * @param amount - Number of tokens to burn
 */
export async function burnWitness(amount: bigint): Promise<ContractOperation> {
  return {
    kind: 'burn',
    arguments: [amount]
  };
}

/**
 * Query the total supply from contract state
 * @param contractAddress - The deployed contract address
 * @param queryContext - Query context for ledger access
 */
export async function getTotalSupply(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getTotalSupply',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

/**
 * Query the contract balance from contract state
 * @param contractAddress - The deployed contract address
 * @param queryContext - Query context for ledger access
 */
export async function getContractBalance(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<bigint> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getContractBalance',
    arguments: []
  });
  
  return results.returnValues[0] as bigint;
}

/**
 * Query the token color from contract state
 * @param contractAddress - The deployed contract address
 * @param queryContext - Query context for ledger access
 */
export async function getTokenColor(
  contractAddress: ContractAddress,
  queryContext: QueryContext
): Promise<Uint8Array> {
  const results = await queryContext.queryLedgerState({
    contractAddress,
    operation: 'getTokenColor',
    arguments: []
  });
  
  return results.returnValues[0] as Uint8Array;
}
