/**
 * Unshielded Token DApp - Main React Application
 * 
 * This React frontend demonstrates:
 * - Wallet connection using Midnight DApp Connector
 * - Minting unshielded tokens
 * - Sending tokens to users
 * - Receiving tokens
 * - Displaying balances
 */

import React, { useState, useEffect } from 'react';
import { 
  connectWallet, 
  ConnectedAPI,
  WalletConnectedAPI 
} from '@midnight-ntwrk/dapp-connector-api';

// Contract address (update after deployment)
const CONTRACT_ADDRESS = '0x...';

interface TokenState {
  totalSupply: bigint;
  contractBalance: bigint;
  userBalance: bigint;
  tokenColor: string;
}

export const UnshieldedTokenDApp: React.FC = () => {
  // Wallet state
  const [wallet, setWallet] = useState<WalletConnectedAPI | null>(null);
  const [userAddress, setUserAddress] = useState<string>('');
  const [isConnected, setIsConnected] = useState(false);
  
  // Token state
  const [tokenState, setTokenState] = useState<TokenState>({
    totalSupply: 0n,
    contractBalance: 0n,
    userBalance: 0n,
    tokenColor: ''
  });
  
  // Form state
  const [mintAmount, setMintAmount] = useState<string>('1000');
  const [sendAmount, setSendAmount] = useState<string>('100');
  const [recipientAddress, setRecipientAddress] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>('');

  // Connect to Midnight wallet
  const connectWalletHandler = async () => {
    try {
      setLoading(true);
      setStatus('Connecting to wallet...');
      
      const connected = await connectWallet({
        network: 'preprod' // or 'mainnet' for production
      });
      
      setWallet(connected);
      setIsConnected(true);
      
      // Get user address
      const accounts = await connected.getAccounts();
      setUserAddress(accounts[0].address);
      
      setStatus('Wallet connected!');
    } catch (error) {
      console.error('Wallet connection failed:', error);
      setStatus('Failed to connect wallet');
    } finally {
      setLoading(false);
    }
  };

  // Fetch token data from contract
  const fetchTokenData = async () => {
    if (!wallet) return;
    
    try {
      // Query contract state
      const totalSupply = await wallet.queryContract({
        contractAddress: CONTRACT_ADDRESS,
        operation: 'getTotalSupply',
        arguments: []
      });
      
      const contractBalance = await wallet.queryContract({
        contractAddress: CONTRACT_ADDRESS,
        operation: 'getContractBalance',
        arguments: []
      });
      
      const tokenColor = await wallet.queryContract({
        contractAddress: CONTRACT_ADDRESS,
        operation: 'getTokenColor',
        arguments: []
      });
      
      setTokenState({
        totalSupply: totalSupply as bigint,
        contractBalance: contractBalance as bigint,
        userBalance: 0n, // Query user balance separately
        tokenColor: Buffer.from(tokenColor as Uint8Array).toString('hex')
      });
    } catch (error) {
      console.error('Failed to fetch token data:', error);
    }
  };

  // Mint tokens
  const handleMint = async () => {
    if (!wallet) return;
    
    try {
      setLoading(true);
      setStatus('Minting tokens...');
      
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
      
      setStatus(`Successfully minted ${amount} tokens!`);
      await fetchTokenData();
    } catch (error) {
      console.error('Mint failed:', error);
      setStatus('Mint failed: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // Send tokens
  const handleSend = async () => {
    if (!wallet) return;
    
    try {
      setLoading(true);
      setStatus('Sending tokens...');
      
      const amount = BigInt(sendAmount);
      
      await wallet.executeContract({
        contractAddress: CONTRACT_ADDRESS,
        operation: 'sendTokens',
        arguments: [recipientAddress, amount],
        witness: {
          kind: 'sendTokens',
          arguments: [recipientAddress, amount]
        }
      });
      
      setStatus(`Successfully sent ${amount} tokens!`);
      await fetchTokenData();
    } catch (error) {
      console.error('Send failed:', error);
      setStatus('Send failed: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // Receive tokens
  const handleReceive = async () => {
    if (!wallet) return;
    
    try {
      setLoading(true);
      setStatus('Receiving tokens...');
      
      const amount = BigInt(mintAmount);
      
      await wallet.executeContract({
        contractAddress: CONTRACT_ADDRESS,
        operation: 'receiveTokens',
        arguments: [amount],
        witness: {
          kind: 'receiveTokens',
          arguments: [amount]
        }
      });
      
      setStatus(`Successfully received ${amount} tokens!`);
      await fetchTokenData();
    } catch (error) {
      console.error('Receive failed:', error);
      setStatus('Receive failed: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-refresh data when wallet connects
  useEffect(() => {
    if (wallet) {
      fetchTokenData();
    }
  }, [wallet]);

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>🌙 Unshielded Token DApp</h1>
      <p>Tutorial: Building on Midnight Network</p>
      
      {/* Wallet Connection */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f0f0f0', borderRadius: '8px' }}>
        <h2>Wallet</h2>
        {!isConnected ? (
          <button 
            onClick={connectWalletHandler} 
            disabled={loading}
            style={{ padding: '10px 20px', background: '#0066cc', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
          >
            Connect Wallet
          </button>
        ) : (
          <div>
            <p><strong>Connected:</strong> {userAddress.slice(0, 20)}...</p>
            <button 
              onClick={() => { setIsConnected(false); setWallet(null); }}
              style={{ padding: '5px 10px', background: '#cc0000', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      {/* Token Info */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f0f0f0', borderRadius: '8px' }}>
        <h2>Token Information</h2>
        <p><strong>Total Supply:</strong> {tokenState.totalSupply.toString()}</p>
        <p><strong>Contract Balance:</strong> {tokenState.contractBalance.toString()}</p>
        <p><strong>Token Color:</strong> {tokenState.tokenColor}</p>
      </div>

      {/* Mint Section */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#e8f5e9', borderRadius: '8px' }}>
        <h2>Mint Tokens</h2>
        <input
          type="number"
          value={mintAmount}
          onChange={(e) => setMintAmount(e.target.value)}
          placeholder="Amount to mint"
          style={{ padding: '8px', marginRight: '10px', width: '200px' }}
        />
        <button 
          onClick={handleMint} 
          disabled={loading || !isConnected}
          style={{ padding: '8px 16px', background: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Mint
        </button>
      </div>

      {/* Send Section */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#fff3e0', borderRadius: '8px' }}>
        <h2>Send Tokens</h2>
        <input
          type="text"
          value={recipientAddress}
          onChange={(e) => setRecipientAddress(e.target.value)}
          placeholder="Recipient address"
          style={{ padding: '8px', marginRight: '10px', width: '300px', marginBottom: '10px', display: 'block' }}
        />
        <input
          type="number"
          value={sendAmount}
          onChange={(e) => setSendAmount(e.target.value)}
          placeholder="Amount to send"
          style={{ padding: '8px', marginRight: '10px', width: '200px' }}
        />
        <button 
          onClick={handleSend} 
          disabled={loading || !isConnected}
          style={{ padding: '8px 16px', background: '#ff9800', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Send
        </button>
      </div>

      {/* Receive Section */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#e3f2fd', borderRadius: '8px' }}>
        <h2>Receive Tokens</h2>
        <input
          type="number"
          value={mintAmount}
          onChange={(e) => setMintAmount(e.target.value)}
          placeholder="Amount to receive"
          style={{ padding: '8px', marginRight: '10px', width: '200px' }}
        />
        <button 
          onClick={handleReceive} 
          disabled={loading || !isConnected}
          style={{ padding: '8px 16px', background: '#2196f3', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Receive
        </button>
      </div>

      {/* Status */}
      {status && (
        <div style={{ padding: '15px', background: loading ? '#fff9c4' : '#c8e6c9', borderRadius: '8px', marginTop: '20px' }}>
          <strong>Status:</strong> {status}
        </div>
      )}
    </div>
  );
};

export default UnshieldedTokenDApp;
