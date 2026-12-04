require("dotenv").config();
const axios = require("axios");

const { CLIENT_ID, TENANT_ID, CLIENT_SECRET, SENDER_EMAIL } = process.env;

let cachedToken = null;
let tokenExpiresAt = 0;

const getAccessToken = async () => {
    // Reuse the token until 1 minute before it expires
    if (cachedToken && Date.now() < tokenExpiresAt - 60000) {
        return cachedToken;
    }

    const url = `https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`;

    const params = new URLSearchParams({
        grant_type: "client_credentials",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        scope: "https://graph.microsoft.com/.default"
    });

    const response = await axios.post(url, params, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });

    cachedToken = response.data.access_token;
    tokenExpiresAt = Date.now() + response.data.expires_in * 1000;

    return cachedToken;
};

// to: string or array of email addresses
const sendMail = async ({ to, subject, body }) => {
    const recipients = (Array.isArray(to) ? to : [to]).map((address) => ({
        emailAddress: { address }
    }));

    try {
        const accessToken = await getAccessToken();

        await axios.post(
            `https://graph.microsoft.com/v1.0/users/${SENDER_EMAIL}/sendMail`,
            {
                message: {
                    subject,
                    body: { contentType: "HTML", content: body },
                    toRecipients: recipients
                },
                saveToSentItems: true
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                }
            }
        );
    } catch (error) {
        // Log full detail on the server, throw a clean message to the caller
        console.error(
            "Graph sendMail failed:",
            error.response?.status,
            JSON.stringify(error.response?.data) || error.message
        );
        throw new Error("Failed to send escalation mail");
    }
};

module.exports = { sendMail };