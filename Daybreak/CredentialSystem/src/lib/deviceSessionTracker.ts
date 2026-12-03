import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

const SESSION_STATE_PATH = path.resolve('.data/tps/device-sessions.json');

export interface DeviceSession {
  sessionId: string;
  ip: string;
  userAgent: string;
  firstSeen: string;
  lastSeen: string;
  status: 'active' | 'blocked';
  requestCount: number;
}

class DeviceSessionTracker {
  private sessions: Map<string, DeviceSession> = new Map();

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(SESSION_STATE_PATH)) {
        const data: DeviceSession[] = JSON.parse(fs.readFileSync(SESSION_STATE_PATH, 'utf-8'));
        data.forEach((s) => this.sessions.set(s.sessionId, s));
      }
    } catch (err) {
      console.error('[DeviceSessionTracker] Gagal memuat data sesi dari disk:', err);
    }
  }

  private persist() {
    try {
      fs.mkdirSync(path.dirname(SESSION_STATE_PATH), { recursive: true });
      fs.writeFileSync(SESSION_STATE_PATH, JSON.stringify(Array.from(this.sessions.values()), null, 2));
    } catch (err) {
      console.error('[DeviceSessionTracker] Gagal menyimpan data sesi ke disk:', err);
    }
  }

  registerOrUpdate(sessionId: string | undefined, ip: string, userAgent: string): DeviceSession {
    if (sessionId && this.sessions.has(sessionId)) {
      const session = this.sessions.get(sessionId)!;
      session.lastSeen = new Date().toISOString();
      session.requestCount++;
      this.persist();
      return session;
    }

    const newSession: DeviceSession = {
      sessionId: randomUUID(),
      ip,
      userAgent,
      firstSeen: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      status: 'active',
      requestCount: 1,
    };
    this.sessions.set(newSession.sessionId, newSession);
    this.persist();
    return newSession;
  }

  isBlocked(sessionId: string): boolean {
    return this.sessions.get(sessionId)?.status === 'blocked';
  }

  blockSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.status = 'blocked';
      this.persist();
    }
  }

  unblockSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.status = 'active';
      this.persist();
    }
  }

  getAllSessions(): DeviceSession[] {
    return Array.from(this.sessions.values()).sort(
      (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
    );
  }
}

export const deviceTracker = new DeviceSessionTracker();
