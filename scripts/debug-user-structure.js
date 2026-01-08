const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4';

async function listUsers() {
    try {
        const res = await axios.get("https://urni-project-backend-44bx.onrender.com/api/lookups/users", {
            headers: { Authorization: `Bearer ${token}` }
        });

        const users = res.data.data || res.data || [];
        if (users.length > 0) {
            console.log("Detailed User Structure (First User):");
            console.log(JSON.stringify(users[0], null, 2));
        }
    } catch (err) {
        console.log(`Error: ${err.message}`);
    }
}

listUsers();
