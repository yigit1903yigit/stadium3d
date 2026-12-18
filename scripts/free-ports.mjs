import { execSync } from 'node:child_process';

const PORTS = [3001, 5173];

function killWindowsPorts(ports) {
  let killed = 0;
  try {
    // -p tcp KULLANMA: IPv6 ([::1]:5173, [::]:3001) dinleyicilerini de yakalamak için düz netstat -ano
    const out = execSync('netstat -ano', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('TCP') || !trimmed.includes('LISTENING')) continue;
      const parts = trimmed.split(/\s+/);
      const localAddr = parts[1] || '';
      const matched = ports.some((p) => localAddr.endsWith(`:${p}`));
      if (!matched) continue;
      const pid = Number(parts[parts.length - 1]);
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
        pids.add(pid);
      }
    }
    for (const pid of pids) {
      try {
        execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
        killed += 1;
      } catch {
        // Zaten kapanmış olabilir
      }
    }
  } catch {
    // Sessiz geç
  }
  return killed;
}

function killUnixPorts(ports) {
  let killed = 0;
  for (const port of ports) {
    try {
      const out = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const raw of out.split(/\r?\n/)) {
        const pid = Number(raw.trim());
        if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
          try {
            process.kill(pid, 'SIGKILL');
            killed += 1;
          } catch {
            // Yoksay
          }
        }
      }
    } catch {
      // Sessiz geç
    }
  }
  return killed;
}

async function main() {
  const killed = process.platform === 'win32' ? killWindowsPorts(PORTS) : killUnixPorts(PORTS);
  if (killed > 0) {
    console.log(`[PassoStad Dev] Eski sunucu süreçleri temizlendi (${killed} işlem), temiz başlatılıyor...`);
    await new Promise((r) => setTimeout(r, 450));
  }
}

main().catch(() => {});
