
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const multer = require("multer");
const twilio = require("twilio");
const path = require("path");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Serve static files from frontend folder
app.use(express.static(path.join(__dirname, '../frontend')));

const upload = multer({ dest: "uploads/" });

// Twilio Config
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || '';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || '';
const TWILIO_PHONE = process.env.TWILIO_PHONE || '+17407484333';
const CARETAKER_PHONE = process.env.CARETAKER_PHONE || '+918177811501';

const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

// SOS API - Send SMS and Call to Caretaker
app.post("/api/sos/trigger", async (req, res) => {
  try {
    const patientName = req.body.patientName || "Patient";
    const patientLocation = req.body.location || "Unknown location";
    
    // Send SMS to Caretaker
    const smsPromise = client.messages.create({
      body: `🚨 EMERGENCY SOS ALERT! ${patientName} needs immediate help!\n📍 Location: ${patientLocation}\n⏰ Time: ${new Date().toLocaleTimeString('en-IN')}\n🔴 URGENT: Please respond immediately!`,
      from: TWILIO_PHONE,
      to: CARETAKER_PHONE
    });

    // Make automated call to Caretaker
    const twiml = `<Response><Say>Emergency alert from DawaiSeva. Patient ${patientName} needs immediate help. Please respond immediately.</Say></Response>`;
    const callPromise = client.calls.create({
      twiml: twiml,
      to: CARETAKER_PHONE,
      from: TWILIO_PHONE,
      statusCallback: `http://localhost:5000/api/sos/callback`,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });

    // Execute both in parallel
    const [sms, call] = await Promise.all([smsPromise, callPromise]);
    
    console.log(`✅ SOS TRIGGERED for ${patientName}`);
    console.log(`📱 SMS sent: ${sms.sid}`);
    console.log(`📞 Call initiated: ${call.sid}`);

    res.json({ 
      success: true, 
      message: "SOS alert sent! SMS and call triggered to caretaker.",
      smsSid: sms.sid,
      callSid: call.sid
    });
  } catch (err) {
    console.error("❌ SOS Error:", err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// SOS Callback - To track call status
app.post("/api/sos/callback", (req, res) => {
  console.log(`📞 Call Status: ${req.body.CallStatus}`);
  res.send("OK");
});

// OCR Upload API
app.post("/api/upload/prescription", upload.single("file"), (req, res) => {
  res.send({
    medicine: "Metformin 500mg",
    dosage: "2x daily"
  });
});

// Serve index.html for root path
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(5000, () => {
  console.log("✅ DawaiSeva Server running on port 5000");
  console.log("📱 Open your phone browser and go to: http://[YOUR_IP]:5000");
  console.log("🖥️ On this PC, use: http://localhost:5000");
});
