const fs = require('fs');
const https = require('https');
const path = require('path');

let html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('style.css', 'utf8');
const js = fs.readFileSync('game.js', 'utf8');

// Only replace if not already replaced
if (html.includes('<link rel="stylesheet" href="style.css">')) {
    html = html.replace('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
}
if (html.includes('<script src="game.js"></script>')) {
    html = html.replace('<script src="game.js"></script>', `<script>\n${js}\n</script>`);
}

fs.writeFileSync('index.html', html, 'utf8');

const files = {
  "index.html": { content: html },
  "package.json": { content: JSON.stringify({
      name: "bus-running-game-fixed",
      main: "index.html",
      scripts: { start: "serve" },
      dependencies: { "serve": "^14.0.0" }
  })}
};

const payload = JSON.stringify({ files });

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
        console.error("Error parsing validation:", data);
    }
  });
});

req.on('error', e => console.error(e));
req.write(payload);
req.end();
