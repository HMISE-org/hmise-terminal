#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');

const pkg = require('../package.json');

const IS_WIN = process.platform === 'win32';
const CONFIG_DIR = path.join(os.homedir(), '.hmise');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const PACKAGES_DIR = path.join(CONFIG_DIR, 'packages');
const REPO = 'HMISE-org/hmise-terminal';
const REPO_URL = `https://github.com/${REPO}`;

// ---------- helpers ----------

const color = {
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
};

const DEFAULT_CONFIG = {
  devText: 'These commands were made by the org owner HMISE-org. You have no right to change or tamper with this text. Even though this text sits freely. It is not to be tampered with.\n All other text are free to be messed around with.',
  notifyTitle: 'hmise',
  notifyText: 'This is a test notification from hmise.',
  updateRepo: 'HMISE-org/hmise-terminal',
};

function loadConfig() {
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

// Creates ~/.hmise/config.json with every editable setting if it's missing
// (and adds any new settings to an older file), so you can edit it by hand.
function ensureConfig() {
  let existing = {};
  try {
    existing = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch {}
  const merged = { ...DEFAULT_CONFIG, ...existing };
  if (JSON.stringify(merged) !== JSON.stringify(existing)) saveConfig(merged);
}

function saveConfig(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    })
  );
}

function stripQuotes(s) {
  return s.replace(/^["']+|["']+$/g, '');
}

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { stdio: 'inherit', shell: IS_WIN, ...opts });
}

function has(cmd) {
  const r = spawnSync(IS_WIN ? 'where' : 'which', [cmd], { stdio: 'ignore' });
  return r.status === 0;
}

function httpGet(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'hmise-terminal' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
          res.resume();
          return resolve(httpGet(res.headers.location, redirects - 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

function isNewer(remote, local) {
  const a = remote.split('.').map((n) => parseInt(n, 10) || 0);
  const b = local.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

// ---------- commands ----------

function cmdHelp() {
  console.log(`
${color.bold('hmise')} ${color.dim('v' + pkg.version)}

${color.bold('Usage:')} hmise <command> [arguments]

${color.bold('Commands:')}
  ${color.cyan('-help')}                         Shows all the commands and what they do.
  ${color.cyan('dyno')}                          Makes it look like you're hacking. Green text and random
                               letters/words. Press Ctrl+C to stop.
  ${color.cyan('dev')}                           Shows who made this command.
  ${color.cyan('dev set <text>')}                Changes what "dev" says.
  ${color.cyan('dev reset')}                     Restores the default "dev" text.
  ${color.cyan('kaboom')}                        Restarts your PC (asks you to confirm first).
  ${color.cyan('-install <github-url>')}         Installs a package/library from GitHub and gets all the
                               files it needs.
                               ${color.dim('EX: hmise -install https://github.com/TheCoder111/adblisting')}
  ${color.cyan('linux')}                         Checks if Linux is installed so you get the best performance.
  ${color.cyan('notify <title> <message>')}      Sends an app-style notification.
                               ${color.dim('EX: hmise notify JJA This is a test.')}
  ${color.cyan('notify')}                        Sends your saved default notification.
  ${color.cyan('notify -title <text>')}          Changes the default notification title.
  ${color.cyan('notify -text <text>')}           Changes the default notification text.
  ${color.cyan('notify -show / -reset')}         Shows or resets the defaults.
  ${color.cyan('-update')}                       Checks ${REPO_URL} for updates.
  ${color.cyan('config')}                        Opens the settings file where you can edit the dev and
                               notify text directly.
  ${color.cyan('uninstall')}                     Uninstalls hmise.
  ${color.cyan('inspect')}                       Shows the flags you can use: -delete and -rename.
  ${color.cyan('inspect -delete <folder>')}      Deletes the folder.
                               ${color.dim('EX: hmise inspect -delete C:\\Users\\Unknown\\Downloads\\OpenHouse')}
  ${color.cyan('inspect -rename <folder>')}      Renames the folder.
                               ${color.dim('EX: hmise inspect -rename C:\\Users\\Xander\\Downloads\\JJA IOS')}
`);
}

function cmdDev(args) {
  const cfg = loadConfig();
  const sub = (args[0] || '').toLowerCase();

  if (sub === 'set') {
    const text = args.slice(1).join(' ').trim();
    if (!text) {
      console.log(color.red('Usage: hmise dev set <text>'));
      return;
    }
    cfg.devText = text;
    saveConfig(cfg);
    console.log(color.green('Dev text updated:'), text);
    return;
  }
  if (sub === 'reset') {
    cfg.devText = DEFAULT_CONFIG.devText;
    saveConfig(cfg);
    console.log(color.green('Dev text reset.'));
    return;
  }
  console.log(cfg.devText);
}

function cmdDyno() {
  const words = [
    'root', 'sudo', 'access_granted', 'bypass', 'firewall', 'decrypt', 'payload', 'exploit',
    'mainframe', 'proxy', 'handshake', 'brute_force', 'kernel', 'packet', 'socket', 'inject',
    'backdoor', 'overflow', 'hash', 'cipher', 'daemon', 'shell', 'token', 'ssh', 'port_scan',
    'node', 'trace', 'uplink', 'buffer', 'rootkit', 'crack', 'sync', 'spoof', 'ping',
  ];
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEF@#$%&*<>[]{}/\\|';
  const rnd = (n) => Math.floor(Math.random() * n);
  const randStr = () =>
    Array.from({ length: 2 + rnd(10) }, () => chars[rnd(chars.length)]).join('');

  const cleanup = () => {
    process.stdout.write('\x1b[0m\x1b[?25h\n');
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  process.stdout.write('\x1b[2J\x1b[H\x1b[32m\x1b[?25l');
  const width = Math.max(40, process.stdout.columns || 80);

  setInterval(() => {
    let line = '';
    while (line.length < width - 14) {
      line += (Math.random() < 0.35 ? words[rnd(words.length)] : randStr()) + ' ';
    }
    process.stdout.write(line.trimEnd() + '\n');
  }, 35);
}

async function cmdKaboom() {
  const answer = await ask(color.yellow('This will restart your PC NOW. Save your work. Type "yes" to continue: '));
  if (answer.toLowerCase() !== 'yes') {
    console.log('Cancelled.');
    return;
  }
  console.log(color.red('KABOOM! Restarting...'));
  if (IS_WIN) run('shutdown', ['/r', '/t', '0']);
  else if (process.platform === 'darwin') run('sudo', ['shutdown', '-r', 'now']);
  else run('shutdown', ['-r', 'now']);
}

function cmdInstall(args) {
  const url = stripQuotes(args[0] || '');
  const m = url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!m) {
    console.log(color.red('Usage: hmise -install https://github.com/<user>/<repo>'));
    return;
  }
  if (!has('git')) {
    console.log(color.red('Git is required. Install it from https://git-scm.com/downloads and try again.'));
    return;
  }

  const [, owner, repo] = m;
  const dest = path.join(PACKAGES_DIR, repo);
  fs.mkdirSync(PACKAGES_DIR, { recursive: true });

  if (fs.existsSync(dest)) {
    console.log(color.cyan(`${repo} is already installed. Updating...`));
    if (run('git', ['-C', dest, 'pull']).status !== 0) {
      console.log(color.red('Update failed.'));
      return;
    }
  } else {
    console.log(color.cyan(`Downloading ${owner}/${repo}...`));
    if (run('git', ['clone', '--depth', '1', `https://github.com/${owner}/${repo}.git`, dest]).status !== 0) {
      console.log(color.red('Download failed. Check the URL and your connection.'));
      return;
    }
  }

  // Get the necessary files / dependencies
  if (fs.existsSync(path.join(dest, 'package.json')) && has('npm')) {
    console.log(color.cyan('Installing Node dependencies...'));
    run('npm', ['install'], { cwd: dest });
  }
  if (fs.existsSync(path.join(dest, 'requirements.txt'))) {
    const py = has('python') ? 'python' : has('python3') ? 'python3' : null;
    if (py) {
      console.log(color.cyan('Installing Python dependencies...'));
      run(py, ['-m', 'pip', 'install', '-r', 'requirements.txt'], { cwd: dest });
    } else {
      console.log(color.yellow('requirements.txt found but Python is not installed. Skipping.'));
    }
  }

  console.log(color.green(`\nInstalled ${repo} to: ${dest}`));
}

function cmdLinux() {
  console.log(color.cyan('Checking for Linux...'));

  if (process.platform === 'linux') {
    let name = 'Linux';
    try {
      const rel = fs.readFileSync('/etc/os-release', 'utf8');
      const mm = rel.match(/^PRETTY_NAME="?([^"\n]+)"?/m);
      if (mm) name = mm[1];
    } catch {}
    console.log(color.green(`Linux is installed: ${name}. You're all set for the best performance.`));
    return;
  }

  if (IS_WIN) {
    const r = spawnSync('wsl.exe', ['--list', '--quiet'], { encoding: 'buffer' });
    if (r.status === 0 && r.stdout) {
      // wsl.exe outputs UTF-16LE
      const distros = r.stdout
        .toString('utf16le')
        .replace(/\0/g, '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (distros.length) {
        console.log(color.green('Linux is installed (via WSL):'));
        distros.forEach((d) => console.log('  - ' + d));
        return;
      }
    }
    console.log(color.yellow('Linux is NOT installed.'));
    console.log('For the best performance, install it by running this in an admin terminal:');
    console.log(color.cyan('  wsl --install'));
    return;
  }

  console.log(color.yellow('This is macOS, so Linux is not installed. macOS is Unix-based and runs great as is.'));
}

function cmdNotify(args) {
  const cfg = loadConfig();
  const sub = (args[0] || '').toLowerCase();

  // Change the saved default title / text
  if (sub === '-title' || sub === '-text') {
    const value = args.slice(1).join(' ').trim();
    if (!value) {
      console.log(color.red(`Usage: hmise notify ${sub} <new ${sub.slice(1)}>`));
      return;
    }
    if (sub === '-title') cfg.notifyTitle = value;
    else cfg.notifyText = value;
    saveConfig(cfg);
    console.log(color.green(`Default notification ${sub.slice(1)} updated:`), value);
    return;
  }
  if (sub === '-show') {
    console.log(`Title: ${cfg.notifyTitle}\nText:  ${cfg.notifyText}`);
    return;
  }
  if (sub === '-reset') {
    cfg.notifyTitle = DEFAULT_CONFIG.notifyTitle;
    cfg.notifyText = DEFAULT_CONFIG.notifyText;
    saveConfig(cfg);
    console.log(color.green('Default notification title and text reset.'));
    return;
  }

  // No arguments: send the saved default notification.
  // Otherwise: first word is the title, the rest is the message (one-off).
  let title, message;
  if (args.length === 0) {
    title = cfg.notifyTitle;
    message = cfg.notifyText;
  } else if (args.length >= 2) {
    title = args[0];
    message = args.slice(1).join(' ');
  } else {
    console.log(color.red('Usage: hmise notify <title> <message>'));
    console.log(color.dim('EX: hmise notify JJA This is a test.'));
    return;
  }

  if (IS_WIN) {
    const script = `
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$nodes = $xml.GetElementsByTagName('text')
$nodes.Item(0).AppendChild($xml.CreateTextNode($env:HMISE_TITLE)) | Out-Null
$nodes.Item(1).AppendChild($xml.CreateTextNode($env:HMISE_MSG)) | Out-Null
$toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
$appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show($toast)
`;
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      env: { ...process.env, HMISE_TITLE: title, HMISE_MSG: message },
      stdio: 'inherit',
    });
    if (r.status !== 0) console.log(color.red('Could not send the notification.'));
  } else if (process.platform === 'darwin') {
    const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    spawnSync('osascript', ['-e', `display notification "${esc(message)}" with title "${esc(title)}"`], { stdio: 'inherit' });
  } else {
    if (!has('notify-send')) {
      console.log(color.red('notify-send not found. Install libnotify-bin (Debian/Ubuntu) or libnotify (Arch/Fedora).'));
      return;
    }
    spawnSync('notify-send', [title, message], { stdio: 'inherit' });
  }
}

async function cmdUpdate() {
  const repo = loadConfig().updateRepo || REPO;
  const repoUrl = `https://github.com/${repo}`;
  console.log(color.cyan(`Checking ${repoUrl} for updates...`));

  let remote = null;
  let lastErr = null;
  for (const branch of ['main', 'master']) {
    try {
      const raw = await httpGet(`https://raw.githubusercontent.com/${repo}/${branch}/package.json`);
      remote = JSON.parse(raw).version;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (remote === null) {
    console.log(color.red(`Could not check for updates (${lastErr ? lastErr.message : 'unknown error'}).`));
    if (lastErr && lastErr.message === 'HTTP 404') {
      console.log('A 404 means GitHub could not find a package.json there. Check that:');
      console.log(`  1. The repo exists and is PUBLIC: ${repoUrl}`);
      console.log('  2. The files are uploaded to the repo (package.json must be in the repo root,');
      console.log('     not inside a subfolder), on a branch named "main" or "master".');
      console.log(`  3. The repo name is right. You can change it with "updateRepo" in ${CONFIG_FILE}`);
    }
    return;
  }

  if (!remote || !isNewer(remote, pkg.version)) {
    console.log(color.green(`You're up to date (v${pkg.version}).`));
    return;
  }

  console.log(color.yellow(`Update available: v${pkg.version} -> v${remote}`));
  const root = path.join(__dirname, '..');
  const isGit = fs.existsSync(path.join(root, '.git')) && has('git');

  if (isGit) {
    const a = await ask('Download and install it now? (yes/no): ');
    if (a.toLowerCase().startsWith('y')) {
      const r = run('git', ['-C', root, 'pull']);
      console.log(r.status === 0 ? color.green('Updated!') : color.red('Update failed.'));
    }
  } else {
    console.log(`Download the latest version here: ${repoUrl}`);
    console.log('Then run "npm install -g ." inside the downloaded folder.');
  }
}

function cmdInspect(args) {
  const flag = (args[0] || '').toLowerCase();
  const rest = args.slice(1);

  if (flag === '-delete') return inspectDelete(rest);
  if (flag === '-rename') return inspectRename(rest);

  console.log(`
${color.bold('inspect flags:')}
  ${color.cyan('-delete <folder>')}   Deletes the folder.
                      ${color.dim('EX: hmise inspect -delete C:\\Users\\Unknown\\Downloads\\OpenHouse')}
  ${color.cyan('-rename <folder>')}   Renames the folder.
                      ${color.dim('EX: hmise inspect -rename C:\\Users\\Xander\\Downloads\\JJA IOS')}
`);
}

function isProtectedPath(p) {
  const resolved = path.resolve(p);
  return (
    resolved === path.parse(resolved).root ||
    resolved === os.homedir() ||
    resolved === path.dirname(os.homedir())
  );
}

async function inspectDelete(rest) {
  const target = path.resolve(stripQuotes(rest.join(' ')));
  if (!rest.length) {
    console.log(color.red('Usage: hmise inspect -delete <folder>'));
    return;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    console.log(color.red(`Folder not found: ${target}`));
    return;
  }
  if (isProtectedPath(target)) {
    console.log(color.red(`Refusing to delete protected folder: ${target}`));
    return;
  }
  const a = await ask(color.yellow(`Permanently delete "${target}" and everything in it? (yes/no): `));
  if (a.toLowerCase() !== 'yes') {
    console.log('Cancelled.');
    return;
  }
  try {
    fs.rmSync(target, { recursive: true, force: true });
    console.log(color.green('Deleted: ') + target);
  } catch (e) {
    console.log(color.red(`Could not delete: ${e.message}`));
  }
}

async function inspectRename(rest) {
  if (!rest.length) {
    console.log(color.red('Usage: hmise inspect -rename <folder> [new name]'));
    return;
  }
  const parts = rest.map(stripQuotes);
  let folder = parts.join(' ');
  let newName = null;

  // If the whole thing is a folder (e.g. "...\JJA IOS"), ask for the new name.
  // Otherwise treat the last word as the new name.
  if (!(fs.existsSync(folder) && fs.statSync(folder).isDirectory()) && parts.length >= 2) {
    newName = parts[parts.length - 1];
    folder = parts.slice(0, -1).join(' ');
  }

  const target = path.resolve(folder);
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    console.log(color.red(`Folder not found: ${target}`));
    return;
  }
  if (isProtectedPath(target)) {
    console.log(color.red(`Refusing to rename protected folder: ${target}`));
    return;
  }

  if (!newName) newName = stripQuotes(await ask(`New name for "${path.basename(target)}": `));
  if (!newName || /[\\/:*?"<>|]/.test(newName)) {
    console.log(color.red('Invalid name. It can\'t be empty or contain \\ / : * ? " < > |'));
    return;
  }

  const dest = path.join(path.dirname(target), newName);
  if (fs.existsSync(dest)) {
    console.log(color.red(`Something named "${newName}" already exists there.`));
    return;
  }
  try {
    fs.renameSync(target, dest);
    console.log(color.green('Renamed to: ') + dest);
  } catch (e) {
    console.log(color.red(`Could not rename: ${e.message}`));
  }
}

function cmdConfig() {
  ensureConfig();
  console.log(`Settings file: ${color.cyan(CONFIG_FILE)}`);
  console.log(color.dim('Edit devText, notifyTitle, notifyText and updateRepo, then save. Changes apply instantly.'));
  try {
    if (IS_WIN) spawn('notepad.exe', [CONFIG_FILE], { detached: true, stdio: 'ignore' }).unref();
    else if (process.platform === 'darwin') spawn('open', ['-t', CONFIG_FILE], { detached: true, stdio: 'ignore' }).unref();
    else if (has('xdg-open')) spawn('xdg-open', [CONFIG_FILE], { detached: true, stdio: 'ignore' }).unref();
  } catch {}
}

async function cmdUninstall() {
  const a = await ask(color.yellow('Uninstall hmise? (yes/no): '));
  if (!a.toLowerCase().startsWith('y')) {
    console.log('Cancelled.');
    return;
  }
  if (fs.existsSync(CONFIG_DIR)) {
    const b = await ask(`Also delete your settings and packages installed with -install (${CONFIG_DIR})? (yes/no): `);
    if (b.toLowerCase().startsWith('y')) {
      try {
        fs.rmSync(CONFIG_DIR, { recursive: true, force: true });
        console.log(color.green('Deleted ') + CONFIG_DIR);
      } catch (e) {
        console.log(color.red(`Could not delete ${CONFIG_DIR}: ${e.message}`));
      }
    }
  }
  const r = run('npm', ['uninstall', '-g', pkg.name]);
  if (r.status === 0) console.log(color.green('hmise has been uninstalled.'));
  else console.log(color.red(`Automatic uninstall failed. Run this yourself: npm uninstall -g ${pkg.name}`));
}

// ---------- main ----------

async function main() {
  const argv = process.argv.slice(2);
  // "-help", "--help", "help" all work; same for -install, -update
  const cmd = (argv[0] || 'help').toLowerCase().replace(/^-+/, '');
  const args = argv.slice(1);
  ensureConfig();

  switch (cmd) {
    case 'help':
    case 'h':
      return cmdHelp();
    case 'dyno':
      return cmdDyno();
    case 'dev':
      return cmdDev(args);
    case 'kaboom':
      return cmdKaboom();
    case 'install':
      return cmdInstall(args);
    case 'linux':
      return cmdLinux();
    case 'notify':
      return cmdNotify(args);
    case 'update':
      return cmdUpdate();
    case 'inspect':
      return cmdInspect(args);
    case 'config':
      return cmdConfig();
    case 'uninstall':
      return cmdUninstall();
    default:
      console.log(color.red(`Unknown command: ${argv[0]}`));
      console.log('Run ' + color.cyan('hmise -help') + ' to see all commands.');
      process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(color.red('Error: ' + e.message));
  process.exit(1);
});
