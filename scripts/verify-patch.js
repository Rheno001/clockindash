const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = '15e71d11-6332-41c4-9d7e-7533795e51e4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878';

async function test() {
    const url = 'https://urni-project-backend-44bx.onrender.com/api/departments/set-head';
    try {
        console.log(`Testing PATCH ${url}...`);
        const res = await axios.patch(url, {
            department_id: deptId,
            user_id: userId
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
