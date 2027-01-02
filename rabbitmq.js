const amqp = require("amqplib");

let connection;
let channel;

const QUEUE = "recommendation_updates";

async function connectRabbitMQ() {

    connection = await amqp.connect(process.env.RABBITMQ_URL);

    channel = await connection.createChannel();

    await channel.assertQueue(QUEUE, {
        durable: true
    });

    console.log("recommendation-service Connected to rabbitmq");

    return channel;
}

module.exports = connectRabbitMQ;