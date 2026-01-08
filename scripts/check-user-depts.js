const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU';

async function test() {
    try {
        const usersRes = await axios.get('https://urni-project-backend-44bx.onrender.com/api/lookups/users', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const users = usersRes.data.data;

        for (const user of users) {
            console.log(`\nChecking User: ${user.name} (${user.id})`);
            try {
                const detailRes = await axios.get(`https://urni-project-backend-44bx.onrender.com/api/lookups/users/${user.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log(`Role: ${detailRes.data.data.role}`);
                console.log(`Department: ${detailRes.data.data.department_id || 'NONE'}`);
            } catch (e) {
                console.log(`Failed to get details for ${user.name}`);
            }
        }
    } catch (err) {
        console.log(err.message);
    }
}

test();
