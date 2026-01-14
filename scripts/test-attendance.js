const axios = require('axios');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImM5MmE0NmFmLWYzZDQtNDVlNy05ZGZiLTZjMTE4NDJhY2NjOCIsImlhdCI6MTc2NDcwNzk2NCwiZXhwIjoxNzY3Mjk5OTY0fQ.qGXLfnMmeRUsNT7stivMQk74FFFojDoy7IQyEH2dhkE';

async function testClockIn() {
    try {
        console.log('Testing Clock-In API...');
        const response = await axios.post(
            'https://urni-project-backend-44bx.onrender.com/api/attendance/clock-in',
            {
                lat: 9.0765,
                long: 7.3986
            },
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            }
        );

        console.log('✅ Clock-In Success:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.log('❌ Clock-In Failed:', error.response ? error.response.status : error.message);
        if (error.response?.data) {
            console.log('Error Response:', JSON.stringify(error.response.data, null, 2));
        }
    }
}

async function testClockOut() {
    try {
        console.log('Testing Clock-Out API...');
        const response = await axios.post(
            'https://urni-project-backend-44bx.onrender.com/api/attendance/clock-out',
            {
                lat: 9.0765,
                long: 7.3986
            },
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            }
        );

        console.log('✅ Clock-Out Success:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.log('❌ Clock-Out Failed:', error.response ? error.response.status : error.message);
        if (error.response?.data) {
            console.log('Error Response:', JSON.stringify(error.response.data, null, 2));
        }
    }
}

async function testAttendanceStatus() {
    try {
        console.log('Testing Attendance Status API...');
        const response = await axios.get(
            'https://urni-project-backend-44bx.onrender.com/api/attendance/status',
            {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                timeout: 10000
            }
        );

        console.log('✅ Status Success:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.log('❌ Status Failed:', error.response ? error.response.status : error.message);
        if (error.response?.data) {
            console.log('Error Response:', JSON.stringify(error.response.data, null, 2));
        }
    }
}

async function runTests() {
    await testAttendanceStatus();
    await testClockIn();
    await testAttendanceStatus(); // Check status after clock-in
    await testClockOut();
    await testAttendanceStatus(); // Check status after clock-out
}

runTests();