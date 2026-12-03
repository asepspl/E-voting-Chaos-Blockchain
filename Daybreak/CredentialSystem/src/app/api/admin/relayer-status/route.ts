import { NextResponse } from 'next/server';
import { JsonRpcProvider, Wallet, formatEther } from 'ethers';
import { decryptData } from '@/utils/cryptoUtils';
import fs from 'fs';
import path from 'path';

async function readPrivateKeyFromEnv(): Promise<string | undefined> {
  const dbKey = process.env.DB_ENCRYPTION_KEY;
  const decryptIfEncrypted = async (val: string | undefined): Promise<string | undefined> => {
    if (!val) return val;
    if (val.startsWith('ENC:')) {
      if (!dbKey) {
        throw new Error('[FATAL] DB_ENCRYPTION_KEY tidak dikonfigurasi di .env untuk dekripsi private key.');
      }
      return await decryptData(val.substring(4), dbKey);
    }
    return val;
  };

  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return await decryptIfEncrypted(process.env.BOOTH_RELAYER_PRIVATE_KEY);
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const eqIdx = trimmed.indexOf('=');
      const key = trimmed.substring(0, eqIdx).trim();
      if (key !== 'BOOTH_RELAYER_PRIVATE_KEY' && key !== 'ADMIN_PRIVATE_KEY') continue;
      let val = trimmed.substring(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      if (val) return await decryptIfEncrypted(val);
    }
  } catch {}
  return await decryptIfEncrypted(process.env.BOOTH_RELAYER_PRIVATE_KEY);
}

export async function GET() {
  try {
    const privateKey = await readPrivateKeyFromEnv();

    if (!privateKey) {
      return NextResponse.json({
        success: false,
        message: 'BOOTH_RELAYER_PRIVATE_KEY tidak ditemukan di .env',
      }, { status: 500 });
    }

    // Derive wallet address from private key
    let wallet: Wallet;
    try {
      wallet = new Wallet(privateKey);
    } catch (err: any) {
      return NextResponse.json({
        success: false,
        message: `Private key tidak valid: ${err.message}`,
      }, { status: 500 });
    }

    const relayerAddress = wallet.address;

    // Get balance from blockchain
    const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL_TESTNET
      || process.env.NEXT_PUBLIC_RPC_URL
      || 'https://testnet-rpc.monad.xyz';

    let balanceWei = 0n;
    let balanceMon = '0';
    let networkError: string | null = null;

    try {
      const provider = new JsonRpcProvider(rpcUrl);
      balanceWei = await provider.getBalance(relayerAddress);
      balanceMon = formatEther(balanceWei);
    } catch (err: any) {
      networkError = err.message;
    }

    // Minimum recommended balance: gasLimit(600_000) × maxFeePerGas(200 Gwei) = 0.12 MON
    // Add 2× safety margin → recommend at least 0.25 MON
    const RECOMMENDED_MIN_MON = 0.25;
    const currentMon = parseFloat(balanceMon);
    const isEnough = currentMon >= RECOMMENDED_MIN_MON;

    return NextResponse.json({
      success: true,
      relayerAddress,
      balance: {
        wei: balanceWei.toString(),
        mon: parseFloat(balanceMon).toFixed(6),
        isEnough,
        recommendedMinMon: RECOMMENDED_MIN_MON,
        shortfallMon: isEnough ? 0 : parseFloat((RECOMMENDED_MIN_MON - currentMon).toFixed(6)),
      },
      networkError,
      keySource: '.env file (BOOTH_RELAYER_PRIVATE_KEY)',
      rpcUrl,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
