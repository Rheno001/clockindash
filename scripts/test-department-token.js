const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
const baseUrl = "https://urni-project-backend.onrender.com";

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
    console.log("--- Testing Department Endpoints ---");

    try {
        // 1. Get All Departments
        console.log("\n1. Fetching All Departments (/api/departments)...");
        const depts = await makeRequest('/api/departments');
        console.log(`Status: ${depts.status}`);
        console.log(`Body: ${depts.data.substring(0, 500)}...`); // Truncate if long

        // 2. Get User Info (to check department of this token)
        // Since we don't have a direct 'me' endpoint in the snippets, we'll try to find the user in the all users list if possible, 
        // or just check if the token works for general user fetching.
        console.log("\n2. Fetching All Users (/api/users)...");
        const users = await makeRequest('/api/users');
        console.log(`Status: ${users.status}`);

        if (users.status === 200) {
            try {
                const usersData = JSON.parse(users.data);
                const userList = Array.isArray(usersData) ? usersData : usersData.data;
                const myId = "2118f001-cb43-489e-a953-0ebc71d7a878";
                const me = userList.find(u => u.id === myId);
                if (me) {
                    console.log("\nFound User for Token:");
                    console.log(JSON.stringify(me, null, 2));
                } else {
                    console.log("\nUser for token not found in the list.");
                }
            } catch (e) {
                console.log("Error parsing users response");
            }
        }

    } catch (error) {
        console.error("Error executing requests:", error);
    }
}

run();
