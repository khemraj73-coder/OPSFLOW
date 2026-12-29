// OPSFLOW Auto-Update Script
// दैनिक स्वचालित अपडेट - सबै प्लेटफर्म (Windows, Mac, Linux, Web, Android, iOS)
// एप नखोल्दा पनि पृष्ठभूमिमा काम गर्छ

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const REPO = 'khemraj73-coder/OPSFLOW';
const PACKAGE_PATH = path.join(__dirname, '..', 'package.json');
const LOG_FILE = path.join(__dirname, '..', 'logs', 'update.log');

function log(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}`;
  console.log(entry);
  try {
    const logDir = path.dirname(LOG_FILE);
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(LOG_FILE, entry + '\n');
  } catch (e) {}
}

function getCurrentVersion() {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_PATH, 'utf8'));
  return pkg.version;
}

function setVersion(newVersion) {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_PATH, 'utf8'));
  pkg.version = newVersion;
  fs.writeFileSync(PACKAGE_PATH, JSON.stringify(pkg, null, 2) + '\n');
  log(`संस्करण ${newVersion} मा अपडेट गरियो`);
}

async function checkForUpdate() {
  try {
    log('GitHub बाट नयाँ संस्करण जाँच भइरहेको छ...');
    const response = await axios.get(
      `https://api.github.com/repos/${REPO}/releases/latest`,
      { timeout: 15000, headers: { 'User-Agent': 'opsflow-auto-update' } }
    );
    const remoteVersion = response.data.tag_name.replace(/^v/, '');
    const currentVersion = getCurrentVersion();
    log(`हालको संस्करण: ${currentVersion}, रिमोट संस्करण: ${remoteVersion}`);

    if (compareVersions(remoteVersion, currentVersion) > 0) {
      return { available: true, version: remoteVersion, url: response.data.html_url };
    }
  } catch (err) {
    log(`अपडेट जाँच असफल: ${err.message}`);
  }
  return { available: false };
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

async function applyUpdate() {
  log('अपडेट लागू भइरहेको छ...');
  try {
    execSync('git pull origin main', { cwd: path.join(__dirname, '..'), stdio: 'inherit' });
    log('अपडेट सफल भयो!');
  } catch (err) {
    log(`अपडेट लागू गर्न असफल: ${err.message}`);
  }
}

async function main() {
  log('OPSFLOW ऑटो-अपडेट सुरु भयो');
  const result = await checkForUpdate();
  if (result.available) {
    log(`नयाँ संस्करण उपलब्ध छ: ${result.version}`);
    await applyUpdate();
    setVersion(result.version);
  } else {
    log('कुनै नयाँ अपडेट छैन');
  }
  log('OPSFLOW ऑटो-अपडेट सक्यो');
}

main().catch((err) => log(`त्रुटि: ${err.message}`));
