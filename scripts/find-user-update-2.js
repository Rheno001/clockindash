const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';
const userId = '2d78b860-9eb7-4336-a231-f150d37d1cb4'; // Joel
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115'; // Tbs

async function test() {
    const urls = [
        `/api/users/${userId}`,
        `/api/users/profile`,
        `/api/lookups/users/${userId}`,
        `/api/admin/users/${userId}`,
        `/api/auth/profile`,
        `/api/auth/update`,
        `/api/departments/${deptId}/add-employee`,
        `/api/departments/${deptId}/employees`
    ];

    const methods = ['put', 'patch', 'post'];

    for (const ep of urls) {
        for (const method of methods) {
            try {
                console.log(`Testing ${method.toUpperCase()} ${ep}...`);
                await axios({
                    method: method,
                    url: `https://urni-project-backend-44bx.onrender.com${ep}`,
                    data: { department_id: deptId, departmentId: deptId },
                    headers: { Authorization: `Bearer ${token}` },
                    timeout: 5000
                });
                console.log(`✅ SUCCESS on ${method.toUpperCase()} ${ep}`);
                return;
            } catch (err) {
                const status = err.response ? err.response.status : err.message;
                if (status !== 404 && status !== 405) {
                    console.log(`⚠️ Status ${status} on ${method.toUpperCase()} ${ep}`);
                    if (err.response?.data) console.log(JSON.stringify(err.response.data));
                }
            }
        }
    }
}

test();
