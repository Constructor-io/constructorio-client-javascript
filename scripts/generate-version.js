// Writes the version from package.json into src/version.js.
// The release workflow runs this after `npm version <version> --no-git-tag-version`, before it compiles.
// The committed src/version.js holds the development placeholder; do not commit the file this writes.
const path = require('path');
const { writeFileSync } = require('fs');
const { version } = require('../package.json');

writeFileSync(path.join(__dirname, '../src/version.js'), `export default '${version}';\n`);
