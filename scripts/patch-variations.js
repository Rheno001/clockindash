const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = '15e71d11-6332-41c4-9d7e-7533795e51e4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878';

async function test() {
    const url = 'https://urni-project-backend-44bx.onrender.com/api/departments/set-head';
    const variations = [
        { department_id: deptId, user_id: userId },
        { departmentId: deptId, userId: userId },
        { id: deptId, userId: userId },
        { department_id: deptId, head_id: userId },
        { departmentId: deptId, headId: userId }
    ];

    for (const v of variations) {
        try {
            console.log(`Testing variation: ${JSON.stringify(v)}`);
            const res = await axios.patch(url, v, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 10000
            });
            console.log(`✅ SUCCESS: ${res.status}`);
            console.log(JSON.stringify(res.data));
            return;
        } catch (err) {
            console.log(`❌ FAILED: ${err.response ? err.response.status : err.message}`);
            if (err.response?.data) console.log(JSON.stringify(err.response.data));
        }
    }
}

test();
