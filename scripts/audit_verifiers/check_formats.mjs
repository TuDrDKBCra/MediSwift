import fs from 'fs';
import path from 'path';

const acheCat = JSON.parse(fs.readFileSync('public/ache-swift/cie10-catalog-es.json', 'utf8'));
const mediswiftCat = JSON.parse(fs.readFileSync('public/data/cie10-catalog.json', 'utf8'));

console.log('Ache-Swift entry format:', acheCat.entries[0]);
console.log('MediSwift entry format:', mediswiftCat[0]);
