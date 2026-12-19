import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const procs = [];

// Free ports 4000, 5173, 8000 if stale processes from an earlier run are holding them
function freeStalePorts(ports) {
  for (const port of ports) {
    try {
      const pids = execSync(`lsof -ti :${port}`, { encoding: 'utf8' })
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const pid of pids) {
        if (Number(pid) !== process.pid) {
          try {
            process.kill(Number(pid), 'SIGKILL');
            console.log(`[dev] Cleared stale process ${pid} on port ${port}`);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // port is free
    }
  }
}

freeStalePorts([4000, 5173, 8000]);

function start(name, cmd, args, cwd, env = {}) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['inherit', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) console.log(`[${name}] ${line}`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) console.error(`[${name}] ${line}`);
    }
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.log(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(child);
  return child;
}

// 1. Start Node/Express Backend
start('backend', 'npm', ['--prefix', 'backend', 'run', 'dev'], root);

// 2. Start Python FastAPI AI service if .venv exists
const venvPython = resolve(root, 'ai-service/.venv/bin/python');
const aiMain = resolve(root, 'ai-service/main.py');
if (existsSync(venvPython) && existsSync(aiMain)) {
  start('ai-service', venvPython, ['-m', 'uvicorn', 'main:app', '--host', '0.0.0.0', '--port', '8000'], resolve(root, 'ai-service'));
} else {
  console.log('[ai-service] .venv not initialized yet; backend TypeScript AI fallback active.');
}

// 3. Start Vite Frontend
start('frontend', 'npm', ['--prefix', 'frontend', 'run', 'dev'], root);

function shutdown() {
  for (const p of procs) {
    try {
      p.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
  freeStalePorts([4000, 5173, 8000]);
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);
