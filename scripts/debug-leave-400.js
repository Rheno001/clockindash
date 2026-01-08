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
    try {
        console.log(`Testing POST ${baseUrl}/api/leave...`);
        const res = await axios.post(`${baseUrl}/api/leave`, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✅ Success: ${res.status}`);
        console.log(JSON.stringify(res.data));
    } catch (err) {
        console.log(`❌ Failed: ${err.response ? err.response.status : err.message}`);
        if (err.response) {
            console.log('Response Error:', JSON.stringify(err.response.data));
        }
    }
}

test();
