// BUZIOS_ENV_FILE permite compilar contra otro backend (p. ej. el laboratorio local) sin tocar .env, que siempre
// apunta a buziosflow. Una build hecha así no debe distribuirse.
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: process.env.BUZIOS_ENV_FILE || '.env',
        safe: false,
        allowUndefined: false,
      },
    ],
  ],
};
