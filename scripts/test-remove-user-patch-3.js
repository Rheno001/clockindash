const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';
const userId = '2d78b860-9eb7-4336-a231-f150d37d1cb4'; // Joel
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115'; // Tbs

async function test(method) {
    try {
        console.log(`Testing ${method.toUpperCase()} /api/departments/remove-user (userId + departmentId)...`);
        const res = await axios({
            method: method,
            url: `https://urni-project-backend-44bx.onrender.com/api/departments/remove-user`,
            data: { departmentId: deptId, userId: userId },
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ SUCCESS on ${method}: ${res.status}`);
        console.log(JSON.stringify(res.data));
    } catch (err) {
        console.log(`❌ FAILED on ${method}: ${err.response ? err.response.status : err.message}`);
        if (err.response?.data) console.log(JSON.stringify(err.response.data));
    }
}

async function run() {
    await test('patch');
}

run();
