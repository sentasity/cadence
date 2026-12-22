'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('public plugin runs outside this checkout without project skills or private configuration', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cadence package '));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const root = path.join(tmp, 'installed plugin');
  const cwd = path.join(tmp, 'consumer');
  fs.mkdirSync(cwd);
  const archive = execFileSync('bash', [path.join(__dirname, 'package-plugin.sh')], { maxBuffer: 32 << 20 });
  execFileSync('tar', ['-xzf', '-', '-C', tmp], { input: archive });
  fs.renameSync(path.join(tmp, 'cadence'), root);
  for (const name of ['.agents', '.claude', '.rulesync', '.git', '.cadence']) {
    assert.ok(!fs.existsSync(path.join(root, name)), name);
  }
  const native = JSON.parse(fs.readFileSync(path.join(root, 'plugin.json')));
  const original = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin/plugin.json')));
  for (const key of Object.keys(original)) assert.deepEqual(native[key], original[key]);
  const skills = fs.readdirSync(path.join(root, 'skills')).filter(s => s.startsWith('c-'));
  assert.equal(skills.length, 10);
  assert.equal(fs.existsSync(path.join(root, 'skills/docs-site')), false);
  for (const skill of skills) {
    const text = fs.readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8');
    assert.ok(text.includes('../_shared/local-clients.md'), skill);
  }
  for (const name of ['reviewer', 'implementer', 'completion-auditor', 'doc-consistency']) {
    const role = 'cadence-' + name;
    assert.ok(fs.readFileSync(path.join(root, 'agents', role + '.md'), 'utf8').includes('name: ' + role));
  }
  const hook = native.extensions['com.openai'].hooks.hooks.SessionStart[0].hooks[0];
  const env = { PATH: process.env.PATH, PLUGIN_ROOT: root, HOME: tmp };
  const run = dir => execFileSync('sh', ['-c', hook.command], { cwd: dir, env });
  execFileSync('git', ['init', '-q'], { cwd, env });
  run(cwd);
  assert.ok(!fs.existsSync(path.join(cwd, '.cadence')));
  const config = path.join(cwd, '.cadence/config.yaml');
  fs.mkdirSync(path.dirname(config));
  fs.writeFileSync(config, 'config_version: 1\n');
  fs.writeFileSync(path.join(cwd, '.cadence/config.local.yaml'), '# personal\n');
  fs.mkdirSync(path.join(cwd, 'nested'));
  run(path.join(cwd, 'nested'));
  const migrated = fs.readFileSync(config, 'utf8');
  const defaults = fs.readFileSync(path.join(root, 'defaults/config.default.yaml'), 'utf8');
  assert.equal(migrated.match(/^config_version: (\d+)/m)[1], defaults.match(/^config_version: (\d+)/m)[1]);
  run(cwd);
  assert.equal(fs.readFileSync(config, 'utf8'), migrated);
  assert.equal(fs.readFileSync(path.join(cwd, '.cadence/config.local.yaml'), 'utf8'), '# personal\n');
});
