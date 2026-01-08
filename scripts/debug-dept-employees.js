const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';
const deptId = 'd3389b7d-c5d7-4898-8ea2-1468c56b0115'; // Tbs

async function debugDept() {
    try {
        console.log(`Fetching details for department ${deptId}...`);
        const res = await axios.get(`https://urni-project-backend-44bx.onrender.com/api/departments/${deptId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        console.log("Department Details:");
        console.log(JSON.stringify(res.data.data, null, 2));
    } catch (err) {
        console.log(`Error: ${err.message}`);
    }
}

debugDept();
