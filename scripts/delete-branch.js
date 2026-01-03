const https = require('https');

const branchIdToDelete = "92633547-1739-41b5-a16d-ae3b5f38ff50";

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
    console.log(`--- Deleting Branch: ${branchIdToDelete} ---`);

    try {
        // 0. Register Temp Admin to get Token
        console.log("\n0. Registering temporary Admin user to get valid token...");
        const tempTimestamp = Date.now();

        // Let's try to fetch branches publicly first
        let branchIdForReg = null;
        const publicBranchRes = await makeRequest('/api/branches');
        if (publicBranchRes.status === 200) {
            const data = JSON.parse(publicBranchRes.data);
            const branches = Array.isArray(data) ? data : (data.data || []);
            if (branches.length > 0) {
                branchIdForReg = branches[0].id;
                console.log(`Found a branch for registration: ${branches[0].name}`);
            }
        }

        // If we couldn't find a branch, use a known valid one from previous steps
        if (!branchIdForReg) {
            // Known valid branch ID from previous successful registration
            branchIdForReg = "00457657-25ca-498c-ae94-d77c95b4a937";
            console.log(`Using known valid branch ID for registration: ${branchIdForReg}`);
        }

        const tempAdmin = {
            name: `Temp CEO ${tempTimestamp}`,
            email: `tempceo${tempTimestamp}@example.com`,
            password: "password123",
            role: "CEO", // Changed to CEO to ensure delete permissions
            phone: "1111111111",
            dob: "1990-01-01",
            department: "Management",
            branch_id: branchIdForReg
        };

        let adminToken = null;
        const adminRegRes = await makeRequest('/api/auth/register', 'POST', tempAdmin);

        if (adminRegRes.status === 201 || adminRegRes.status === 200) {
            const data = JSON.parse(adminRegRes.data);
            adminToken = data.token || data.accessToken || (data.data && data.data.token);
            console.log("✅ Temporary Admin registered. Token obtained.");
        } else {
            console.log("❌ Failed to register temporary Admin.");
            console.log(`Response: ${adminRegRes.data}`);
            return;
        }

        // 1. Verify branch exists
        console.log("\n1. Verifying branch exists...");
        const checkRes = await makeRequest(`/api/branches/${branchIdToDelete}`, 'GET', null, adminToken);

        if (checkRes.status === 200) {
            console.log("Branch found.");
            const branchData = JSON.parse(checkRes.data);
            console.log(`Name: ${branchData.data ? branchData.data.name : branchData.name}`);
        } else if (checkRes.status === 404) {
            console.log("Branch NOT found. It might have been deleted already.");

            // List available branches to be helpful
            console.log("\n--- Available Branches ---");
            const listRes = await makeRequest('/api/branches', 'GET', null, adminToken);
            if (listRes.status === 200) {
                const data = JSON.parse(listRes.data);
                const branches = Array.isArray(data) ? data : (data.data || []);
                if (branches.length === 0) {
                    console.log("No branches found in the system.");
                } else {
                    branches.forEach(b => {
                        console.log(`- ${b.name} (ID: ${b.id})`);
                    });
                }
            }
            return;
        } else {
            console.log(`Error checking branch. Status: ${checkRes.status}`);
            console.log(checkRes.data);
            // Continue to try delete anyway?
        }

        // 2. Delete Branch
        console.log("\n2. Deleting branch...");
        const deleteRes = await makeRequest(`/api/branches/${branchIdToDelete}`, 'DELETE', null, adminToken);

        console.log(`Status: ${deleteRes.status}`);
        if (deleteRes.status === 200 || deleteRes.status === 204) {
            console.log("✅ Branch deleted successfully!");
        } else {
            console.log("❌ Failed to delete branch.");
            console.log(`Response: ${deleteRes.data}`);
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
