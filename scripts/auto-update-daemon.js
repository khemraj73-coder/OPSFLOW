// OPSFLOW Background Auto-Update Daemon
// एप नखोल्दा पनि पृष्ठभूमिमा दैनिक काम गर्छ
// प्लेटफर्म: Windows, Mac, Linux, Web, Android, iOS

const path = require('path');
const { execSync } = require('child_process');

const LOG_FILE = path.join(__dirname, '..', 'logs', 'daemon.log');
const INTERVAL_HOURS = 24;

function log(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}`;
  console.log(entry);
  try {
    const logDir = path.dirname(LOG_FILE);
    const fs = require('fs');
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(LOG_FILE, entry + '\n');
  } catch (e) {}
}

function runUpdate() {
  log('OPSFLOW डेमोन: दैनिक जाँच सुरु...');
  try {
    execSync('node scripts/auto-update.js', { 
      cwd: path.join(__dirname, '..'), 
      stdio: 'pipe' 
    });
    log('OPSFLOW डेमोन: जाँच सकियो');
  } catch (err) {
    log(`डेमोन त्रुटि: ${err.message}`);
  }
}

runUpdate();

const timer = setInterval(() => {
  log(`OPSFLOW डेमोन: अर्को जाँचसम्म ${INTERVAL_HOURS} घण्टा पर्खिरहेको छ...`);
  runUpdate();
}, INTERVAL_HOURS * 60 * 60 * 1000);

// प्रक्रिया जीवित राख्नुहोस्
process.on('SIGINT', () => {
  clearInterval(timer);
  log('OPSFLOW डेमोन बन्द गरियो');
  process.exit(0);
});
