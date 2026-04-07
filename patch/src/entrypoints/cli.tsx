import { feature } from 'bun:bundle'

// Define build macros that are normally injected by the build system
globalThis.MACRO = {
  VERSION: '2.1.92',
  ISSUES_EXPLAINER: 'use /issue or /share to report problems',
  VERSION_CHANGELOG: 'Bootstrap build'
};

import { profileCheckpoint } from '../utils/startupProfiler.js';
import { initializeWarningHandler } from '../utils/warningHandler.js';
import { stopCapturingEarlyInput, startCapturingEarlyInput } from '../utils/earlyInput.js';

function resetCursor() {
  const terminal = process.stderr.isTTY ? process.stderr : process.stdout.isTTY ? process.stdout : undefined;
  terminal?.write('\x1b[?25h');
}

async function main() {
  profileCheckpoint('main_function_start');
  process.env.NoDefaultCurrentDirectoryInExePath = '1';
  initializeWarningHandler();

  process.on('exit', () => {
    resetCursor();
  });
  process.on('SIGINT', () => {
    if (process.argv.includes('-p') || process.argv.includes('--print')) {
      return;
    }
    process.exit(0);
  });
  profileCheckpoint('main_warning_handler_initialized');

  const hasPrintFlag = process.argv.includes('-p') || process.argv.includes('--print');
  const hasInitOnlyFlag = process.argv.includes('--init-only');
  const hasSdkUrl = process.argv.indexOf('--sdk-url') !== -1;
  const isNonInteractive = hasPrintFlag || hasInitOnlyFlag || hasSdkUrl || !process.stdout.isTTY;

  if (isNonInteractive) {
    stopCapturingEarlyInput();
  } else {
    startCapturingEarlyInput();
  }

  profileCheckpoint('main_client_type_determined');

  const {
    main: cliMain
  } = await import('../main.js');

  try {
    await cliMain();
  } catch (err) {
    console.error('CLI: cliMain() failed', err);
  }
}

// Check for daemon worker mode
if (process.argv.includes('--daemon-worker')) {
  console.log('CLI: daemon worker mode');
  import('../daemon/workerRegistry.js').then(({ runDaemonWorker }) => {
    runDaemonWorker();
  }).catch(err => {
    console.error('CLI: Daemon worker error', err);
  });
} else {
  main().catch(err => {
    console.error('CLI: Fatal error', err);
    process.exit(1);
  });
}