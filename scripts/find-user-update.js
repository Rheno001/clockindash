const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const userId = '2d78b860-9eb7-4336-a231-f150d37d1cb4'; // Joel
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115'; // Tbs

async function test() {
    try {
        console.log(`Trying to assign user ${userId} to department ${deptId}...`);

        // Try common update endpoints
        const endpoints = [
            `/api/lookups/users/${userId}`,
            `/api/users/${userId}`,
            `/api/admin/users/${userId}`
        ];

        for (const ep of endpoints) {
            try {
                console.log(`Testing PATCH ${ep}...`);
                const res = await axios.patch(`https://urni-project-backend-44bx.onrender.com${ep}`, {
                    department_id: deptId,
                    departmentId: deptId // try both
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log(`✅ Success on ${ep}: ${res.status}`);
                console.log(JSON.stringify(res.data));
                return;
            } catch (e) {
                console.log(`❌ Failed on ${ep}: ${e.response ? e.response.status : e.message}`);
                if (e.response?.data) console.log(JSON.stringify(e.response.data));
            }
        }
    } catch (err) {
        console.log(err.message);
    }
}

test();
