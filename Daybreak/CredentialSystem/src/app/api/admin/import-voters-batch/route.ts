import { NextResponse } from 'next/server';
import { registerUsersBatch } from '@/lib/mockDb';
import { generateDeterministicPQCKeyPair } from '@/utils/cryptoUtils';
import fs from 'fs';
import path from 'path';

const LOG_FILE = path.join(process.cwd(), '.data', 'voters', 'import-logs.json');

export async function POST(request: Request) {
  try {
    const { voters, tpsId, fileName, totalCount, isLastBatch, saltMode } = await request.json();
    if (!voters || !tpsId || !fileName) {
      return NextResponse.json({ success: false, message: 'Data tidak lengkap.' }, { status: 400 });
    }

    const numericTpsId = parseInt(tpsId, 10);
    if (isNaN(numericTpsId)) {
      return NextResponse.json({ success: false, message: 'TPS ID tidak valid.' }, { status: 400 });
    }

    // Process voters batch
    const usersData = [];
    for (const voter of voters) {
      const activeSalt = voter.salt || voter.chaosSalt;
      if (!activeSalt) {
        throw new Error(`salt/chaosSalt wajib untuk setiap voter (voterLeaf: ${voter.voterLeaf?.slice(0,10)}...)`);
      }
      // Use pseudo NIK derived from voterLeaf
      const pseudoNik = voter.voterLeaf.slice(2, 18);
      // Generate PQC keys using pseudo NIK + per-voter salt
      const keys = await generateDeterministicPQCKeyPair(pseudoNik, voter.voterLeaf, activeSalt);

      // Tentukan saltMode voter:
      // - Jika whitelist menyertakan field 'saltMode' per voter → gunakan itu
      // - Jika whitelist menyertakan field 'mode' di level batch → gunakan itu (dari signedPayload.mode)
      // - Jika tidak ada → undefined (voter lama / backward compat)
      const voterSaltMode: 'STANDARD' | 'CHAOS' | 'TESTING' | undefined =
        voter.saltMode ?? saltMode ?? undefined;

      usersData.push({
        nik: pseudoNik,
        nama: `Voter #${numericTpsId}`,
        publicKey: keys.publicKey,
        registeredAt: Date.now(),
        authAddress: voter.authAddress,
        chaosSalt: activeSalt,
        saltMode: voterSaltMode,
        zkDid: voter.zkDid ?? null,   // VC dari RegistrySystem Authority
      });
    }

    // Save batch to database
    await registerUsersBatch(usersData);

    // If this is the last batch, save an entry to the import logs
    if (isLastBatch) {
      let logs: any[] = [];
      if (fs.existsSync(LOG_FILE)) {
        try {
          logs = JSON.parse(fs.readFileSync(LOG_FILE, 'utf-8'));
        } catch {}
      }

      logs.unshift({
        timestamp: Date.now(),
        tpsId: numericTpsId,
        voterCount: totalCount,
        fileName,
      });

      fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
      fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error in /api/admin/import-voters-batch:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
