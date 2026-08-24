import fs from 'fs';

const content = fs.readFileSync('public/ui-design-studio.html', 'utf8');

// Check all unique HTML tags used
const tagMatches = content.match(/<([a-z0-9\-]+)[\s>]/gi) || [];
const tags = [...new Set(tagMatches.map(t => t.replace(/[<\s>]/g, '').toLowerCase()))];
console.log('Unique HTML tags used:', tags);

// Check for unclosed tags or syntax issues in HTML
const openScript = (content.match(/<script>/gi) || []).length;
const closeScript = (content.match(/<\/script>/gi) || []).length;
console.log('Script tags (open/close):', openScript, closeScript);

const openStyle = (content.match(/<style>/gi) || []).length;
const closeStyle = (content.match(/<\/style>/gi) || []).length;
console.log('Style tags (open/close):', openStyle, closeStyle);
