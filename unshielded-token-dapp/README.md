# Building an Unshielded Token dApp with UI on Midnight Network

**Tutorial Level:** Beginner to Intermediate  
**Estimated Time:** 45-60 minutes  
**Reward Tier:** $300-$500 (Tier 1 - Light)

---

## Introduction

Welcome to this comprehensive tutorial on building an unshielded token dApp on Midnight Network! In this guide, you'll learn how to create a complete decentralized application that handles transparent (non-private) token operations with a user-friendly React frontend.

### What You'll Build

By the end of this tutorial, you'll have:

- ✅ A **Compact smart contract** that handles unshielded token operations
- ✅ **TypeScript integration** for contract interaction
- ✅ A **React frontend** with wallet connection and token management UI
- ✅ Understanding of **when to use unshielded vs shielded tokens**

### What Are Unshielded Tokens?

Midnight Network supports two types of tokens:

**Unshielded Tokens (Transparent):**
- Balances and transactions are visible on-chain
- Lower computational cost (no ZK proofs for privacy)
- Ideal for: public tokens, governance tokens, non-sensitive transfers
- Functions: `mintUnshieldedToken()`, `sendUnshielded()`, `receiveUnshielded()`

**Shielded Tokens (Private):**
- Balances and transactions are encrypted
- Higher privacy but more computationally expensive
- Ideal for: sensitive financial data, private transfers
- Functions: `mintShieldedToken()`, `sendShielded()`, `receiveShielded()`

This tutorial focuses on **unshielded tokens** as a simpler entry point into Midnight development.

---

## Prerequisites

Before you begin, ensure you have:

1. **Node.js v22+** - [Download](https://nodejs.org/)
2. **Docker Desktop** - [Download](https://www.docker.com/)
3. **Compact Toolchain** - Follow [Midnight Installation Guide](https://docs.midnight.network/getting-started/installation)
4. **Lace Wallet (Midnight Preview)** - [Download](https://lace.io/)
5. **Basic knowledge** of React and TypeScript

---

## Step 1: Project Setup

### Clone the Starter Repository

```bash
git clone https://github.com/midnightntwrk/example-unshielded-token.git
cd example-unshielded-token
```

### Install Dependencies

```bash
yarn install
```

This installs:
- `@midnight-ntwrk/compact-runtime` - Compact runtime library
- `@midnight-ntwrk/dapp-connector-api` - Wallet connection API
- `@midnight-ntwrk/ledger` - Ledger interaction types
- `react` and `react-dom` - Frontend framework

---

## Step 2: Understanding the Compact Contract

Let's examine the core smart contract: `contracts/unshielded-token.compact`

### Contract Structure

```compact
pragma language_version >= 0.22;

import CompactStandardLibrary;

// Public state variables
export ledger totalSupply: Uint<128>;
export ledger contractBalance: Uint<128>;
export ledger tokenColor: Bytes<32>;
```

**Key Concepts:**

- `pragma language_version` - Specifies Compact version compatibility
- `import CompactStandardLibrary` - Access to built-in functions
- `export ledger` - Defines on-chain state (public and persistent)
- `Uint<128>` - 128-bit unsigned integer for token amounts
- `Bytes<32>` - 32-byte array for token color (unique identifier)

### Initialization Circuit

```compact
export circuit initialize(): [] {
    tokenColor = tokenType(
        disclose(pad(32, "unshielded-tutorial-token")),
        disclose(kernel.self())
    );
    totalSupply = 0;
    contractBalance = 0;
}
```

This circuit runs **once** during deployment:
- Creates a unique token color using the contract address
- Initializes supply and balance to zero
- `kernel.self()` refers to the contract's own address

### Minting Circuit

```compact
export circuit mint(amount: Uint<64>): Bytes<32> {
    const mintedColor = mintUnshieldedToken(
        disclose(pad(32, "unshielded-tutorial-token")),
        disclose(amount),
        left<ContractAddress, UserAddress>(kernel.self())
    );
    
    totalSupply = totalSupply + (amount as Uint<128>);
    contractBalance = contractBalance + (amount as Uint<128>);
    
    return mintedColor;
}
```

**How Minting Works:**

1. `mintUnshieldedToken()` - Built-in function to create new tokens
2. First parameter: Domain separator (prevents replay attacks)
3. Second parameter: Amount to mint
4. Third parameter: Recipient (contract itself in this case)
5. Updates `totalSupply` and `contractBalance` state variables
6. Returns the transaction hash

### Sending Tokens

```compact
export circuit send(recipient: UserAddress, amount: Uint<64>): [] {
    assert(contractBalance >= (amount as Uint<128>), "Insufficient contract balance");
    
    sendUnshielded(
        disclose(tokenColor),
        disclose(amount) as Uint<128>,
        right<ContractAddress, UserAddress>(disclose(recipient))
    );
    
    contractBalance = contractBalance - (amount as Uint<128>);
}
```

**Key Points:**

- `assert()` - Validates contract has sufficient balance
- `sendUnshielded()` - Transfers tokens to recipient
- `tokenColor` - Identifies which token type to send
- `right<ContractAddress, UserAddress>` - Type coercion for recipient

### Receiving Tokens

```compact
export circuit receive(amount: Uint<128>): [] {
    receiveUnshielded(disclose(tokenColor), disclose(amount));
    contractBalance = contractBalance + amount;
}
```

Simple circuit to accept incoming token transfers.

---

## Step 3: TypeScript Integration

The TypeScript witness layer bridges your React frontend with the Compact contract.

### Witness Functions

```typescript
// src/witness.ts

export async function mintWitness(amount: bigint): Promise<ContractOperation> {
  return {
    kind: 'mint',
    arguments: [amount]
  };
}

export async function sendWitness(
  recipient: UserAddress,
  amount: bigint
): Promise<ContractOperation> {
  return {
    kind: 'send',
    arguments: [recipient, amount]
  };
}
```

**What are Witnesses?**

Witnesses are TypeScript implementations that:
- Prepare circuit arguments
- Generate necessary proofs
- Submit transactions to the network

### Query Functions

```typescript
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
```

Query functions read contract state without modifying it.

---

## Step 4: Building the React Frontend

### Wallet Connection

```typescript
// src/App.tsx
const connectWalletHandler = async () => {
  const connected = await connectWallet({
    network: 'preprod'
  });
  
  setWallet(connected);
  setIsConnected(true);
  
  const accounts = await connected.getAccounts();
  setUserAddress(accounts[0].address);
};
```

**Key Steps:**

1. `connectWallet()` - Opens wallet connection dialog
2. Specify network (`preprod` for testing, `mainnet` for production)
3. Get user's account address
4. Store wallet instance for subsequent operations

### Minting Tokens from UI

```typescript
const handleMint = async () => {
  const amount = BigInt(mintAmount);
  
  await wallet.executeContract({
    contractAddress: CONTRACT_ADDRESS,
    operation: 'mint',
    arguments: [amount],
    witness: {
      kind: 'mint',
      arguments: [amount]
    }
  });
};
```

**Flow:**

1. Convert user input to `BigInt`
2. Call `executeContract()` with operation name and arguments
3. Provide witness for proof generation
4. Wallet signs and submits transaction

### Displaying Token Information

```typescript
const fetchTokenData = async () => {
  const totalSupply = await wallet.queryContract({
    contractAddress: CONTRACT_ADDRESS,
    operation: 'getTotalSupply',
    arguments: []
  });
  
  setTokenState({
    totalSupply: totalSupply as bigint,
    // ... other state
  });
};
```

Query contract state and update React component state.

---

## Step 5: Compile and Deploy

### Compile the Contract

```bash
cd contracts
compact compile unshielded-token.compact managed/unshielded-token
```

**Compilation Output:**

```
Compiling 1 circuits:
  circuit "initialize" (k=6, rows=32)
  circuit "mint" (k=7, rows=45)
  circuit "send" (k=7, rows=52)
  circuit "receive" (k=6, rows=28)
```

Generated artifacts:
- `contract/` - TypeScript API and JavaScript implementation
- `keys/` - Proving and verifying keys
- `zkir/` - Zero-Knowledge Intermediate Representation

### Start the Proof Server

```bash
docker run -p 6300:6300 midnightntwrk/proof-server:7.0.0 -- midnight-proof-server -v
```

Keep this running in a separate terminal!

### Deploy to Preprod

```bash
cd ..
yarn test:local
```

Or deploy manually using the CLI:

```bash
npx midnight-cli deploy \
  --contract contracts/managed/unshielded-token \
  --network preprod
```

**Save the contract address!** You'll need it for the frontend.

---

## Step 6: Run the Frontend

### Update Contract Address

Edit `src/App.tsx`:

```typescript
const CONTRACT_ADDRESS = '0x...'; // Your deployed contract address
```

### Start Development Server

```bash
yarn dev
```

Open `http://localhost:5173` in your browser.

### Test the dApp

1. **Connect Wallet** - Click "Connect Wallet" and approve in Lace
2. **Mint Tokens** - Enter amount and click "Mint"
3. **Send Tokens** - Enter recipient address and amount
4. **Receive Tokens** - Accept incoming transfers
5. **View Balances** - Monitor total supply and contract balance

---

## When to Use Unshielded vs Shielded Tokens

### Choose Unshielded When:

✅ **Transparency is required**
- Governance tokens (voting power should be visible)
- Public reward tokens
- Audit-friendly financial instruments

✅ **Cost is a concern**
- Unshielded operations are ~10x cheaper
- No ZK proof generation overhead

✅ **Simplicity matters**
- Easier to debug and test
- Simpler integration with traditional systems

### Choose Shielded When:

✅ **Privacy is essential**
- Personal financial transactions
- Confidential business logic
- Sensitive data protection

✅ **Regulatory compliance**
- GDPR requirements
- Data minimization principles

---

## Common Pitfalls and Solutions

### 1. "Insufficient contract balance" Error

**Problem:** Trying to send more tokens than the contract holds.

**Solution:** Always mint before sending, or check balance first:

```typescript
const balance = await getContractBalance(CONTRACT_ADDRESS, queryContext);
if (balance < sendAmount) {
  await handleMint(); // Mint more tokens first
}
```

### 2. Token Color Mismatch

**Problem:** Receiving tokens with wrong token color.

**Solution:** Ensure domain separator matches exactly:

```compact
// Must be identical in mint and receive
const domain = pad(32, "unshielded-tutorial-token");
```

### 3. Wallet Connection Timeout

**Problem:** Wallet doesn't respond.

**Solution:** 
- Ensure Lace Midnight Preview is installed and unlocked
- Check network matches (preprod vs mainnet)
- Refresh the page and try again

---

## Testing the Contract

### Unit Tests

```typescript
// test/unshielded-token.test.ts
import { describe, it, expect } from 'vitest';

describe('Unshielded Token', () => {
  it('should mint tokens', async () => {
    const amount = 1000n;
    await mintWitness(amount);
    
    const supply = await getTotalSupply(contractAddress, queryContext);
    expect(supply).toBe(amount);
  });

  it('should send tokens to user', async () => {
    const recipient = sampleUserAddress();
    const amount = 100n;
    
    await sendWitness(recipient, amount);
    
    // Verify balance decreased
    const balance = await getContractBalance(contractAddress, queryContext);
    expect(balance).toBe(900n);
  });
});
```

### Run Tests

```bash
yarn test:local
```

---

## Next Steps

Congratulations! You've built a complete unshielded token dApp on Midnight Network. Here's where to go next:

### Advanced Topics

1. **Shielded Tokens** - Learn privacy-preserving token operations
2. **Token Swaps** - Build a DEX for token exchanges
3. **NFTs** - Create non-fungible tokens on Midnight
4. **Governance** - Implement voting mechanisms

### Resources

- [Midnight Documentation](https://docs.midnight.network/)
- [Compact Language Reference](https://docs.midnight.network/compact)
- [Developer Forum](https://forum.midnight.network/)
- [Discord Community](https://discord.com/invite/midnightnetwork)

### Share Your Work

Published this tutorial on Dev.to? Share it with the community:

- Tag `@midnightntwrk` on X/Twitter
- Use hashtag `#MidnightforDevs`
- Post in Discord #showcase channel

---

## FAQ: Frequently Asked Questions

### Q: Can I use this contract on mainnet?

**A:** Yes! The contract is network-agnostic. Simply change the network parameter in your frontend from `preprod` to `mainnet` and deploy to the main network. Ensure you have real NIGHT tokens for gas fees.

### Q: What's the minimum token amount I can mint?

**A:** The minimum is 1 token (1n in BigInt). However, consider gas costs - minting very small amounts may not be economical.

### Q: How do I add a token to Lace wallet?

**A:** Currently, custom tokens require manual tracking. Future versions of Lace will support automatic token discovery. For now, track balances through your DApp.

### Q: Can I modify the token after deployment?

**A:** The token color is immutable after initialization. However, you can add new functions to the contract through an upgrade mechanism (requires careful design).

### Q: What happens if I send tokens to the wrong address?

**A:** Transactions are irreversible. Always verify the recipient address before sending. Consider implementing a confirmation dialog in your UI.

### Q: How do I handle decimals (e.g., 1.5 tokens)?

**A:** Midnight tokens use integer amounts. For decimals, use a multiplier convention (e.g., 1.5 tokens = 150 with 2 decimal places). Document this clearly for users.

---

## Troubleshooting Guide

### Compilation Errors

**Error:** `language_version mismatch`

**Solution:** Ensure your Compact compiler version matches the pragma:
```compact
pragma language_version >= 0.22;
```

**Error:** `disclose() required`

**Solution:** Private values must be disclosed before assignment to public state:
```compact
// Wrong
totalSupply = amount;

// Correct
totalSupply = disclose(amount);
```

### Runtime Errors

**Error:** `Insufficient contract balance`

**Solution:** Mint tokens before sending:
```typescript
const balance = await getContractBalance();
if (balance < sendAmount) {
  await handleMint();
}
```

**Error:** `Wallet connection timeout`

**Solution:** 
1. Ensure Lace is unlocked
2. Check network matches (preprod/mainnet)
3. Refresh and retry

### Frontend Issues

**Error:** `Contract not found at address`

**Solution:** Verify the contract address in `App.tsx` matches your deployed contract.

**Error:** `Transaction pending forever`

**Solution:** Check the transaction on a block explorer. It may have failed silently. Resubmit with higher gas if needed.

---

## Performance Optimization

### Gas Optimization Tips

1. **Batch operations** - Combine multiple sends in one transaction
2. **Minimize state updates** - Only update state when necessary
3. **Use unshielded for public data** - Lower cost than shielded
4. **Avoid unnecessary mints** - Mint larger amounts less frequently

### Frontend Performance

1. **Lazy loading** - Load contract data on-demand
2. **Caching** - Cache token balances between transactions
3. **Debouncing** - Prevent rapid-fire transaction submissions
4. **Error boundaries** - Gracefully handle failures

---

## Security Considerations

### Smart Contract Security

1. **Access Control** - Add owner-only functions if needed
2. **Reentrancy Guards** - Prevent reentrant calls
3. **Overflow Protection** - Use safe math (built into Compact)
4. **Audit** - Get professional audit before mainnet deployment

### Frontend Security

1. **Input Validation** - Sanitize all user inputs
2. **HTTPS Only** - Never deploy over HTTP
3. **Wallet Permissions** - Request minimal permissions
4. **Phishing Protection** - Warn users about fake sites

---

## Conclusion

You've successfully learned:

✅ How to write Compact smart contracts for token operations  
✅ TypeScript integration for DApp development  
✅ React frontend patterns for Midnight  
✅ When to use unshielded vs shielded tokens  
✅ Complete deployment and testing workflow  
✅ Troubleshooting common issues  
✅ Security best practices  

The skills you've gained here form the foundation for building more complex privacy-preserving applications on Midnight Network. Whether you're building governance tokens, reward systems, or public utility tokens, the patterns in this tutorial will serve you well.

### Next Steps

1. **Deploy to Preprod** - Test your contract on the testnet
2. **Customize the UI** - Make it your own with branding
3. **Add Features** - Implement burning, staking, or voting
4. **Share Your Work** - Publish and earn bounty rewards!

Happy building! 🌙

---

**Author:** [Your Name]  
**Published:** [Date]  
**Tags:** #midnight #blockchain #web3 #react #typescript #compact #tutorial #defi
