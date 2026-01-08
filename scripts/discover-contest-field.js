const axios = require('axios');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJkNzhiODYwLTllYjctNDMzNi1hMjMxLWYxNTBkMzdkMWNiNCIsImlhdCI6MTc2NzgxNjUwOSwiZXhwIjoxNzcwNDA4NTA5fQ.5lFTTFmJwUEM2fKe4fviYPeqHZza9lASUhkM9PW847k";
const BASE_URL = "https://urni-project-backend-44bx.onrender.com";

async function discover() {
    try {
        const id = "a7e405a4-6d40-413e-acd6-dfe318054d55";

        const variations = [
            { action: "CONTEST", contest_note: "Reasoning 1" },
            { action: "CONTEST", note: "Reasoning 2" },
            { action: "CONTEST", contestNote: "Reasoning 3" },
        ];

        for (const p of variations) {
            try {
                console.log(`\nTesting: PUT /api/tickets/${id}/respond Payload: ${JSON.stringify(p)}`);
                const response = await axios.put(`${BASE_URL}/api/tickets/${id}/respond`, p, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log(`✅ SUCCESS: ${response.status}`);
                console.log(JSON.stringify(response.data));
                return;
            } catch (err) {
                console.log(`❌ FAILED: ${err.response ? err.response.status : err.message}`);
                if (err.response?.data) console.log(JSON.stringify(err.response.data));
            }
        }
    } catch (err) {
        console.error("Global Error:", err.message);
    }
}

discover();
