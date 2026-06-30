const fetch = require('node:fetch');

async function test() {
  console.log("Triggering research API call for Apple...");
  try {
    const res = await fetch('http://localhost:3000/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: 'Apple' })
    });
    const text = await res.text();
    console.log("RESPONSE RECEIVED:");
    console.log(text.slice(0, 1000));
    console.log("...truncated...");
    console.log("Last 500 chars:");
    console.log(text.slice(-500));
  } catch (err) {
    console.error("ERROR:", err);
  }
}

test();
