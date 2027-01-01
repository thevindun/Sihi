const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
// The list of sites is shared with the extension, so both always follow the same rules.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../extension/content')];
module.exports = config;
