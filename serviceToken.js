
let accessToken = null;
let expiresAt = 0;

async function getServiceToken() {

    // Reuse the token if it is still valid
    if (accessToken && Date.now() < expiresAt) {
        return accessToken;
    }

    const response = await fetch(process.env.KEYCLOAK_TOKEN_URL, {
        method: "POST",

        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },

        body: new URLSearchParams({
            grant_type: "client_credentials",
            client_id: "recommendation-service",
            client_secret: process.env.KEYCLOAK_CLIENT_SECRET
        })
    });

    if (!response.ok) {
        throw new Error("Failed to retrieve service token");
    }

    const data = await response.json();

    accessToken = data.access_token;

    expiresAt = Date.now() + (data.expires_in - 30) * 1000;

    return accessToken;
}

module.exports = getServiceToken;
