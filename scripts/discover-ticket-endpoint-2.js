const axios = require('axios');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJkNzhiODYwLTllYjctNDMzNi1hMjMxLWYxNTBkMzdkMWNiNCIsImlhdCI6MTc2NzgxNjUwOSwiZXhwIjoxNzcwNDA4NTA5fQ.5lFTTFmJwUEM2fKe4fviYPeqHZza9lASUhkM9PW847k";
const BASE_URL = "https://urni-project-backend-44bx.onrender.com";

async function discover() {
    try {
        const id = "bb1ad280-0db1-4822-b689-db911b41d72f"; // from previous run

        const variations = [
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "ACKNOWLEDGE" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "acknowledge" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "CONTEST", reason: "testing" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "contest", reason: "testing" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { status: "acknowledged" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { status: "contested", reason: "testing" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "ACKNOWLEDGED" } },
            { method: 'put', url: `/api/tickets/${id}/respond`, payload: { action: "CONTESTED", reason: "testing" } },
        ];

        for (const v of variations) {
            try {
                console.log(`\nTesting: ${v.method.toUpperCase()} ${v.url} Payload: ${JSON.stringify(v.payload)}`);
                const response = await axios({
                    method: v.method,
                    url: `${BASE_URL}${v.url}`,
                    data: v.payload,
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log(`✅ SUCCESS: ${response.status}`);
                console.log(JSON.stringify(response.data));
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
