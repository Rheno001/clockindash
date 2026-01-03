const https = require('https');

// This script helps you login as an admin user and get the authentication token

const baseUrl = 'urni-project-backend.onrender.com';

function makePostRequest(path, payload) {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(payload);

        const options = {
            hostname: baseUrl,
            path: path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(postData)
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

        req.write(postData);
        req.end();
    });
}

async function loginAsAdmin() {
    console.log("=== Admin Login Helper ===\n");

    // Try to login with admin credentials
    // You need to replace these with actual admin credentials
    const adminCredentials = {
        email: "admin@urni.com", // Replace with actual admin email
        password: "your-admin-password" // Replace with actual admin password
    };

    try {
        console.log("Attempting to login as admin...");
        const response = await makePostRequest('/api/auth/login', adminCredentials);

        console.log(`Status: ${response.status}`);

        if (response.status === 200) {
            const data = JSON.parse(response.data);
            console.log("\n✅ Login successful!");
            console.log("\nToken (copy this for department creation):");
            console.log(data.token);
            console.log("\nUser Info:");
            console.log(JSON.stringify(data.user, null, 2));

            return data.token;
        } else {
            console.log("\n❌ Login failed!");
            console.log("Response:", response.data);
            return null;
        }
    } catch (error) {
        console.error("Error during login:", error.message);
        return null;
    }
}

// If you want to create a department after getting the token
async function createDepartmentWithToken(token, departmentName) {
    const https = require('https');

    return new Promise((resolve, reject) => {
        const postData = JSON.stringify({ name: departmentName });

        const options = {
            hostname: baseUrl,
            path: '/api/departments',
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
                console.log(`\nDepartment Creation Status: ${res.statusCode}`);
                console.log("Response:", data);
                resolve({ status: res.statusCode, data: data });
            });
        });

        req.on('error', (e) => {
            reject(e);
        });

        req.write(postData);
        req.end();
    });
}

// Main execution
async function run() {
    const token = await loginAsAdmin();

    if (token) {
        console.log("\n=== Testing Department Creation ===");
        // Uncomment the line below and replace the department name to test creation
        // await createDepartmentWithToken(token, "Test Department");
    }
}

run();
