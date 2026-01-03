const axios = require('axios');
const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg';

const payload = {
    type: 'MEDICAL',
    reason: 'Medical appointment',
    start_date: '2025-01-15',
    end_date: '2025-01-16'
};

const baseUrl = 'https://urni-project-backend.onrender.com';

async function testEndpoints() {
    const endpoints = [
        '/api/attendance/permission',  // 401
        '/api/attendance/permissions',
        '/api/attendance/leave',       // 401
        '/api/attendance/leaves',
        '/api/permissions/create',
        '/api/leave/create'
    ];

    console.log(`Testing with token ending ...${token.slice(-10)}`);

    for (const ep of endpoints) {
        try {
            console.log(`Trying POST ${baseUrl}${ep}...`);
            const res = await axios.post(`${baseUrl}${ep}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log(`✅ Success on ${ep}!`);
            console.log(JSON.stringify(res.data, null, 2));
            return;
        } catch (err) {
            const status = err.response ? err.response.status : err.message;
            console.log(`❌ Failed on ${ep}: ${status}`);
            if (err.response && status !== 404) {
                console.log('Response:', JSON.stringify(err.response.data));
            }
        }
    }
}

testEndpoints();
