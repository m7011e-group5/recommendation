const connectRabbitMQ = require("./rabbitmq.js");
const calculateCompatibility = require("./matchingAlgorithm.js");
const pool = require("./db.js");
const getServiceToken = require("./serviceToken.js");
// Store incoming RabbitMQ messages
const eventBatch = [];

let processing = false;

async function startBatchWorker() {

    const channel = await connectRabbitMQ();

    // Limit unacknowledged messages per consumer
    await channel.prefetch(100);


    await channel.consume("recommendation_updates", (msg) => {
        if (msg) {
            eventBatch.push(msg);
        }
    }, { noAck: false });


    // Process batches every 30 seconds
    setInterval(async () => {

        if (processing) return;

        if (eventBatch.length === 0) return;    

        processing = true;

        const events = eventBatch.splice(0);
        try {

            const uniqueUsers = new Map();
            const uniqueGroups = new Map();

            for (const msg of events) {

                const data = JSON.parse(msg.content.toString());

                switch (data.type) {

                    case "preferences_updated":
                        uniqueUsers.set(
                            `${data.user_id}:${data.course_id}`,
                            data
                        );
                        break;

                    case "group_created":
                    case "group_deleted":
                    case "member_joined":
                    case "member_left":
                        uniqueGroups.set(data.group_id, data);
                        break;
                }
            }
            // Process student preference updates
            for (const user of uniqueUsers.values()) {
                await matchUser(user.user_id, user.course_id);
            }
            
            // Process group updates
            for (const group of uniqueGroups.values()) {

                if (group.type === "group_deleted") {
                    await deleteRecommendations(group.group_id);
                } else {
                    await matchGroup(group.group_id);
                }
            }
            // Confirm successful processing
            for (const msg of events) {
                channel.ack(msg);
            }

            console.log("Batch successfully processed");
        }catch (error) {

            console.error("Batch failed:", error);

            // Return failed messages to RabbitMQ
            for (const msg of events) {
                channel.nack(msg, false, true);
            }

        } finally {

            processing = false;

        }

    }, 30000);

    console.log("Batch worker started");
}
// Delete recommendations for a deleted group
async function deleteRecommendations(groupId) {

    await pool.query(`
        DELETE FROM recommendation
        WHERE group_id = $1
    `, [groupId]);

}


// Fetch data from another microservice
async function fetchData(url) {

    const token = await getServiceToken();

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    //Handle deleted groups 404
    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }

    return response.json();
}


// Match one student against groups
async function matchUser(userId, courseId) {

    const student = await fetchData(
        `${process.env.PROFILE_URL}/internal/students/${userId}/preferences?course_id=${courseId}`
    );
    if (student === null) {
        return;
    }
    const groups = await fetchData(
        `${process.env.GROUP_URL}/internal/groups/course/${courseId}`
    );
    if (groups === null) {
        throw new Error("Course groups endpoint not found");
    }
    for (const group of groups) {

        if (
            group.members.includes(userId) ||
            group.member_count >= group.max_members
        ) {
            await pool.query(`
                DELETE FROM recommendation
                WHERE group_id = $1 AND user_id = $2
            `, [group.group_id, userId]);

            continue;
        }

        const score = calculateCompatibility(student, group);

        if (score !== null) {
            await saveRecommendation(
                group.group_id,
                userId,
                score
            );
        }
    }
}


// Match one group against students
async function matchGroup(groupId) {

    const group = await fetchData(
        `${process.env.GROUP_URL}/internal/groups/${groupId}`
    );

    if (group === null || group.member_count >= group.max_members) {
        await deleteRecommendations(groupId);
        return;
    }

    const students = await fetchData(
        `${process.env.PROFILE_URL}/internal/students/course/${group.course_id}`
    );
    if (students === null) {
        throw new Error("Course students endpoint not found");
    }
    for (const student of students) {

        // Skip students who are already members
        if (group.members.includes(student.user_id)) {

            await pool.query(`
                DELETE FROM recommendation
                WHERE group_id = $1 AND user_id = $2
            `, [groupId, student.user_id]);

            continue;
        }

        const score = calculateCompatibility(student, group);

        if (score !== null) {
            await saveRecommendation(
                groupId,
                student.user_id,
                score
            );
        }
    }
}

// Save or update recommendation
async function saveRecommendation(groupId, userId, score) {

    await pool.query(`
        INSERT INTO recommendation
            (group_id, user_id, compatibility_score)
        VALUES ($1, $2, $3)

        ON CONFLICT (group_id, user_id)
        DO UPDATE SET
            compatibility_score = EXCLUDED.compatibility_score,
            calculated_at = CURRENT_TIMESTAMP
    `, [groupId, userId, score]);
}


module.exports = startBatchWorker;