const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';

async function listUsers() {
    try {
        console.log("Fetching all users from /api/lookups/users...");
        const res = await axios.get("https://urni-project-backend-44bx.onrender.com/api/lookups/users", {
            headers: { Authorization: `Bearer ${token}` }
        });

        const users = res.data.data || res.data || [];
        console.log(`Total users found: ${users.length}`);

        users.forEach((user, i) => {
            console.log(`[${i + 1}] Name: ${user.name}, Email: ${user.email}, Dept: ${user.department}, DeptID: ${user.department_id}, Role: ${user.role}`);
        });

    } catch (err) {
        console.log(`Error: ${err.message}`);
    }
}

listUsers();
