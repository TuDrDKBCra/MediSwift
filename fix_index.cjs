const fs = require('fs');
let text = fs.readFileSync('index.html', 'utf-8');
text = text.replace(/<script>window\.__webpack_public_path__ = '\/';<\/script>\r?\n\s*<\/script>/, '<script>window.__webpack_public_path__ = "/";</script>');
fs.writeFileSync('index.html', text, 'utf-8');
