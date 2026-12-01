// Modern remote (React 18 + MUI v7). Same singletons as the shell; never ships its own tokens.css in production.
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');
const deps = require('./package.json').dependencies;

module.exports = {
  plugins: [
    new ModuleFederationPlugin({
      name: 'orders',
      filename: 'remoteEntry.js',
      exposes: { './mount': './src/mount.tsx' },
      shared: {
        react: { singleton: true, requiredVersion: deps.react },
        'react-dom': { singleton: true, requiredVersion: deps['react-dom'] },
        '@mui/material': { singleton: true, requiredVersion: deps['@mui/material'] },
        '@emotion/react': { singleton: true, requiredVersion: deps['@emotion/react'] },
        '@emotion/styled': { singleton: true, requiredVersion: deps['@emotion/styled'] },
        '@ips/ui-library': { singleton: true, requiredVersion: deps['@ips/ui-library'] },
        '@ips/design-tokens': { requiredVersion: deps['@ips/design-tokens'] },
      },
    }),
  ],
};
