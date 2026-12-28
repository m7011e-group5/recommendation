const amqp = require("amqplib");

const connection = await amqp.connect(process.env.RABBITMQ_URL);
const channel = await connection.createChannel();

await channel.assertExchange(
    "matching.events",
    "topic",
    { durable: true }
);

await channel.assertQueue(
    "preference_updates",
    { durable: true }
);

await channel.assertQueue(
    "group_updates",
    { durable: true }
);

await channel.bindQueue(
    "preference_updates",
    "matching.events",
    "preferences.updated"
);

await channel.bindQueue(
    "group_updates",
    "matching.events",
    "group.updated"
);