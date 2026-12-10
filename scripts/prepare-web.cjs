// Expo exports icon fonts under assets/node_modules, which uploaders ignore.
const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../dist');
const source = path.join(root, 'assets/node_modules');
const target = path.join(root, 'assets/vendor');
if (fs.existsSync(source)) {
  if (fs.existsSync(target)) throw new Error('Export a fresh dist before preparing the web release.');
  fs.renameSync(source, target);
  const bundleDir = path.join(root, '_expo/static/js/web');
  for (const filename of fs.readdirSync(bundleDir).filter(name => name.endsWith('.js'))) {
    const file = path.join(bundleDir, filename);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('/assets/node_modules/', '/assets/vendor/'));
  }
}
const font = path.join(target, '@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts');
if (!fs.existsSync(font) || !fs.readdirSync(font).some(name => name.endsWith('.ttf'))) throw new Error('Icon font missing from release.');
fs.writeFileSync(path.join(root, 'vercel.json'), JSON.stringify({
  buildCommand: null,
  framework: null,
  rewrites: [{ source: '/((?!assets/|_expo/).*)', destination: '/index.html' }],
}, null, 2));
console.log('Prepared static release with upload-safe icon font paths.');
