const express = require("express");
const app = express();
const cors = require("cors");
const pool = require("./db.js");
const { auth } = require("./auth.js");
const startBatchWorker = require("./batchWorker.js");
// middleware
app.use(cors());
app.use(express.json());
app.get("/me", auth, (req, res) => {
    res.json({ id: req.user.id, username: req.user.username, roles: req.user.roles });
});
app.listen(5000, async () => {
    console.log("server has started on port 5000");

    try {
        await startBatchWorker();
    } catch (err) {
        console.error("Batch worker failed to start:", err.message);
    }
});