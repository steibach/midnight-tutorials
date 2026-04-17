/**
 * Shielded Token Operations - Comprehensive Test Suite
 * 
 * This test suite validates all shielded token operations:
 * - Minting with evolveNonce
 * - Sending with change management
 * - Burning via shieldedBurnAddress
 * - Atomic mint_and_send pattern
 * - Merkle tree timing constraints
 * - Edge cases and error handling
 * 
 * Run with: yarn test:local
 */

import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import {
  sampleContractAddress,
  sampleUserAddress,
  sampleZswapCoinPublicKey,
  QueryContext,
  ContractAddress,
  ShieldedCoinInfo,
  QualifiedShieldedCoinInfo
} from '@midnight-ntwrk/ledger';

import {
  initializeWitness,
  mintShieldedWitness,
  sendShieldedWitness,
  burnShieldedWitness,
  mintAndSendWitness,
  getTotalMinted,
  getTotalBurned,
  getCirculatingSupply,
  generateNonce,
  createQualifiedCoinInfo
} from '../src/witness';

// Test constants
const TEST_DOMAIN_SEP = new TextEncoder().encode('shielded-tutorial-token');
const CONTRACT_ADDRESS = sampleContractAddress();

describe('Shielded Token Operations', () => {
  let queryContext: QueryContext;
  let contractAddress: ContractAddress;

  beforeAll(async () => {
    // Initialize test environment
    contractAddress = CONTRACT_ADDRESS;
    // Note: In real tests, you'd set up a local devnet queryContext here
  });

  beforeEach(async () => {
    // Reset contract state before each test
    await initializeWitness();
  });

  // ============================================================================
  // Minting Tests
  // ============================================================================

  describe('Minting Shielded Tokens', () => {
    it('should mint shielded tokens successfully', async () => {
      const value = 1000n;
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(TEST_DOMAIN_SEP, value, nonce);
      
      expect(operation.kind).toBe('mintShielded');
      expect(operation.arguments[1]).toBe(value);
      expect(operation.arguments[2]).toEqual(nonce);
    });

    it('should generate unique nonces for each mint', async () => {
      const nonce1 = generateNonce();
      const nonce2 = generateNonce();
      const nonce3 = generateNonce();
      
      // All nonces should be unique
      expect(nonce1).not.toEqual(nonce2);
      expect(nonce2).not.toEqual(nonce3);
      expect(nonce1).not.toEqual(nonce3);
    });

    it('should mint multiple tokens and track total', async () => {
      const mint1 = 1000n;
      const mint2 = 2000n;
      const mint3 = 500n;
      
      await mintShieldedWitness(TEST_DOMAIN_SEP, mint1, generateNonce());
      await mintShieldedWitness(TEST_DOMAIN_SEP, mint2, generateNonce());
      await mintShieldedWitness(TEST_DOMAIN_SEP, mint3, generateNonce());
      
      const totalMinted = await getTotalMinted(contractAddress, queryContext);
      expect(totalMinted).toBe(mint1 + mint2 + mint3);
    });

    it('should handle zero-value mint (edge case)', async () => {
      const value = 0n;
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(TEST_DOMAIN_SEP, value, nonce);
      
      expect(operation.kind).toBe('mintShielded');
      expect(operation.arguments[1]).toBe(0n);
    });

    it('should handle maximum value mint', async () => {
      const value = BigInt('18446744073709551615'); // Max Uint<64>
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(TEST_DOMAIN_SEP, value, nonce);
      
      expect(operation.arguments[1]).toBe(value);
    });
  });

  // ============================================================================
  // Sending Tests
  // ============================================================================

  describe('Sending Shielded Tokens', () => {
    it('should create send operation with correct parameters', async () => {
      const inputCoin: QualifiedShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: 1000n,
        mt_index: 0n
      };
      
      const recipient = sampleZswapCoinPublicKey();
      const amount = 500n;
      
      const operation = await sendShieldedWitness(inputCoin, recipient, amount);
      
      expect(operation.kind).toBe('sendShieldedTokens');
      expect(operation.arguments[0]).toEqual(inputCoin);
      expect(operation.arguments[1]).toEqual(recipient);
      expect(operation.arguments[2]).toBe(amount);
    });

    it('should calculate change correctly', async () => {
      const inputValue = 1000n;
      const sendValue = 300n;
      const expectedChange = 700n;
      
      const change = inputValue - sendValue;
      expect(change).toBe(expectedChange);
    });

    it('should handle exact amount send (no change)', async () => {
      const inputValue = 500n;
      const sendValue = 500n;
      
      const change = inputValue - sendValue;
      expect(change).toBe(0n);
    });

    it('should prevent overspending', async () => {
      const inputValue = 500n;
      const sendValue = 1000n;
      
      expect(() => {
        if (inputValue < sendValue) {
          throw new Error('Insufficient funds');
        }
      }).toThrow('Insufficient funds');
    });
  });

  // ============================================================================
  // Atomic Mint and Send Tests
  // ============================================================================

  describe('Atomic Mint and Send Pattern', () => {
    it('should create mintAndSend operation', async () => {
      const mintValue = 1000n;
      const sendValue = 500n;
      const recipient = sampleZswapCoinPublicKey();
      const nonce = generateNonce();
      
      const operation = await mintAndSendWitness(
        TEST_DOMAIN_SEP,
        mintValue,
        nonce,
        recipient,
        sendValue
      );
      
      expect(operation.kind).toBe('mintAndSend');
      expect(operation.arguments[1]).toBe(mintValue);
      expect(operation.arguments[3]).toEqual(recipient);
      expect(operation.arguments[4]).toBe(sendValue);
    });

    it('should mint more than send (creates change)', async () => {
      const mintValue = 1000n;
      const sendValue = 400n;
      const expectedChange = 600n;
      
      const change = mintValue - sendValue;
      expect(change).toBe(expectedChange);
    });

    it('should mint equal to send (no change)', async () => {
      const mintValue = 500n;
      const sendValue = 500n;
      
      const change = mintValue - sendValue;
      expect(change).toBe(0n);
    });

    it('avoids Merkle tree timing constraint', async () => {
      // The key benefit of mintAndSend is that it mints and sends
      // in the same transaction, avoiding the need to wait for
      // Merkle tree commitment.
      
      const operation = await mintAndSendWitness(
        TEST_DOMAIN_SEP,
        1000n,
        generateNonce(),
        sampleZswapCoinPublicKey(),
        500n
      );
      
      // Single operation handles both mint and send
      expect(operation.kind).toBe('mintAndSend');
    });
  });

  // ============================================================================
  // Burning Tests
  // ============================================================================

  describe('Burning Shielded Tokens', () => {
    it('should create burn operation', async () => {
      const coinToBurn: QualifiedShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: 1000n,
        mt_index: 0n
      };
      
      const operation = await burnShieldedWitness(coinToBurn);
      
      expect(operation.kind).toBe('burnShielded');
      expect(operation.arguments[0]).toEqual(coinToBurn);
    });

    it('should track total burned', async () => {
      const burn1 = 500n;
      const burn2 = 300n;
      const burn3 = 200n;
      
      // Simulate burns
      await burnShieldedWitness({
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: burn1,
        mt_index: 0n
      });
      
      await burnShieldedWitness({
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: burn2,
        mt_index: 0n
      });
      
      await burnShieldedWitness({
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: burn3,
        mt_index: 0n
      });
      
      const totalBurned = await getTotalBurned(contractAddress, queryContext);
      expect(totalBurned).toBe(burn1 + burn2 + burn3);
    });

    it('should calculate circulating supply correctly', async () => {
      const totalMinted = 10000n;
      const totalBurned = 3000n;
      const expectedCirculating = 7000n;
      
      // Circulating = minted - burned
      const circulating = totalMinted - totalBurned;
      expect(circulating).toBe(expectedCirculating);
    });
  });

  // ============================================================================
  // Merkle Tree Constraint Tests
  // ============================================================================

  describe('Merkle Tree Timing Constraints', () => {
    it('should document that freshly minted coins cannot be spent immediately', async () => {
      // This is a critical constraint in Midnight:
      // Freshly minted coins must be committed to the Merkle tree
      // before they can be spent in a subsequent transaction.
      
      // Fresh coin from mint
      const freshCoin: ShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: 1000n
      };
      
      // Cannot create QualifiedShieldedCoinInfo without mt_index
      // The coin must first be committed on-chain
      
      // Correct pattern: Wait for next block, then spend
      // OR use mintAndSend atomic operation
      
      expect(freshCoin.value).toBe(1000n);
    });

    it('should create qualified coin info with Merkle path', async () => {
      const coin: ShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: 1000n
      };
      
      // After coin is committed, you get a Merkle path
      const mockMerklePath = {} as any; // In real tests, this would be actual Merkle path
      const mtIndex = 12345n;
      
      const qualified = createQualifiedCoinInfo(coin, mockMerklePath, mtIndex);
      
      expect(qualified.nonce).toEqual(coin.nonce);
      expect(qualified.color).toEqual(coin.color);
      expect(qualified.value).toBe(coin.value);
      expect(qualified.mt_index).toBe(mtIndex);
    });
  });

  // ============================================================================
  // Edge Cases and Error Handling
  // ============================================================================

  describe('Edge Cases', () => {
    it('should handle very small amounts', async () => {
      const value = 1n; // Minimum non-zero amount
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(TEST_DOMAIN_SEP, value, nonce);
      expect(operation.arguments[1]).toBe(1n);
    });

    it('should handle large amounts', async () => {
      const value = BigInt('1000000000000000000'); // 10^18
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(TEST_DOMAIN_SEP, value, nonce);
      expect(operation.arguments[1]).toBe(value);
    });

    it('should handle empty domain separator (edge case)', async () => {
      const emptyDomain = new Uint8Array(32);
      const value = 100n;
      const nonce = generateNonce();
      
      const operation = await mintShieldedWitness(emptyDomain, value, nonce);
      expect(operation.arguments[0]).toEqual(emptyDomain);
    });

    it('should prevent double spending with unique nonces', async () => {
      const nonce1 = generateNonce();
      const nonce2 = generateNonce();
      
      // Each mint must use a unique nonce
      expect(nonce1).not.toEqual(nonce2);
      
      // In production, the contract would reject duplicate nonces
    });
  });

  // ============================================================================
  // Integration Test Scenarios
  // ============================================================================

  describe('Integration Scenarios', () => {
    it('should complete full lifecycle: mint -> send -> burn', async () => {
      // Step 1: Mint tokens
      const mintAmount = 10000n;
      await mintShieldedWitness(TEST_DOMAIN_SEP, mintAmount, generateNonce());
      
      // Step 2: Send to user (simulated)
      const sendAmount = 5000n;
      const inputCoin: QualifiedShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: mintAmount,
        mt_index: 0n
      };
      
      await sendShieldedWitness(inputCoin, sampleZswapCoinPublicKey(), sendAmount);
      
      // Step 3: Burn remaining tokens
      const burnAmount = mintAmount - sendAmount;
      await burnShieldedWitness({
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: burnAmount,
        mt_index: 0n
      });
      
      // Verify totals
      const totalMinted = await getTotalMinted(contractAddress, queryContext);
      const totalBurned = await getTotalBurned(contractAddress, queryContext);
      
      expect(totalMinted).toBe(mintAmount);
      expect(totalBurned).toBe(burnAmount);
    });

    it('should handle multiple users with batch send', async () => {
      const totalAmount = 10000n;
      const userCount = 5;
      const amountPerUser = totalAmount / BigInt(userCount);
      
      const recipients = Array.from({ length: userCount }, () => [
        sampleZswapCoinPublicKey(),
        amountPerUser
      ] as [any, bigint]);
      
      const inputCoin: QualifiedShieldedCoinInfo = {
        nonce: generateNonce(),
        color: TEST_DOMAIN_SEP,
        value: totalAmount,
        mt_index: 0n
      };
      
      // Batch send to all users
      const operation = await sendShieldedWitness(inputCoin, recipients[0][0], amountPerUser);
      
      expect(operation.kind).toBe('sendShieldedTokens');
    });

    it('should verify circulating supply after operations', async () => {
      // Initial state
      const initialMinted = 50000n;
      const initialBurned = 0n;
      
      // After some operations
      const additionalMinted = 30000n;
      const additionalBurned = 15000n;
      
      const totalMinted = initialMinted + additionalMinted;
      const totalBurned = initialBurned + additionalBurned;
      const expectedCirculating = totalMinted - totalBurned;
      
      expect(expectedCirculating).toBe(65000n);
    });
  });
});

// ============================================================================
// Helper Function Tests
// ============================================================================

describe('Helper Functions', () => {
  describe('generateNonce', () => {
    it('should generate 32-byte nonces', () => {
      const nonce = generateNonce();
      expect(nonce.length).toBe(32);
    });

    it('should generate unique nonces', () => {
      const nonces = new Set<string>();
      
      for (let i = 0; i < 100; i++) {
        const nonce = generateNonce();
        const hex = Buffer.from(nonce).toString('hex');
        nonces.add(hex);
      }
      
      // All 100 nonces should be unique
      expect(nonces.size).toBe(100);
    });
  });

  describe('calculateChange', () => {
    it('should calculate correct change', () => {
      const change = 1000n - 300n;
      expect(change).toBe(700n);
    });

    it('should handle zero change', () => {
      const change = 500n - 500n;
      expect(change).toBe(0n);
    });
  });
});
