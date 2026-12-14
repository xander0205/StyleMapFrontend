// Configuracion dinamica sobre app.json (Fase 11, preproductivo). No guarda secretos.
// - EAS_PROJECT_ID (o extra.eas.projectId en app.json, lo escribe `eas init`): proyecto de Expo para push y EAS Update.
// - GOOGLE_SERVICES_JSON (variable de tipo archivo en EAS) o ./google-services.json: Firebase, necesario para que la APK
//   reciba push en Android. Si no existe, la app compila igual pero sin push remoto.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const projectId = process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId;
  const localGoogle = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localGoogle) ? './google-services.json' : undefined);
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
    extra: { ...config.extra, eas: { ...config.extra?.eas, ...(projectId ? { projectId } : {}) } },
    ...(projectId ? { updates: { ...config.updates, url: `https://u.expo.dev/${projectId}` } } : {}),
  };
};
