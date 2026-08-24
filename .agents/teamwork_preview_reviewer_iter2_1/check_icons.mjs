import fs from 'fs';

const content = fs.readFileSync('public/ui-design-studio.html', 'utf8');

const iconMatches = content.match(/class=["'][^"']*icon[^"']*["']/gi) || [];
console.log('Icon classes count:', iconMatches.length);
console.log('Sample icon classes:', iconMatches.slice(0, 15));

const emojis = content.match(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu) || [];
console.log('Emoji / Unicode symbol count:', emojis.length);
console.log('Unique symbols:', [...new Set(emojis)]);
