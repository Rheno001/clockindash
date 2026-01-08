const axios = require('axios');

async function test() {
    const urls = [
        'https://urni-project-backend.onrender.com/api/departments',
        'https://urni-project-backend-44bx.onrender.com/api/departments'
    ];

    for (const url of urls) {
        try {
            console.log(`Testing ${url}...`);
            const res = await axios.get(url, { timeout: 10000 });
            console.log(`✅ Success on ${url}: ${res.status}`);
        } catch (err) {
            console.log(`❌ Failed on ${url}: ${err.message}`);
        }
    }
}

test();
