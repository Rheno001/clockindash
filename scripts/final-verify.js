const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115';
const userId = '2d78b860-9eb7-4336-a231-f150d37d1cb4';

async function test() {
    const url = 'https://urni-project-backend-44bx.onrender.com/api/departments/set-head';
    try {
        console.log(`Testing PATCH ${url} with departmentId and userId...`);
        const res = await axios.patch(url, {
            departmentId: deptId,
            userId: userId
        }, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000
        });
        console.log(`✅ SUCCESS: ${res.status}`);
        console.log(JSON.stringify(res.data));
    } catch (err) {
        console.log(`❌ FAILED: ${err.response ? err.response.status : err.message}`);
        if (err.response?.data) console.log(JSON.stringify(err.response.data));
    }
}

test();
