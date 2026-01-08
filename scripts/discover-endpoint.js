const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = '15e71d11-6332-41c4-9d7e-7533795e51e4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878';

async function test() {
    const endpoints = [
        `/api/departments/set-head`,
        `/api/departments/${deptId}/set-head`,
        `/api/departments/${deptId}/head`,
        `/api/departments/head`,
        `/api/departments/update-head`
    ];

    for (const ep of endpoints) {
        const url = `https://urni-project-backend-44bx.onrender.com${ep}`;
        try {
            console.log(`Testing POST ${url}...`);
            const res = await axios.post(url, {
                department_id: deptId,
                user_id: userId,
                userId: userId // try both
            }, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 5000
            });
            console.log(`✅ Success on ${ep}: ${res.status}`);
            console.log(JSON.stringify(res.data));
            return;
        } catch (err) {
            console.log(`❌ Failed on ${ep}: ${err.response ? err.response.status : err.message}`);
        }
    }
}

test();
