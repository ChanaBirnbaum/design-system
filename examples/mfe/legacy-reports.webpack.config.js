// Legacy remote (React 17 + MUI v4). Bundles its own React/MUI in a separate share scope so it can
// never receive the shell's React 18. It exposes a framework-agnostic mount(el) instead of a component.
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');
const deps = require('./package.json').dependencies;

module.exports = {
  plugins: [
    new ModuleFederationPlugin({
      name: 'legacyReports',
      filename: 'remoteEntry.js',
      exposes: { './mount': './src/mount.jsx' },
      shareScope: 'legacy',
      shared: {
        react: { singleton: true, requiredVersion: deps.react, shareScope: 'legacy' },
        'react-dom': { singleton: true, requiredVersion: deps['react-dom'], shareScope: 'legacy' },
        '@material-ui/core': { singleton: true, requiredVersion: deps['@material-ui/core'], shareScope: 'legacy' },
      },
    }),
  ],
};
