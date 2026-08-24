import fs from 'fs';
const mediswiftCat = JSON.parse(fs.readFileSync('public/data/cie10-catalog.json', 'utf8'));
console.log('Type of mediswiftCat:', Array.isArray(mediswiftCat) ? 'Array' : typeof mediswiftCat);
if (!Array.isArray(mediswiftCat)) {
  console.log('Keys:', Object.keys(mediswiftCat));
  console.log('Sample:', Object.entries(mediswiftCat).slice(0, 3));
}
