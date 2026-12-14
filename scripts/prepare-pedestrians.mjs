import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup } from '@gltf-transform/functions';

const revision = 'bde25463aa73fb60041ec4d7695382e5e9d340a8';
const source = `https://raw.githubusercontent.com/HamaDler/sami-park-mayhem/${revision}/assets/characters/crowd`;
const variants = ['men/Casual_2', 'men/Suit', 'women/Casual', 'women/Worker'];
const output = new URL('../public/models/pedestrians/', import.meta.url);
const temporary = await mkdtemp(join(tmpdir(), 'drivezone-pedestrians-'));
const io = new NodeIO();
async function download(path) {
  const response = await fetch(`${source}/${path}`);
  if (!response.ok) throw new Error(`Asset download ${path}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}
try {
  const license = await download('LICENSE.txt');
  if (!license.toString().includes('CC0 1.0 Universal')) throw new Error('Unexpected asset license');
  await mkdir(output, { recursive: true });
  await writeFile(new URL('LICENSE.txt', output), license);
  const manifest = [];
  for (const [index, variant] of variants.entries()) {
    const bytes = await download(`${variant}.gltf`);
    const input = join(temporary, `${index}.gltf`);
    await writeFile(input, bytes);
    const document = await io.read(input);
    for (const animation of document.getRoot().listAnimations()) {
      if (!['Walk', 'Run', 'Idle_Neutral'].includes(animation.getName())) animation.dispose();
    }
    if (document.getRoot().listAnimations().length !== 3) throw new Error(`Missing locomotion clips: ${variant}`);
    await document.transform(dedup(), prune());
    const binary = await io.writeBinary(document);
    await writeFile(new URL(`${index}.glb`, output), binary);
    manifest.push({
      file: `${index}.glb`, source: `${source}/${variant}.gltf`,
      sourceSha256: createHash('sha256').update(bytes).digest('hex'),
      sha256: createHash('sha256').update(binary).digest('hex'), bytes: binary.length,
    });
    console.log(`${variant}: ${bytes.length} -> ${binary.length} bytes`);
  }
  await writeFile(new URL('sources.json', output), `${JSON.stringify(manifest, null, 2)}\n`);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
