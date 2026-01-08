const axios = require('axios');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJkNzhiODYwLTllYjctNDMzNi1hMjMxLWYxNTBkMzdkMWNiNCIsImlhdCI6MTc2NzgxNjUwOSwiZXhwIjoxNzcwNDA4NTA5fQ.5lFTTFmJwUEM2fKe4fviYPeqHZza9lASUhkM9PW847k";
const BASE_URL = "https://urni-project-backend-44bx.onrender.com";

async function discover() {
    try {
        console.log("1. Fetching my tickets...");
        const res = await axios.get(`${BASE_URL}/api/tickets`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        const tickets = res.data.data || res.data;
        console.log(`Found ${Array.isArray(tickets) ? tickets.length : 0} tickets.`);

        if (Array.isArray(tickets) && tickets.length > 0) {
            const ticket = tickets[0];
            const id = ticket.id;
            console.log(`Using ticket ID: ${id}, Current Status: ${ticket.status}`);

            const variations = [
                { method: 'patch', url: `/api/tickets/${id}/acknowledge`, payload: {} },
                { method: 'patch', url: `/api/tickets/${id}/contest`, payload: { reason: "Testing discovery" } },
                { method: 'put', url: `/api/tickets/${id}/respond`, payload: { status: "ACKNOWLEDGED" } },
                { method: 'patch', url: `/api/tickets/${id}/status`, payload: { status: "ACKNOWLEDGED" } },
                { method: 'post', url: `/api/tickets/${id}/respond`, payload: { status: "ACKNOWLEDGED" } },
                { method: 'patch', url: `/api/tickets/${id}/respond`, payload: { status: "ACKNOWLEDGED" } },
            ];

            for (const v of variations) {
                try {
                    console.log(`\nTesting: ${v.method.toUpperCase()} ${v.url}`);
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
        }
    } catch (err) {
        console.error("Global Error:", err.message);
        if (err.response?.data) console.log(JSON.stringify(err.response.data));
    }
}

discover();
