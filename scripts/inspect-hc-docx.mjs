import fs from 'fs';

const xml = fs.readFileSync(
  'public/templates/historia_clinica/_raw/word/document.xml',
  'utf8',
);

const re = /<w:sdt>([\s\S]*?)<\/w:sdt>/g;
let m;
const items = [];
while ((m = re.exec(xml))) {
  const block = m[1];
  const alias = (block.match(/<w:alias[^>]*w:val="([^"]+)"/) || [])[1];
  const tag = (block.match(/<w:tag[^>]*w:val="([^"]+)"/) || [])[1];
  const texts = [...block.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((x) => x[1]).join('');
  items.push({
    alias: alias || '',
    tag: tag || '',
    text: texts.slice(0, 100),
  });
}

console.log('total sdt blocks', items.length);
const withMeta = items.filter((i) => i.alias || i.tag);
console.log('with alias/tag', withMeta.length);
console.log(JSON.stringify(withMeta.slice(0, 100), null, 2));

// Unique aliases
const aliases = [...new Set(withMeta.map((i) => i.alias).filter(Boolean))];
console.log('\nALIASES:', aliases);
const tags = [...new Set(withMeta.map((i) => i.tag).filter(Boolean))];
console.log('TAGS:', tags);
