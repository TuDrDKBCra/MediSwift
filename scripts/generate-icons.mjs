import fs from 'fs';
import sharp from 'sharp';

const sizes = [16, 32, 48, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512];
const inputFile = 'public/mediswift-app-icon.png';

async function generate() {
  for (const size of sizes) {
    const filename = `public/icons/icon-${size}.png`;
    // We resize and fit 'contain' so it doesn't stretch if it's not square
    await sharp(inputFile)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(filename);
    console.log(`Generated ${filename}`);
  }
  
  // Apple touch icon
  await sharp(inputFile)
      .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile('public/apple-touch-icon.png');
  console.log(`Generated apple-touch-icon.png`);
  
  // Maskable
  await sharp(inputFile)
      .resize(192, 192, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile('public/icons/icon-192-maskable.png');
      
  await sharp(inputFile)
      .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile('public/icons/icon-512-maskable.png');
      
  // Favicon pngs
  await sharp(inputFile)
      .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile('public/favicon.png');
      
  console.log("All done!");
}

generate().catch(console.error);
