const https = require('https');

function makeRequest(path, method = 'GET', body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'urni-project-backend.onrender.com',
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }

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

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function run() {
    console.log("--- Registering New User ---");

    try {
        // 1. Fetch Branches
        console.log("\n1. Fetching Branches...");
        const branchRes = await makeRequest('/api/branches');

        let branchId;
        if (branchRes.status === 200) {
            const data = JSON.parse(branchRes.data);
            const branches = Array.isArray(data) ? data : (data.data || []);
            if (branches.length > 0) {
                branchId = branches[0].id;
                console.log(`Found Branch: ${branches[0].name} (${branchId})`);
            }
        }

        if (!branchId) {
            console.log("No branches found. Cannot register.");
            return;
        }

        // 2. Register User
        const timestamp = Date.now();
        const newUser = {
            name: `Test User ${timestamp}`,
            email: `test${timestamp}@example.com`,
            password: "password123",
            role: "ADMIN", // Register as ADMIN to have full access
            phone: "1234567890",
            dob: "1990-01-01",
            department: "IT",
            branch_id: branchId
        };

        console.log(`\n2. Registering user: ${newUser.email}...`);
        const regRes = await makeRequest('/api/auth/register', 'POST', newUser);
        console.log(`Status: ${regRes.status}`);
        console.log(`Body: ${regRes.data}`);

        let token;
        if (regRes.status === 201 || regRes.status === 200) {
            const data = JSON.parse(regRes.data);
            token = data.token || data.accessToken || (data.data && data.data.token);

            if (token) {
                console.log("\n✅ SUCCESS! New Token:");
                console.log(token);

                // 3. Verify Token
                console.log("\n3. Verifying Token (Fetching My Tickets)...");
                const verifyRes = await makeRequest('/api/tickets/my-tickets', 'GET', null, token);
                console.log(`Verification Status: ${verifyRes.status}`);
            } else {
                console.log("Registered but no token found in response.");
            }
        } else {
            console.log("Registration failed.");
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
