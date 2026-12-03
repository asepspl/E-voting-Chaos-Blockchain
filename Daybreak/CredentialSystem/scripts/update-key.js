const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true,
});

const envPath = path.resolve(__dirname, '../.env');

// Read existing .env content for password & key name detection
let envContent = '';
if (fs.existsSync(envPath)) {
  envContent = fs.readFileSync(envPath, 'utf-8');
}

// Parse password if defined
const passwordMatch = envContent.match(/^CLI_ADMIN_PASSWORD=["']?([^"'\s#]+)["']?/m);
const requiredPassword = passwordMatch ? passwordMatch[1] : null;

// Determine target private key variable name
let keyVarName = 'RELAYER_PRIVATE_KEY';
if (envContent.includes('BOOTH_RELAYER_PRIVATE_KEY')) {
  keyVarName = 'BOOTH_RELAYER_PRIVATE_KEY';
} else if (envContent.includes('ADMIN_PRIVATE_KEY')) {
  keyVarName = 'ADMIN_PRIVATE_KEY';
}

console.log('==================================================');
console.log('         DAYBREAK PRIVATE KEY UPDATE CLI          ');
console.log('==================================================');

/**
 * Ask a question with masked (***) output.
 *
 * Key fix: Only intercept SINGLE characters (what the user actually types).
 * Multi-character strings from readline's internal _refreshLine() (like '\r ',
 * '\r\x1b[K', etc.) are suppressed entirely to prevent phantom '*' output.
 */
function askMasked(question, callback) {
  process.stdout.write(question);

  // Save the original _writeToOutput
  const savedWrite = rl._writeToOutput;

  rl._writeToOutput = function (str) {
    if (!str) return;

    if (str.length === 1) {
      const code = str.charCodeAt(0);

      if (code === 8 || code === 127) {
        // Backspace / DEL — erase the last '*' from screen
        process.stdout.write('\b \b');
      } else if (code === 10) {
        // LF (newline / Enter on some systems) — move to next line
        process.stdout.write('\n');
      } else if (code >= 32) {
        // Printable character typed by user — show '*' instead
        process.stdout.write('*');
      }
      // Single control chars like '\r' from readline's internal refresh → suppress

    } else if (str === '\r\n') {
      // Windows CRLF on Enter → single newline
      process.stdout.write('\n');
    }
    // ALL other multi-char strings are readline internals (\r , \r\x1b[K, etc.) → suppress
  };

  rl.question('', (answer) => {
    // Restore original output handler
    rl._writeToOutput = savedWrite;
    callback(answer);
  });
}

function askPassword(attempts = 1) {
  if (!requiredPassword) {
    promptNewKey();
    return;
  }

  askMasked(`Masukkan Password CLI Admin (Percobaan ${attempts}/3): `, (input) => {
    if (input === requiredPassword) {
      console.log('\n[V] Otentikasi Berhasil.\n');
      promptNewKey();
    } else {
      console.log('[X] Password salah.');
      if (attempts >= 3) {
        console.log('Terlalu banyak percobaan salah. Keluar...');
        rl.close();
        process.exit(1);
      } else {
        askPassword(attempts + 1);
      }
    }
  });
}

const crypto = require('crypto');

function encryptPrivateKey(privateKey, dbKeyHex) {
  const salt = crypto.randomBytes(16);
  const derivedKey = crypto.scryptSync(dbKeyHex, salt, 32, { N: 65536, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey, iv);
  
  const enc = Buffer.concat([cipher.update(privateKey, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  
  const combined = Buffer.concat([
    Buffer.from([0x02]),
    salt,
    iv,
    enc,
    authTag
  ]);
  
  return 'ENC:' + combined.toString('base64');
}

function promptNewKey() {
  rl.question(`Masukkan Private Key Baru untuk ${keyVarName} (0x...): `, (newKey) => {
    const trimmed = newKey.trim();

    // Validate format: must start with 0x + exactly 64 hex chars (total 66)
    const isValid = /^0x[a-fA-F0-9]{64}$/.test(trimmed);
    if (!isValid) {
      console.log('\n[X] Format tidak valid! Harus diawali 0x diikuti 64 karakter hex (total 66 karakter).\n');
      promptNewKey();
      return;
    }

    rl.question('Apakah Anda ingin mengenkripsi private key ini di .env menggunakan DB_ENCRYPTION_KEY? (y/n): ', (encryptChoice) => {
      const wantEncrypt = encryptChoice.trim().toLowerCase() === 'y';
      let finalValue = trimmed;

      if (wantEncrypt) {
        const dbKeyMatch = envContent.match(/^DB_ENCRYPTION_KEY=["']?([a-fA-F0-9]{64})["']?/m);
        const dbKey = dbKeyMatch ? dbKeyMatch[1] : null;
        if (!dbKey) {
          console.log('\n[X] Gagal mengenkripsi: DB_ENCRYPTION_KEY tidak ditemukan atau tidak valid di .env.\n');
        } else {
          try {
            finalValue = encryptPrivateKey(trimmed, dbKey);
            console.log('\n[V] Private key berhasil dienkripsi.');
          } catch (err) {
            console.error('\n[X] Gagal melakukan enkripsi:', err.message);
          }
        }
      }

      try {
        updateEnvFile(keyVarName, finalValue);
        console.log('\n==================================================');
        console.log(`[SUCCESS] ${keyVarName} berhasil diperbarui!`);
        console.log('Klik tombol "Reload Env" di dashboard admin.');
        console.log('==================================================');
        console.log('\nJendela ini akan tutup otomatis dalam 3 detik...\n');
      } catch (err) {
        console.error('[X] Gagal memperbarui .env:', err);
      }

      // Auto-close after 3 seconds so user can read the success message
      setTimeout(() => {
        rl.close();
      }, 3000);
    });
  });
}

function updateEnvFile(keyName, newValue) {
  // Re-read file fresh at write time to avoid stale cache overwriting changes
  const currentContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf-8') : '';

  // Detect and preserve original line endings (CRLF vs LF)
  const lineEnding = currentContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = currentContent.split(/\r?\n/);
  let updated = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmedLine = lines[i].trim();
    if (trimmedLine.startsWith(`${keyName}=`)) {
      const hasQuotes = lines[i].includes('"') || lines[i].includes("'");
      lines[i] = hasQuotes ? `${keyName}="${newValue}"` : `${keyName}=${newValue}`;
      updated = true;
      break;
    }
  }

  if (!updated) {
    lines.push(`${keyName}="${newValue}"`);
  }

  fs.writeFileSync(envPath, lines.join(lineEnding), 'utf-8');
}

// Start flow
askPassword();
