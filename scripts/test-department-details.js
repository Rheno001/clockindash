const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
// We'll try to fetch a department ID first, or use a known one if available.
// Since we don't have a known ID, we'll try to list departments first to get an ID.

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
    console.log("--- Testing Department Details ---");

    try {
        // 1. List departments to get an ID
        console.log("\n1. Listing Departments...");
        const listRes = await makeRequest('/api/departments');
        console.log(`List Status: ${listRes.status}`);

        if (listRes.status === 200) {
            const data = JSON.parse(listRes.data);
            const departments = Array.isArray(data) ? data : data.data;

            if (departments && departments.length > 0) {
                const deptId = departments[0].id;
                console.log(`\nFound Department ID: ${deptId}`);

                // 2. Get Details
                console.log(`\n2. Fetching Details for ${deptId}...`);
                const detailRes = await makeRequest(`/api/departments/${deptId}`);
                console.log(`Detail Status: ${detailRes.status}`);
                console.log(`Detail Body: ${detailRes.data}`);
            } else {
                console.log("\nNo departments found to fetch details for.");
            }
        } else {
            console.log(`\nFailed to list departments. Body: ${listRes.data}`);
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
