module.exports = {
  apps: [{
    name: 'backend',
    cwd: '/home/ubuntu/workspace/backend/build',
    script: './src/app.js',
    env: {
      NODE_ENV: 'production',
      NODE_CONFIG_STRICT_MODE: '1',
      NODE_APP_INSTANCE: '',
    },
  }],
};
