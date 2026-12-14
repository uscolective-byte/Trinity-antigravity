/**
 * Tetrakis ($TTK) Official ERC-20 Smart Contract SDK
 * Trinity Sovereign Autonomous Architecture
 * Author: Basterix (Root Architect)
 */

import { Contract, ContractFactory } from 'ethers';
import artifact from './build/TetrakisToken.json' with { type: 'json' };

export const TETRAKIS_NAME = 'Tetrakis';
export const TETRAKIS_SYMBOL = 'TTK';
export const TETRAKIS_DECIMALS = 18;
export const TETRAKIS_TOTAL_SUPPLY = 1_000_000_000n * 10n ** 18n;
export const BASTERIX_WALLET = '0xeD9777Ea27f04BBC66b788F540214475EF877135';
export const BASTERIX_ALLOCATION = 1_000_000n * 10n ** 18n;
export const OFFICIAL_TREASURY = '0x4d308452a96D7dAbFd2f33d92677A3a2724f387e';
export const TREASURY_ALLOCATION = 999_000_000n * 10n ** 18n;

export const ABI = artifact.abi;
export const BYTECODE = artifact.bytecode;
export const DEPLOYED_BYTECODE = artifact.deployedBytecode;
export const RUNTIME_KECCAK256 = artifact.runtimeKeccak256 || '0xb921b6c2134080465edf73f991fc52e40dc63a5e56bcaa27e67d7e484c191c20';

export function getTetrakisContract(address, signerOrProvider) {
  return new Contract(address, ABI, signerOrProvider);
}

export function getTetrakisFactory(signer) {
  return new ContractFactory(ABI, BYTECODE, signer);
}

export default {
  name: TETRAKIS_NAME,
  symbol: TETRAKIS_SYMBOL,
  decimals: TETRAKIS_DECIMALS,
  totalSupply: TETRAKIS_TOTAL_SUPPLY,
  basterixWallet: BASTERIX_WALLET,
  basterixAllocation: BASTERIX_ALLOCATION,
  treasury: OFFICIAL_TREASURY,
  treasuryAllocation: TREASURY_ALLOCATION,
  abi: ABI,
  bytecode: BYTECODE,
  runtimeKeccak256: RUNTIME_KECCAK256,
  getContract: getTetrakisContract,
  getFactory: getTetrakisFactory
};
