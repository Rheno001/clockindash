const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';
const deptId = '15e71d11-6332-41c4-9d7e-7533795e51e4';
const userId = '2118f001-cb43-489e-a953-0ebc71d7a878';

async function test() {
    const url = `https://urni-project-backend-44bx.onrender.com/api/departments/set-head`;
    const variations = [
        { department_id: deptId, user_id: userId },
        { id: deptId, head_id: userId },
        { departmentId: deptId, userId: userId },
        { departmentId: deptId, headId: userId }
    ];

    for (const v of variations) {
        try {
            console.log(`Testing variation: ${JSON.stringify(v)}`);
            const res = await axios.post(url, v, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 5000
            });
            console.log(`✅ Success: ${res.status}`);
            console.log(JSON.stringify(res.data));
            return;
        } catch (err) {
            console.log(`❌ Failed: ${err.response ? err.response.status : err.message}`);
            if (err.response && err.response.status === 400) {
                console.log(`Data: ${JSON.stringify(err.response.data)}`);
            }
        }
    }

    // Test if it's a PATCH to /api/departments/:id
    console.log(`Testing PATCH /api/departments/${deptId}...`);
    try {
        const res = await axios.patch(`https://urni-project-backend-44bx.onrender.com/api/departments/${deptId}`, {
            head_id: userId
        }, { headers: { Authorization: `Bearer ${token}` } });
        console.log(`✅ Success PATCH: ${res.status}`);
    } catch (err) {
        console.log(`❌ Failed PATCH: ${err.response ? err.response.status : err.message}`);
    }
}

test();
