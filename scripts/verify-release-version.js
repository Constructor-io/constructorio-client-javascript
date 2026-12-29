/* eslint-disable no-console */
// Fails unless every built artifact sends exactly c=ciojs-client-<modifiers><version>.
//
//   node scripts/verify-release-version.js <version> [package folder]
//
// The package folder defaults to the repository root. Pass the folder of an unpacked `npm pack`
// tarball to check what npm will publish. It must sit inside the repository, so that the
// package's runtime dependencies resolve from node_modules. The bundles are always read from dist/.
//
// Each artifact is loaded the way a customer loads it, a search request is made with a stub fetch,
// and the `c` query parameter of the request URL is compared with the expected value.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const [version, packageArg = root] = process.argv.slice(2);
const packageDir = path.resolve(packageArg);
const scratchDir = path.join(root, '.release-check');
const failures = [];

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Usage: node scripts/verify-release-version.js <major.minor.patch> [package folder]');
  process.exit(1);
}

// A Node process can set BUNDLED, which would add the `bundled` modifier to the unbundled builds
delete process.env.BUNDLED;

function check(name, actual, expected) {
  if (actual === expected) {
    console.log(`ok   ${name}: ${actual}`);
  } else {
    failures.push(name);
    console.error(`FAIL ${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// Makes one search request and resolves with the `c` parameter it was sent with
async function sentClientVersion(ConstructorIO) {
  let requestUrl;
  const { search } = new ConstructorIO({
    apiKey: 'key_release_check',
    clientId: 'release-check-client',
    sessionId: 1,
    fetch: (url) => {
      requestUrl = url;
      return Promise.reject(new Error('stub fetch'));
    },
  });

  await search.getSearchResults('release check').catch(() => {});

  if (!requestUrl) {
    throw new Error('no request was made');
  }

  return new URL(requestUrl).searchParams.get('c');
}

// Like spec/src/utils/jsdom-global.js: expose every window property that Node does not define
let domGlobals = [];

function setDomGlobals(dom) {
  domGlobals = ['window', ...Object.getOwnPropertyNames(dom.window)
    .filter((key) => !key.startsWith('_') && !(key in global))];
  domGlobals.forEach((key) => { global[key] = key === 'window' ? dom.window : dom.window[key]; });
}

function clearDomGlobals() {
  domGlobals.forEach((key) => delete global[key]);
  domGlobals = [];
}

// Node treats a .js file in this package as CommonJS, so ESM files are imported from an .mjs copy
async function importEsm(file) {
  fs.mkdirSync(scratchDir, { recursive: true });
  const copy = path.join(scratchDir, `${path.basename(file, '.js')}-${process.hrtime.bigint()}.mjs`);
  fs.copyFileSync(file, copy);
  try {
    return await import(pathToFileURL(copy).href);
  } finally {
    fs.rmSync(copy);
  }
}

async function checkArtifact(name, expected, load) {
  try {
    check(name, await sentClientVersion(await load()), expected);
  } catch (error) {
    failures.push(name);
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    clearDomGlobals();
  }
}

function requireFresh(file) {
  Object.keys(require.cache).forEach((key) => {
    if (key.startsWith(path.join(packageDir, 'lib'))) delete require.cache[key];
  });
  // eslint-disable-next-line import/no-dynamic-require, global-require
  return require(file);
}

async function main() {
  const lib = path.join(packageDir, 'lib');
  const iifeBundle = path.join(root, `dist/constructorio-client-javascript-${version}.js`);
  const esmBundle = path.join(root, `dist/esm/constructorio-client-javascript-${version}.esm.js`);

  // eslint-disable-next-line import/no-dynamic-require, global-require
  check('package.json version', require(path.join(packageDir, 'package.json')).version, version);

  // npm package, CommonJS entry (`main`)
  await checkArtifact('lib/constructorio.js without a DOM', `ciojs-client-domless-${version}`, () => requireFresh(path.join(lib, 'constructorio.js')));
  await checkArtifact('lib/constructorio.js with a DOM', `ciojs-client-${version}`, () => {
    setDomGlobals(new JSDOM('', { url: 'https://localhost' }));
    return requireFresh(path.join(lib, 'constructorio.js'));
  });

  // npm package, ESM entry (`module`)
  await checkArtifact('lib/esm/constructorio.js with a DOM', `ciojs-client-${version}`, async () => {
    setDomGlobals(new JSDOM('', { url: 'https://localhost' }));
    return (await importEsm(path.join(lib, 'esm/constructorio.js'))).default;
  });

  // CDN bundles
  await checkArtifact(path.relative(root, iifeBundle), `ciojs-client-bundled-${version}`, () => {
    const dom = new JSDOM('', { url: 'https://localhost', runScripts: 'outside-only' });
    dom.window.eval(fs.readFileSync(iifeBundle, 'utf-8'));
    return dom.window.ConstructorioClient;
  });
  await checkArtifact(path.relative(root, esmBundle), `ciojs-client-bundled-${version}`, async () => {
    setDomGlobals(new JSDOM('', { url: 'https://localhost' }));
    return (await importEsm(esmBundle)).default;
  });

  // Only the bundles for this version may be uploaded
  const bundles = ['dist', 'dist/esm'].flatMap((dir) => fs.readdirSync(path.join(root, dir))
    .filter((file) => file.endsWith('.js'))
    .map((file) => `${dir}/${file}`));
  check('bundles in dist/', bundles.sort().join(', '), [path.relative(root, iifeBundle), path.relative(root, esmBundle)].join(', '));

  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed. Do not publish this build.`);
    process.exit(1);
  }
  console.log(`\nEvery artifact sends the version ${version}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
