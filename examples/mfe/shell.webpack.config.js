// shell (React 18 + MUI v7): owns tokens.css, the MUI CSS variables and the color scheme.
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');
const deps = require('./package.json').dependencies;

module.exports = {
  // ...entry/output/loaders as today
  plugins: [
    new ModuleFederationPlugin({
      name: 'shell',
      remotes: {
        orders: 'orders@/mfe/orders/remoteEntry.js',          // React 18 + MUI v7
        legacyReports: 'legacyReports@/mfe/reports/remoteEntry.js', // React 17 + MUI v4 (transition)
      },
      shared: {
        react: { singleton: true, requiredVersion: deps.react },
        'react-dom': { singleton: true, requiredVersion: deps['react-dom'] },
        '@mui/material': { singleton: true, requiredVersion: deps['@mui/material'] },
        '@emotion/react': { singleton: true, requiredVersion: deps['@emotion/react'] },
        '@emotion/styled': { singleton: true, requiredVersion: deps['@emotion/styled'] },
        '@ips/ui-library': { singleton: true, requiredVersion: deps['@ips/ui-library'] },
        // Pure data, ~9KB: shared to avoid duplicates, NOT a singleton (an MFE may run a newer minor).
        '@ips/design-tokens': { requiredVersion: deps['@ips/design-tokens'] },
      },
    }),
  ],
};
