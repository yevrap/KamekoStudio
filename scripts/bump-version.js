const fs = require('fs');
const path = require('path');

const versionPath = path.join(__dirname, '..', 'version.json');

try {
  const data = fs.readFileSync(versionPath, 'utf8');
  const versionObj = JSON.parse(data);

  versionObj.version += 1;
  versionObj.buildDate = new Date().toISOString().split('T')[0];
  versionObj.timestamp = Date.now();

  fs.writeFileSync(versionPath, JSON.stringify(versionObj, null, 2) + '\n', 'utf8');
  // The list hashes version.json too, so it has to come second.
  const { build, OUT } = require('./build-offline-files.js');
  fs.writeFileSync(OUT, build());

  console.log(`Bumped version to v${versionObj.version} (${versionObj.buildDate})`);
} catch (error) {
  console.error('Error bumping version:', error);
  process.exit(1);
}
