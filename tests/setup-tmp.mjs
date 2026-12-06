// Her test süreci kendi geçici kökünü kullanır ve çıkışta siler: testler /tmp'de klasör bırakmaz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-run-'));
process.env.TMPDIR = root; process.env.TMP = root; process.env.TEMP = root;
process.on('exit', () => { try { fs.rmSync(root, { recursive: true, force: true }); } catch {} });
