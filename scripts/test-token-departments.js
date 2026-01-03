const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
const baseUrl = 'urni-project-backend.onrender.com';

function makeRequest(path) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: baseUrl,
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

function decodeToken(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (e) {
        return "Invalid Token Format";
    }
}

async function run() {
    console.log("=== Testing Token for Department Information ===\n");

    // 1. Decode Token to check validity
    console.log("Token Payload:");
    const payload = decodeToken(token);
    console.log(JSON.stringify(payload, null, 2));

    if (payload.exp) {
        const expDate = new Date(payload.exp * 1000);
        console.log(`Token Expires: ${expDate.toLocaleString()}`);
        if (new Date() > expDate) {
            console.log("❌ WARNING: Token has expired!");
        } else {
            console.log("✅ Token is not expired.");
        }
    }

    // 2. Try to fetch departments
    console.log("\nFetching Departments...");
    try {
        const response = await makeRequest('/api/departments');
        console.log(`Status: ${response.status}`);
        console.log("Response Body:", response.data);

        if (response.status === 200) {
            console.log("\n✅ Success! Token is valid and can fetch departments.");
        } else if (response.status === 401) {
            console.log("\n❌ Unauthorized: The token is invalid or the user has been deleted.");
        } else {
            console.log(`\n⚠️ Unexpected status: ${response.status}`);
        }
    } catch (error) {
        console.error("Error making request:", error.message);
    }
}

// Polyfill for atob in Node.js environment if needed (older node versions)
if (typeof atob === 'undefined') {
    global.atob = function (b64Encoded) {
        return Buffer.from(b64Encoded, 'base64').toString('binary');
    };
}

run();
