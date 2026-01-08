const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = '15e71d11-6332-41c4-9d7e-7533795e51e4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878';

async function test() {
    const urls = [
        `/api/departments/${deptId}/head`,
        `/api/departments/${deptId}/set-head`,
        `/api/departments/set-head`,
        `/api/departments/head`,
        `/api/departments/${deptId}`
    ];

    const methods = ['post', 'put', 'patch'];

    for (const ep of urls) {
        for (const method of methods) {
            const url = `https://urni-project-backend-44bx.onrender.com${ep}`;
            try {
                console.log(`Testing ${method.toUpperCase()} ${url}...`);
                const res = await axios({
                    method: method,
                    url: url,
                    data: {
                        department_id: deptId,
                        user_id: userId,
                        head_id: userId,
                        headId: userId,
                        userId: userId
                    },
                    headers: { Authorization: `Bearer ${token}` },
                    timeout: 5000
                });
                console.log(`✅ SUCCESS on ${method.toUpperCase()} ${ep}: ${res.status}`);
                console.log(JSON.stringify(res.data));
                return;
            } catch (err) {
                const status = err.response ? err.response.status : err.message;
                if (status !== 404 && status !== 405) {
                    console.log(`⚠️ Potential match on ${method.toUpperCase()} ${ep}: ${status}`);
                    if (err.response?.data) console.log(JSON.stringify(err.response.data));
                } else {
                    console.log(`❌ ${method.toUpperCase()} ${ep}: ${status}`);
                }
            }
        }
    }
}

test();
