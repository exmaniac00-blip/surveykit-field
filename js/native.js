// Native Android / iOS helpers. The browser and installed PWA keep using the web APIs.
// Capacitor injects window.Capacitor in the native WebView; plugin scripts register on Capacitor.Plugins.

const plugins = () => (globalThis.Capacitor && globalThis.Capacitor.Plugins) || null;

export function isNative() {
  const C = globalThis.Capacitor;
  return !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
}

export function nativePlatform() {
  const C = globalThis.Capacitor;
  return C && typeof C.getPlatform === 'function' ? C.getPlatform() : 'web';
}

function plugin(name) {
  const p = plugins();
  if (!p || !p[name]) throw new Error(`${name} is not available in this build`);
  return p[name];
}

export async function prepareNativeShell({ onBack } = {}) {
  if (!isNative()) return;
  const P = plugins() || {};
  try { await P.StatusBar?.setStyle({ style: 'DARK' }); } catch { /* older WebView */ }
  try { await P.StatusBar?.setBackgroundColor({ color: '#0b3d91' }); } catch { /* iOS ignores colour */ }
  try { await P.SplashScreen?.hide(); } catch { /* already hidden */ }
  if (P.App && onBack) {
    await P.App.addListener('backButton', onBack);
  }
}

export async function nativePhoto(source) {
  const Camera = plugin('Camera');
  await Camera.requestPermissions({ permissions: source === 'gallery' ? ['photos'] : ['camera', 'photos'] });
  if (source === 'gallery') {
    const picked = await Camera.chooseFromGallery({ quality: 85, targetWidth: 1600, targetHeight: 1600, correctOrientation: true });
    const first = (picked.results || [])[0];
    if (!first) throw new Error('No photo selected');
    return mediaToFile(first, 'photo.jpg');
  }
  const shot = await Camera.takePhoto({ quality: 85, targetWidth: 1600, targetHeight: 1600, correctOrientation: true, saveToGallery: false, cameraDirection: 'rear' });
  return mediaToFile(shot, 'photo.jpg');
}

async function mediaToFile(media, fallbackName) {
  const url = media.webPath || media.uri;
  if (!url) throw new Error('Camera returned no image');
  const blob = await (await fetch(url)).blob();
  const name = (media.metadata && media.metadata.format) ? `photo.${media.metadata.format}` : fallbackName;
  return new File([blob], name, { type: blob.type || 'image/jpeg' });
}

export async function nativePosition() {
  const Geo = plugin('Geolocation');
  await Geo.requestPermissions({ permissions: ['location'] });
  return Geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000 });
}

export async function shareOrSaveZip(name, bytes) {
  const Filesystem = plugin('Filesystem');
  const Share = plugin('Share');
  const b64 = bytesToB64(bytes);
  const path = `exports/${name}`;
  await Filesystem.writeFile({ path, data: b64, directory: 'CACHE', recursive: true });
  const { uri } = await Filesystem.getUri({ path, directory: 'CACHE' });
  await Share.share({ title: name, files: [uri], dialogTitle: 'Share project zip' });
}

function bytesToB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
let googleReadyFor = '';

export async function nativeGoogleConnect(clientId, interactive = true) {
  if (!clientId) throw new Error('Enter your OAuth Web client ID in Settings first.');
  const GoogleSignIn = plugin('GoogleSignIn');
  if (googleReadyFor !== clientId) {
    await GoogleSignIn.initialize({ clientId, scopes: [DRIVE_SCOPE] });
    googleReadyFor = clientId;
  }
  if (!interactive) {
    const refreshed = await GoogleSignIn.authorize({ scopes: [DRIVE_SCOPE] });
    if (!refreshed || !refreshed.accessToken) throw new Error('Google Drive sign-in expired – tap Connect.');
    return refreshed.accessToken;
  }
  const result = await GoogleSignIn.signIn();
  if (result.accessToken) return result.accessToken;
  const authorised = await GoogleSignIn.authorize({ scopes: [DRIVE_SCOPE] });
  if (!authorised || !authorised.accessToken) throw new Error('Google did not return a Drive access token.');
  return authorised.accessToken;
}

export async function nativeGoogleSignOut() {
  try { await plugin('GoogleSignIn').signOut(); } catch { /* plugin missing or already signed out */ }
  googleReadyFor = '';
}
