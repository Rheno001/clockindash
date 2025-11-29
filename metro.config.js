// Metro configuration to allow resolving .cjs files (axios may ship .cjs)
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Ensure Metro resolves .cjs files used by some npm packages (like axios)
config.resolver.sourceExts = config.resolver.sourceExts.concat(["cjs"]);

module.exports = config;
