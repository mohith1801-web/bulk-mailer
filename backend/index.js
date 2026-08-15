const express = require("express")
const cors = require("cors")
const app = express()
const mongoose = require("mongoose")
const nodemailer = require("nodemailer")
const axios = require("axios")

app.use(cors())
app.use(express.json())

const credentialsSchema = new mongoose.Schema({
    user: String,
    pass: String
})
const credentials = mongoose.model("credentials", credentialsSchema, "bulkmail")

mongoose.connect("mongodb+srv://mohith:1234@cluster0.hgmlxq3.mongodb.net/passkey?appName=Cluster0")
    .then(() => {
        console.log("connected to db")
    })
    .catch((err) => {
        console.log("error connecting to db:", err)
    })

app.post("/gmail", async function (req, res) {
    const { msg, emailList } = req.body;

    if (!emailList || !Array.isArray(emailList) || emailList.length === 0) {
        return res.status(400).send("No emails provided");
    }

    try {
        let dbUser = "";
        let dbPass = "";

        // 1. Try local credentials.json first
        const fs = require("fs");
        const path = require("path");
        const configPath = path.join(__dirname, "credentials.json");

        if (fs.existsSync(configPath)) {
            try {
                const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
                if (config.user && config.pass) {
                    dbUser = config.user;
                    dbPass = config.pass;
                    console.log("Using credentials from local credentials.json");
                }
            } catch (e) {
                console.error("Error parsing local credentials.json:", e);
            }
        }

        // 2. Try environment variables
        if (!dbUser || !dbPass) {
            if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
                dbUser = process.env.EMAIL_USER;
                dbPass = process.env.EMAIL_PASS;
                console.log("Using credentials from process.env");
            }
        }

        // 3. Fallback to MongoDB
        if (!dbUser || !dbPass) {
            const data = await credentials.find();
            if (data && data.length > 0) {
                dbUser = data[0].user;
                dbPass = data[0].pass;
                console.log("Using credentials from MongoDB database");
            }
        }

        if (!dbUser || !dbPass) {
            return res.status(500).send("No email credentials found. Please set them in credentials.json or the database.");
        }

        // Create a transporter using SMTP
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: dbUser,
                pass: dbPass,
            },
        })

        const sendMailPromises = emailList.map(email => {
            return transporter.sendMail({
                from: dbUser,
                to: email,
                subject: "A bulk mail",
                text: msg
            });
        });

        const results = await Promise.allSettled(sendMailPromises);
        
        // Log details of any failed email sends
        results.forEach((result, index) => {
            if (result.status === "rejected") {
                console.error(`Failed to send to ${emailList[index]}:`, result.reason);
            }
        });

        const successful = results.filter(r => r.status === "fulfilled").length;
        const failed = results.filter(r => r.status === "rejected").length;
        console.log(`Emails sent: ${successful}, Failed: ${failed}`);

        if (successful === 0 && emailList.length > 0) {
            return res.status(500).send("Failed to send any emails. Check backend server console/logs for error details.");
        }

        if (failed > 0) {
            return res.send(`Partially successful. Sent: ${successful}, Failed: ${failed}`);
        }

        res.send("Success");
    } catch (error) {
        console.error("Error sending emails:", error);
        res.status(500).send("Error sending email: " + error.message);
    }
})

app.listen(4000, function () {
    console.log("server...")
})