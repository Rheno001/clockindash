const https = require('https');

// Test if the DELETE endpoint exists for departments
const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
const baseUrl = 'urni-project-backend.onrender.com';

function makeRequest(method, path, token) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: baseUrl,
            path: path,
            method: method,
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
                resolve({
                    status: res.statusCode,
                    statusText: res.statusMessage,
                    data: data,
                    headers: res.headers
                });
            });
        });

        req.on('error', (e) => {
            reject(e);
        });

        req.end();
    });
}

async function testDeleteEndpoint() {
    console.log("=== Testing Department DELETE Endpoint ===\n");

    try {
        // First, get the list of departments to find a valid ID
        console.log("Step 1: Fetching departments list...");
        const listResponse = await makeRequest('GET', '/api/departments', token);
        console.log(`Status: ${listResponse.status}`);

        if (listResponse.status === 200) {
            const departments = JSON.parse(listResponse.data);
            const deptList = Array.isArray(departments) ? departments : departments.data;

            if (deptList && deptList.length > 0) {
                const testDept = deptList[0];
                console.log(`\nFound department: ${testDept.name} (ID: ${testDept.id})`);

                // Try different DELETE endpoint variations
                console.log("\n=== Testing Different DELETE Endpoint Formats ===\n");

                // Test 1: Standard REST endpoint
                console.log("Test 1: DELETE /api/departments/:id");
                const test1 = await makeRequest('DELETE', `/api/departments/${testDept.id}`, token);
                console.log(`Status: ${test1.status} - ${test1.statusText}`);
                console.log(`Response: ${test1.data.substring(0, 200)}`);

                if (test1.status === 404) {
                    // Test 2: Try with /delete suffix
                    console.log("\nTest 2: DELETE /api/departments/:id/delete");
                    const test2 = await makeRequest('DELETE', `/api/departments/${testDept.id}/delete`, token);
                    console.log(`Status: ${test2.status} - ${test2.statusText}`);
                    console.log(`Response: ${test2.data.substring(0, 200)}`);
                }

                if (test1.status === 404) {
                    // Test 3: Try POST with delete action
                    console.log("\nTest 3: POST /api/departments/:id/delete");
                    const test3 = await makeRequest('POST', `/api/departments/${testDept.id}/delete`, token);
                    console.log(`Status: ${test3.status} - ${test3.statusText}`);
                    console.log(`Response: ${test3.data.substring(0, 200)}`);
                }

                // Check if there's a general pattern in the API
                console.log("\n=== Checking Other Endpoints for Pattern ===\n");

                console.log("Testing Branch DELETE (for comparison):");
                const branchListResponse = await makeRequest('GET', '/api/branches', token);
                if (branchListResponse.status === 200) {
                    const branches = JSON.parse(branchListResponse.data);
                    const branchList = Array.isArray(branches) ? branches : branches.data;
                    if (branchList && branchList.length > 0) {
                        const testBranch = branchList[0];
                        console.log(`Testing DELETE /api/branches/${testBranch.id}`);
                        const branchDeleteTest = await makeRequest('DELETE', `/api/branches/${testBranch.id}`, token);
                        console.log(`Status: ${branchDeleteTest.status} - ${branchDeleteTest.statusText}`);
                        console.log(`Response: ${branchDeleteTest.data.substring(0, 200)}`);
                    }
                }

            } else {
                console.log("\nNo departments found to test with.");
            }
        } else {
            console.log(`Failed to get departments list. Status: ${listResponse.status}`);
            console.log(`Response: ${listResponse.data}`);
        }

    } catch (error) {
        console.error("Error during testing:", error.message);
    }

    console.log("\n=== Summary ===");
    console.log("If all DELETE tests returned 404, it means:");
    console.log("1. The backend doesn't have a DELETE endpoint for departments");
    console.log("2. You may need to contact the backend team to implement it");
    console.log("3. OR there might be a different endpoint pattern being used");
}

testDeleteEndpoint();
