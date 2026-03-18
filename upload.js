const https = require('https');
const fs = require('fs');
const path = require('path');

const files = {
  "index.html": { content: fs.readFileSync(path.join(__dirname, "index.html"), "utf-8") },
  "style.css": { content: fs.readFileSync(path.join(__dirname, "style.css"), "utf-8") },
  "game.js": { content: fs.readFileSync(path.join(__dirname, "game.js"), "utf-8") },
  "package.json": { content: JSON.stringify({
      name: "bus-running-game",
      main: "index.html",
      scripts: { start: "serve" },
      dependencies: { "serve": "^14.0.0" }
  })}
};

const payload = JSON.stringify({
  files: files
});

const options = {
  hostname: 'codesandbox.io',
  path: '/api/v1/sandboxes/define?json=1',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  }
};

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => {
    try {
        const json = JSON.parse(data);
        console.log(json.sandbox_id);
    } catch(e) {
        console.error("Error parsing response:", data);
    }
  });
});

req.on('error', e => console.error(e));
req.write(payload);
req.end();
