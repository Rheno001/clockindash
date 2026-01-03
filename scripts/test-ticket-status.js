const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";

function makeRequest(path) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'urni-project-backend.onrender.com',
            path: path,
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                resolve({ status: res.statusCode, data: data });
            });
        });

        req.on('error', (e) => {
            reject(e);
        });

        req.end();
    });
}

async function run() {
    console.log("--- Testing Ticket Status ---");

    try {
        // 1. Get My Tickets
        console.log("\n1. Fetching My Tickets (/api/tickets/my-tickets)...");
        const res = await makeRequest('/api/tickets/my-tickets');
        console.log(`Status: ${res.status}`);

        if (res.status === 200) {
            const data = JSON.parse(res.data);
            const tickets = Array.isArray(data) ? data : (data.data || []);

            console.log(`\nFound ${tickets.length} tickets.`);

            tickets.forEach(t => {
                console.log(`\nTicket ID: ${t.id}`);
                console.log(`Title: ${t.title}`);
                console.log(`Status: ${t.status}`);
                console.log(`Priority: ${t.priority || t.severity}`);
            });
        } else {
            console.log(`\nFailed to fetch tickets. Body: ${res.data}`);
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
