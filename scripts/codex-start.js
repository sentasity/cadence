'use strict';

// Codex starts the plugin hook in the session directory, which can be nested.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function start() {
  let dir = process.cwd();
  while (!fs.existsSync(path.join(dir, '.git'))) {
    if (dir === path.dirname(dir)) return;
    dir = path.dirname(dir);
  }
  const config = path.join(dir, '.cadence', 'config.yaml');
  if (!fs.existsSync(config)) return;
  if (fs.realpathSync(config) !== config || !fs.statSync(config).isFile() || fs.statSync(config).nlink !== 1) {
    throw Error('Cadence requires a regular, unlinked project config for migration');
  }
  execFileSync(process.execPath, [path.join(__dirname, 'migrate-config.js')], {
    cwd: dir,
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, CLAUDE_PLUGIN_ROOT: path.dirname(__dirname) },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
}

start();
