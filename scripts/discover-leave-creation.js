const axios = require('axios');
const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImZlMzY4NDI4LTliYjgtNDQzMi04NjIwLTEyNzk5NzBhYzk0OSIsImlhdCI6MTc2Nzg2Mzg2MywiZXhwIjoxNzcwNDU1ODYzfQ.sl5Vg7vRWBqV_K-3qewfqRvuNe-cg3AKKR4clUeF5s0';

const payload = {
    type: 'ANNUAL',
    reason: 'Vacation',
    start_date: '2025-12-01',
    end_date: '2025-12-10'
};

const baseUrl = 'https://urni-project-backend-44bx.onrender.com';

async function test() {
    const endpoints = [
        '/api/leave',
        '/api/leaves',
        '/api/attendance/leave',
        '/api/attendance/leaves',
        '/api/leave/create',
        '/api/attendance/leave/create'
    ];

    for (const ep of endpoints) {
        try {
            console.log(`Testing POST ${baseUrl}${ep}...`);
            const res = await axios.post(`${baseUrl}${ep}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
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
