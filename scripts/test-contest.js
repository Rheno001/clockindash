const axios = require('axios');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJkNzhiODYwLTllYjctNDMzNi1hMjMxLWYxNTBkMzdkMWNiNCIsImlhdCI6MTc2NzgxNjUwOSwiZXhwIjoxNzcwNDA4NTA5fQ.5lFTTFmJwUEM2fKe4fviYPeqHZza9lASUhkM9PW847k";
const BASE_URL = "https://urni-project-backend-44bx.onrender.com";

async function discover() {
    try {
        console.log("Fetching my tickets...");
        const res = await axios.get(`${BASE_URL}/api/tickets`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        const tickets = (res.data.data || res.data).filter(t => t.status === 'OPEN' || t.status === 'Open');

        if (tickets.length > 0) {
            const ticket = tickets[0];
            const id = ticket.id;
            console.log(`Using ticket ID: ${id} for CONTEST test.`);

            try {
                const response = await axios.put(`${BASE_URL}/api/tickets/${id}/respond`,
                    { action: "CONTEST", reason: "I was on leave that day." },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                console.log(`✅ SUCCESS CONTEST: ${response.status}`);
                console.log(JSON.stringify(response.data));
            } catch (err) {
                console.log(`❌ FAILED CONTEST: ${err.response ? err.response.status : err.message}`);
                if (err.response?.data) console.log(JSON.stringify(err.response.data));
            }
        } else {
            console.log("No open tickets left to test contest.");
        }
    } catch (err) {
        console.error("Global Error:", err.message);
    }
}

discover();
