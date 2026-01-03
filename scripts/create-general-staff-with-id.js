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
    console.log("--- Creating GENERAL_STAFF User with Specific ID ---");

    try {
        // 1. Try to register a temporary ADMIN user to get a token
        // We'll try without a branch_id first, assuming maybe we can register as admin without it?
        // Or maybe we can't. If we can't, we are stuck unless we know a branch ID.
        // Let's try to guess a branch ID? No, that's brittle.
        // Let's try to register without branch_id.

        console.log("\n1. Registering temporary Admin user...");
        const tempTimestamp = Date.now();
        const tempAdmin = {
            name: `Temp Admin ${tempTimestamp}`,
            email: `tempadmin${tempTimestamp}@example.com`,
            password: "password123",
            role: "ADMIN",
            phone: "1111111111",
            dob: "1990-01-01",
            department: "Management"
            // No branch_id
        };

        let adminToken = null;
        let branchId = null;

        const adminRegRes = await makeRequest('/api/auth/register', 'POST', tempAdmin);
        console.log(`Admin Registration Status: ${adminRegRes.status}`);

        if (adminRegRes.status === 201 || adminRegRes.status === 200) {
            const data = JSON.parse(adminRegRes.data);
            adminToken = data.token || data.accessToken || (data.data && data.data.token);
            console.log("✅ Temporary Admin registered. Token obtained.");
        } else {
            console.log("❌ Failed to register temporary Admin without branch_id.");
            console.log(`Response: ${adminRegRes.data}`);

            // If it failed, maybe we need a branch ID. 
            // Since we can't fetch branches without a token, and we can't get a token without registering (which needs a branch),
            // we have a chicken-and-egg problem unless there is a public endpoint for branches or a default branch.
            // Let's try to fetch branches without a token again, just in case.
            console.log("Retrying fetch branches without token...");
            const publicBranchRes = await makeRequest('/api/branches');
            if (publicBranchRes.status === 200) {
                const data = JSON.parse(publicBranchRes.data);
                const branches = Array.isArray(data) ? data : (data.data || []);
                if (branches.length > 0) {
                    branchId = branches[0].id;
                    console.log(`Found Branch (Public): ${branches[0].name} (${branchId})`);

                    // Now register admin WITH branch
                    tempAdmin.branch_id = branchId;
                    const adminRegRes2 = await makeRequest('/api/auth/register', 'POST', tempAdmin);
                    if (adminRegRes2.status === 201 || adminRegRes2.status === 200) {
                        const data2 = JSON.parse(adminRegRes2.data);
                        adminToken = data2.token || data2.accessToken || (data2.data && data2.data.token);
                        console.log("✅ Temporary Admin registered with branch.");
                    }
                }
            }
        }

        if (!adminToken && !branchId) {
            console.log("Could not obtain admin token or branch ID. Aborting.");
            return;
        }

        // If we have a token but no branch ID (e.g. registered without branch), fetch branches now
        if (adminToken && !branchId) {
            console.log("\n2. Fetching Branches with new Admin Token...");
            const branchRes = await makeRequest('/api/branches', 'GET', null, adminToken);
            if (branchRes.status === 200) {
                const data = JSON.parse(branchRes.data);
                const branches = Array.isArray(data) ? data : (data.data || []);
                if (branches.length > 0) {
                    branchId = branches[0].id;
                    console.log(`Found Branch: ${branches[0].name} (${branchId})`);
                }
            }
        }

        if (!branchId) {
            console.log("Still no branch ID. Cannot register target user.");
            return;
        }

        // 3. Register Target User
        const targetId = "118f001-cb43-489e-a953-0ebc71d7a878";
        const timestamp = Date.now();
        const newUser = {
            id: targetId,
            name: `Staff User ${timestamp}`,
            email: `staff${timestamp}@example.com`,
            password: "password123",
            role: "GENERAL_STAFF",
            phone: "0987654321",
            dob: "1995-05-05",
            department: "Operations",
            branch_id: branchId
        };

        console.log(`\n3. Registering target user with ID: ${targetId}...`);
        const regRes = await makeRequest('/api/auth/register', 'POST', newUser);
        console.log(`Status: ${regRes.status}`);
        console.log(`Body: ${regRes.data}`);

        if (regRes.status === 201 || regRes.status === 200) {
            console.log("\n✅ User created successfully!");
            const data = JSON.parse(regRes.data);
            console.log("Response Data:", data);
        } else {
            console.log("\n❌ Registration failed.");
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
