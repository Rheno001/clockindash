const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';

async function test() {
    const url = 'https://urni-project-backend-44bx.onrender.com/api/departments/set-head';
    try {
        console.log(`Testing POST ${url} with token...`);
        const res = await axios.post(url, {
            department_id: "15e71d11-6332-41c4-9d7e-7533795e51e4",
            user_id: "2118f001-cb43-489e-a953-0ebc71d7a878"
        }, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000
        });
        console.log(`✅ Success: ${res.status}`);
        console.log(`Data:`, JSON.stringify(res.data, null, 2));
    } catch (err) {
        console.log(`❌ Failed: ${err.message}`);
        if (err.response) {
            console.log(`Status: ${err.response.status}`);
            console.log(`Data:`, JSON.stringify(err.response.data));
        }
    }
}

test();
