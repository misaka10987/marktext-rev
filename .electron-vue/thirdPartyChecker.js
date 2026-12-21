import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import checker from 'license-checker'

const getLicenses = (rootDir, callback) => {
  // Vite bundles these devDependencies into the renderer. Include their full
  // dependency trees in the license scan without shipping them twice.
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))
  // license-checker treats private packages as UNLICENSED even when they declare MIT.
  // Let it read the declared license on this temporary copy of the root manifest.
  delete pkg.private
  for (const name of ['mermaid', 'vega', 'vega-embed', 'vega-lite']) {
    pkg.dependencies[name] = pkg.devDependencies[name]
  }
  const scanDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marktext-licenses-'))
  fs.writeFileSync(path.join(scanDir, 'package.json'), JSON.stringify(pkg))
  fs.symlinkSync(path.join(rootDir, 'node_modules'), path.join(scanDir, 'node_modules'), 'junction')
  checker.init({
    start: scanDir,
    production: true,
    development: false,
    direct: true,
    excludePackages: 'file-icons@2.1.47', // file-icons is under MIT License, but license-checker shows no license.
    json: true,
    onlyAllow: 'Unlicense;WTFPL;ISC;MIT;BSD;ISC;Apache-2.0;MIT*;Apache;Apache*;BSD*;CC0-1.0;CC-BY-4.0;CC-BY-3.0',
    customPath: {
      licenses: '',
      licenseText: 'none'
    }
  }, function (err, packages) {
    fs.rmSync(scanDir, { recursive: true, force: true })
    callback(err, packages, checker)
  })
}

// Check that all production dependencies are allowed.
const validateLicenses = rootDir => {
  getLicenses(rootDir, (err, packages, checker) => {
    if (err) {
      console.log(`[ERROR] ${err}`)
      process.exit(1)
    }
    console.log(checker.asSummary(packages))
  })
}

export default {
  getLicenses: getLicenses,
  validateLicenses: validateLicenses
}
