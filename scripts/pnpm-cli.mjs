/**
 * Helper menjalankan pnpm dari script Node.
 * Di Windows `pnpm` berupa `pnpm.cmd` yang hanya bisa dijalankan lewat shell;
 * argumen di script proyek ini tidak mengandung spasi sehingga aman digabung.
 */
import { spawn } from 'node:child_process';

export function spawnPnpm(args, options = {}) {
  return spawn(`pnpm ${args.join(' ')}`, {
    shell: true,
    detached: process.platform !== 'win32',
    ...options,
  });
}

/** Jalankan pnpm sampai selesai; menolak Promise bila keluar dengan kode bukan 0. */
export function runPnpm(args, { cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnPnpm(args, { cwd, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`pnpm ${args.join(' ')} gagal (kode ${code})`));
    });
  });
}
