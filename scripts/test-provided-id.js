const https = require('https');

// Attempt to create a department using the provided ID as a token
const providedId = "15e71d11-6332-41c4-9d7e-7533795e51e4";
const baseUrl = 'urni-project-backend.onrender.com';

function makePostRequest(path, payload, token) {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(payload);

        const options = {
            hostname: baseUrl,
            path: path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'Content-Length': Buffer.byteLength(postData)
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                resolve({ status: res.statusCode, data: data, headers: res.headers });
            });
        });

        req.on('error', (e) => {
            reject(e);
        });

        req.write(postData);
        req.end();
    });
}

function makeGetRequest(path, token) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: baseUrl,
            path: path,
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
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
    console.log("=== Testing ID: 15e71d11-6332-41c4-9d7e-7533795e51e4 ===\n");

    console.log("This ID could be:");
    console.log("1. A User ID");
    console.log("2. A Department ID");
    console.log("3. An authentication token (unlikely, but testing)\n");

    // Test 1: Try using it as an auth token to fetch user info
    console.log("--- Test 1: Using as Bearer token ---");
    try {
        const userResponse = await makeGetRequest('/api/users', providedId);
        console.log(`Status: ${userResponse.status}`);
        if (userResponse.status === 200) {
            console.log("✅ ID works as an auth token!");
            console.log("Response:", userResponse.data.substring(0, 200));
        } else if (userResponse.status === 401) {
            console.log("❌ ID is NOT a valid auth token (401 Unauthorized)");
        } else {
            console.log(`Response: ${userResponse.data}`);
        }
    } catch (error) {
        console.error("Error:", error.message);
    }

    // Test 2: Try to create a department using it as an auth token
    console.log("\n--- Test 2: Attempting to create department ---");
    try {
        const deptResponse = await makePostRequest(
            '/api/departments',
            { name: 'Test Department ' + Date.now() },
            providedId
        );
        console.log(`Status: ${deptResponse.status}`);
        if (deptResponse.status === 201 || deptResponse.status === 200) {
            console.log("✅ Department created successfully!");
            console.log("Response:", deptResponse.data);
        } else if (deptResponse.status === 401) {
            console.log("❌ ID cannot be used to create departments (401 Unauthorized)");
            console.log("You need a valid admin authentication token to create departments.");
        } else if (deptResponse.status === 403) {
            console.log("❌ ID is valid but user doesn't have admin privileges (403 Forbidden)");
        } else {
            console.log(`Response: ${deptResponse.data}`);
        }
    } catch (error) {
        console.error("Error:", error.message);
    }

    // Test 3: Check if it's a department ID
    console.log("\n--- Test 3: Checking if it's a department ID ---");
    try {
        // Use a known working token from test-department-token.js
        const workingToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";

        const deptDetailResponse = await makeGetRequest(`/api/departments/${providedId}`, workingToken);
        console.log(`Status: ${deptDetailResponse.status}`);
        if (deptDetailResponse.status === 200) {
            console.log("✅ ID is a department ID!");
            console.log("Department details:", deptDetailResponse.data);
        } else if (deptDetailResponse.status === 404) {
            console.log("❌ Not a valid department ID (404 Not Found)");
        } else {
            console.log(`Response: ${deptDetailResponse.data}`);
        }
    } catch (error) {
        console.error("Error:", error.message);
    }

    console.log("\n=== Summary ===");
    console.log("To create a department, you need to:");
    console.log("1. Login as an admin user in the app");
    console.log("2. Navigate to Department Management");
    console.log("3. Create a department using your logged-in admin account");
    console.log("\nOR");
    console.log("1. Run the get-admin-token.js script with admin credentials");
    console.log("2. Use the token it provides");
}

run();
