const fs = require("fs");
const path = require("path");
const [dest, b64] = process.argv.slice(2);
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, Buffer.from(b64, "base64").toString("utf8"), "utf8");
console.log("Wrote:", dest);
