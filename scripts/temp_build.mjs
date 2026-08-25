import fs from 'fs';
import path from 'path';

const modalsDir = path.resolve('src/components/modals');
if (!fs.existsSync(modalsDir)) {
  fs.mkdirSync(modalsDir, { recursive: true });
}
