// Windows installer config (spec section 10). electron-builder writes to release/ (scratch);
// scripts/collect-installer.mjs then copies Sketchmon Setup <version>.exe to the repo's build/ folder.
// JS rather than YAML so we can pin electronVersion to the installed Electron: npm workspaces
// hoist it to the repo root, where electron-builder doesn't always look for it.

const electronVersion = require(require.resolve('electron/package.json', { paths: [__dirname] })).version;

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.sketchmon.app',
  productName: 'Sketchmon',
  copyright: 'Copyright © 2026 Sketchmon Team',
  electronVersion,

  directories: {
    output: 'release',
    buildResources: 'build', // icon.ico lives here
  },
  files: ['dist/**/*', 'web/**/*', 'package.json', '!**/*.map'],
  asar: true,

  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'build/icon.ico',
  },
  nsis: {
    oneClick: false,
    perMachine: false, // per-user install: no admin prompt
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: 'Sketchmon',
    artifactName: '${productName} Setup ${version}.${ext}',
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
  },
};
