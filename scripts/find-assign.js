const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115';
const userId = '2d78b860-9eb7-4336-a231-f150d37d1cb4';

async function test() {
    const endpoints = [
        { ep: `/api/departments/${deptId}/members`, method: 'post' },
        { ep: `/api/departments/add-member`, method: 'post' },
        { ep: `/api/departments/${deptId}/users`, method: 'post' },
        { ep: `/api/departments/${deptId}/assign`, method: 'post' }
    ];

    for (const item of endpoints) {
        try {
            console.log(`Testing ${item.method.toUpperCase()} ${item.ep}...`);
            const res = await axios({
                method: item.method,
                url: `https://urni-project-backend-44bx.onrender.com${item.ep}`,
                data: { userId: userId, departmentId: deptId, user_id: userId, department_id: deptId },
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log(`✅ Success: ${res.status}`);
            return;
        } catch (e) {
            console.log(`❌ Failed: ${e.response ? e.response.status : e.message}`);
        }
    }
}

test();
