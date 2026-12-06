/**
 * Entrada de la variante «Búzios Flow DEMO» (datos ficticios, sin red ni pagos).
 * Solo la usan scripts/demo/build-android-apk.sh (-PbuziosDemo=true) y scripts/demo/build-ios.sh (ENTRY_FILE).
 * Registra el mismo nombre de componente que index.js, que los proyectos nativos esperan.
 *
 * @format
 */

import { AppRegistry } from 'react-native';
import DemoApp from './src/demo/DemoApp';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => DemoApp);
