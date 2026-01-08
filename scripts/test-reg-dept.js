const axios = require('axios');

const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115';
const branchId = 'bbe89f98-e0af-4e0a-9d91-7d67988dca11';
const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';

async function test(key, value) {
    const email = `test_${Date.now()}@example.com`;
    try {
        console.log(`\nTesting registration with ${key}: ${value}...`);
        const payload = {
            name: "Test User",
            email: email,
            role: "GENERAL_STAFF",
            phone: "08012345678",
            dob: "1990-01-01",
            password: "password123",
            branch_id: branchId,
            [key]: value
        };

        await axios.post("https://urni-project-backend-44bx.onrender.com/api/auth/register", payload);
        console.log("Registration successful.");

        // Wait a bit for DB sync
        await new Promise(r => setTimeout(r, 1000));

        // Now check if they are in the department
        const res = await axios.get(`https://urni-project-backend-44bx.onrender.com/api/departments/${deptId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        const employees = res.data.data.employees.data || [];
        const found = employees.find(e => e.email === email);
        if (found) {
            console.log(`✅ SUCCESS! User linked to department using ${key}`);
            return true;
        } else {
            console.log(`❌ FAILED. User not in department using ${key}`);
            return false;
        }
    } catch (e) {
        console.log(`❌ Error testing ${key}: ${e.message}`);
        if (e.response?.data) console.log(JSON.stringify(e.response.data));
        return false;
    }
}

async function run() {
    if (await test('department_id', deptId)) return;
    if (await test('departmentId', deptId)) return;
    if (await test('department', 'Tbs')) return; // current behavior
}

run();
