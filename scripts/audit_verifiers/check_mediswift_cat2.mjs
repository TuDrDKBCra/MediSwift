import fs from 'fs';
const mediswiftCat = JSON.parse(fs.readFileSync('public/data/cie10-catalog.json', 'utf8'));
console.log('Sample entry:', mediswiftCat.entries[0]);
