const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878'; // Example user ID from user's request
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115'; // Tbs

async function test_patch() {
    try {
        console.log(`Testing PATCH /api/departments/remove-user...`);
        const res = await axios({
            method: 'patch',
            url: `https://urni-project-backend-44bx.onrender.com/api/departments/remove-user`,
            data: { departmentId: deptId, userId: userId },
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ SUCCESS on PATCH: ${res.status}`);
        console.log(JSON.stringify(res.data));
    } catch (err) {
        console.log(`❌ FAILED on PATCH: ${err.response ? err.response.status : err.message}`);
        if (err.response?.data) console.log(JSON.stringify(err.response.data));
    }
}

test_patch();
