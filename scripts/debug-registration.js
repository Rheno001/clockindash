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
    console.log("--- Debugging Registration ---");

    try {
        // 1. Fetch Branches
        console.log("\n1. Fetching Branches...");
        const branchRes = await makeRequest('/api/branches');
        console.log(`Branch Status: ${branchRes.status}`);
        console.log(`Branch Body: ${branchRes.data}`);

        let branchId;
        if (branchRes.status === 200) {
            try {
                const data = JSON.parse(branchRes.data);
                const branches = Array.isArray(data) ? data : (data.data || []);
                if (branches.length > 0) {
                    branchId = branches[0].id;
                    console.log(`Found Branch: ${branches[0].name} (${branchId})`);
                }
            } catch (e) {
                console.log("Error parsing branch data");
            }
        }

        // 2. Try to Create Branch if none found (Optimistic)
        if (!branchId) {
            console.log("\nNo branches found. Attempting to create one (without token)...");
            const newBranch = {
                name: "Headquarters",
                location_address: "123 Main St",
                location_city: "Lagos",
                location_state: "Lagos",
                location_country: "Nigeria"
            };
            const createRes = await makeRequest('/api/branches', 'POST', newBranch);
            console.log(`Create Branch Status: ${createRes.status}`);
            console.log(`Create Branch Body: ${createRes.data}`);

            if (createRes.status === 201 || createRes.status === 200) {
                const data = JSON.parse(createRes.data);
                branchId = data.id || (data.data && data.data.id);
                console.log(`Created Branch ID: ${branchId}`);
            }
        }

        // 3. Register User (if we have a branch or want to try without)
        const timestamp = Date.now();
        const newUser = {
            name: `Test User ${timestamp}`,
            email: `test${timestamp}@example.com`,
            password: "password123",
            role: "ADMIN",
            phone: "1234567890",
            dob: "1990-01-01",
            department: "IT",
            branch_id: branchId // Might be undefined
        };

        console.log(`\n3. Registering user: ${newUser.email}...`);
        const regRes = await makeRequest('/api/auth/register', 'POST', newUser);
        console.log(`Status: ${regRes.status}`);
        console.log(`Body: ${regRes.data}`);

        if (regRes.status === 201 || regRes.status === 200) {
            const data = JSON.parse(regRes.data);
            const token = data.token || data.accessToken || (data.data && data.data.token);
            if (token) {
                console.log("\n✅ SUCCESS! New Token:");
                console.log(token);
            }
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
