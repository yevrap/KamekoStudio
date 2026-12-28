// Gives the site a new version, which is what tells installed copies to update.
//
// Run:  node scripts/bump-version.js "Block Fall, a new puzzle in the Lab"
// The words are shown to players as what's new, so write them for players. Leave
// them out when there is nothing to see. Running it again on the same branch with
// the same words doesn't list them twice.

const fs = require('fs');
const path = require('path');

const versionPath = path.join(__dirname, '..', 'version.json');

try {
  const data = fs.readFileSync(versionPath, 'utf8');
  const versionObj = JSON.parse(data);

  versionObj.version += 1;
  versionObj.buildDate = new Date().toISOString().split('T')[0];
  versionObj.timestamp = Date.now();

  const text = process.argv.slice(2).join(' ').trim();
  if (text) {
    const others = (versionObj.news || []).filter(n => n.text !== text);
    versionObj.news = [{ version: versionObj.version, text }, ...others].slice(0, 10);
  }

  fs.writeFileSync(versionPath, JSON.stringify(versionObj, null, 2) + '\n', 'utf8');
  // The list hashes version.json too, so it has to come second.
  const { build, OUT } = require('./build-offline-files.js');
  fs.writeFileSync(OUT, build());

  console.log(`Bumped version to v${versionObj.version} (${versionObj.buildDate})`);
} catch (error) {
  console.error('Error bumping version:', error);
  process.exit(1);
}
