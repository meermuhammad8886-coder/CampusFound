
// ==========================================
// CAMPUSFIND - COMPLETE BACKEND SERVER
// ==========================================


const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
require("dotenv").config();

const Item = require("./models/Item");
const User = require("./models/User");
// ==========================================
// PASSWORD RESET TOKEN MODEL
// ==========================================

const PasswordResetTokenSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    tokenHash: {
        type: String,
        required: true,
        unique: true
    },

    expiresAt: {
        type: Date,
        required: true
    }

}, { timestamps: true });

// Automatically remove expired reset records
PasswordResetTokenSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

const PasswordResetToken =
    mongoose.models.PasswordResetToken ||
    mongoose.model("PasswordResetToken", PasswordResetTokenSchema);

const app = express();

app.use(cors());
app.use(express.json({ limit: "5mb" }));

const JWT_SECRET = process.env.JWT_SECRET;


// ==========================================
// 1. AUTHENTICATION MIDDLEWARE
// ==========================================

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    try {
        req.user = jwt.verify(
            authHeader.split(" ")[1],
            JWT_SECRET
        );

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired login session."
        });
    }
}


// ==========================================
// 2. ADMIN ACCESS
// ==========================================

function adminOnly(req, res, next) {
    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required."
        });
    }

    next();
}


// ==========================================
// 3. STUDENT ACCESS
// ==========================================

function studentOnly(req, res, next) {
    if (req.user.role !== "user") {
        return res.status(403).json({
            message: "Student access required."
        });
    }

    next();
}


// ==========================================
// 4. CREATE DEFAULT ADMIN
// ==========================================

async function createDefaultAdmin() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!JWT_SECRET || !email || !password) {
        throw new Error(
            "JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env"
        );
    }

    const existingAdmin = await User.findOne({ email });

    if (!existingAdmin) {
        const passwordHash = await bcrypt.hash(password, 12);

        await User.create({
            fullName: "CampusFind Admin",
            email,
            passwordHash,
            role: "admin"
        });

        console.log("Default Admin Account Created!");

    } else if (existingAdmin.role !== "admin") {
        throw new Error(
            "ADMIN_EMAIL already belongs to a student account."
        );

    } else {
        console.log("Admin Account Already Exists!");
    }
}


// ==========================================
// 5. HOME TEST
// ==========================================

app.get("/", (req, res) => {
    res.send("CampusFind Backend is Running!");
});


// ==========================================
// 6. STUDENT SIGNUP
// DUPLICATE EMAIL AND SAP ID CHECKING
// ==========================================

app.post("/api/auth/signup", async (req, res) => {
    try {
        const fullName = String(req.body.fullName || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();
        const studentId = String(req.body.studentId || "").trim();
        const password = String(req.body.password || "");

        if (!fullName) {
            return res.status(400).json({
                message: "Please enter your full name."
            });
        }

        if (!email) {
            return res.status(400).json({
                message: "Please enter your email address."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        if (!studentId) {
            return res.status(400).json({
                message: "Please enter your SAP ID."
            });
        }

        if (!password) {
            return res.status(400).json({
                message: "Please enter your password."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters."
            });
        }

        // Check duplicate email
        const existingEmail = await User.findOne({ email });

        if (existingEmail) {
            return res.status(409).json({
                message: "This email is already registered. Please use another email."
            });
        }

        // Check duplicate SAP ID
        const existingStudentId = await User.findOne({ studentId });

        if (existingStudentId) {
            return res.status(409).json({
                message: "This SAP ID is already registered. Please use another SAP ID."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await User.create({
            fullName,
            email,
            studentId,
            passwordHash,
            role: "user"
        });

        return res.status(201).json({
            message: "Account created successfully! Please login.",
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                studentId: user.studentId,
                role: user.role
            }
        });

    } catch (error) {
        console.log("Signup Error:", error);

        if (error.code === 11000) {
            const duplicateField = Object.keys(error.keyPattern || {})[0];

            if (duplicateField === "email") {
                return res.status(409).json({
                    message: "This email is already registered. Please use another email."
                });
            }

            if (duplicateField === "studentId") {
                return res.status(409).json({
                    message: "This SAP ID is already registered. Please use another SAP ID."
                });
            }

            return res.status(409).json({
                message: "This email or SAP ID is already registered."
            });
        }

        return res.status(500).json({
            message: "Signup failed. Please try again."
        });
    }
});
// ==========================================
// FORGOT PASSWORD - SEND RESET EMAIL
// ==========================================

app.post("/api/auth/forgot-password", async (req, res) => {
    try {
        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const emailUser = process.env.EMAIL_USER;
        const emailPassword = process.env.EMAIL_APP_PASSWORD;

        if (!emailUser || !emailPassword) {
            return res.status(503).json({
                message: "Email service is not configured. Check backend/.env."
            });
        }

        // Find registered student
        const user = await User.findOne({
            email: email,
            role: "user"
        });

        // Do not reveal whether email exists
        if (!user) {
            return res.json({
                message: "If an account with that email exists, a password reset link has been sent."
            });
        }

        // Remove previous reset links for this user
        await PasswordResetToken.deleteMany({
            userId: user._id
        });

        // Generate secure random token
        const rawToken = crypto.randomBytes(32).toString("hex");

        // Store only the token hash
        const tokenHash = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        await PasswordResetToken.create({
            userId: user._id,
            tokenHash,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000)
        });

        const frontendUrl = (
            process.env.FRONTEND_URL || "http://127.0.0.1:8080"
        ).replace(/\/$/, "");

        const resetUrl =
            `${frontendUrl}/reset-password.html?token=${rawToken}`;

        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: emailUser,
                pass: emailPassword
            }
        });

        try {
            await transporter.sendMail({
                from: `CampusFind <${emailUser}>`,
                to: user.email,
                subject: "CampusFind Password Reset",

                text: `Reset your CampusFind password within 15 minutes: ${resetUrl}`,

                html: `
                    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px">
                        <h2 style="color:#1d4ed8">
                            CampusFind Password Reset
                        </h2>

                        <p>We received a request to reset your password.</p>

                        <p>
                            This link expires in
                            <strong>15 minutes</strong>.
                        </p>

                        <p style="margin:25px 0">
                            <a href="${resetUrl}"
                               style="background:#2563eb;color:white;padding:12px 20px;border-radius:6px;text-decoration:none">
                                Reset Password
                            </a>
                        </p>

                        <p>If the button does not work, open this link:</p>

                        <p style="word-break:break-all">
                            ${resetUrl}
                        </p>

                        <p>If you did not request this, ignore this email.</p>
                    </div>
                `
            });

        } catch (mailError) {
            await PasswordResetToken.deleteMany({
                userId: user._id
            });

            console.error("Email Error:", mailError.message);

            return res.status(502).json({
                message: "Could not send reset email. Check Gmail settings."
            });
        }

        res.json({
            message: "If an account with that email exists, a password reset link has been sent. Check your inbox and spam folder."
        });

    } catch (error) {
        console.error("Forgot Password Error:", error);

        res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});


// ==========================================
// RESET PASSWORD - SAVE NEW PASSWORD
// ==========================================

app.post("/api/auth/reset-password", async (req, res) => {
    try {
        const token = String(req.body.token || "").trim();
        const newPassword = String(req.body.newPassword || "");

        if (!token) {
            return res.status(400).json({
                message: "Reset token is missing. Request a new link."
            });
        }

        if (!newPassword) {
            return res.status(400).json({
                message: "Please enter your new password."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters."
            });
        }

        // Hash the received token to find its database record
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const resetRecord = await PasswordResetToken.findOne({
            tokenHash,
            expiresAt: { $gt: new Date() }
        });

        if (!resetRecord) {
            return res.status(400).json({
                message: "Reset link is invalid or expired. Please request a new one."
            });
        }

        const user = await User.findById(resetRecord.userId);

        if (!user || user.role !== "user") {
            await PasswordResetToken.deleteMany({
                userId: resetRecord.userId
            });

            return res.status(400).json({
                message: "Invalid reset link. Please request a new one."
            });
        }

        // Save new hashed password
        user.passwordHash = await bcrypt.hash(newPassword, 12);

        await user.save();

        // Make all reset links for this account unusable
        await PasswordResetToken.deleteMany({
            userId: user._id
        });

        res.json({
            message: "Password reset successfully! You can now login with your new password."
        });

    } catch (error) {
        console.error("Reset Password Error:", error);

        res.status(500).json({
            message: "Unable to reset your password."
        });
    }
});


// ==========================================
// 7. STUDENT LOGIN
// ==========================================

app.post("/api/auth/login", async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();
        const password = req.body.password;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const user = await User.findOne({
            email,
            role: "user"
        }).select("+passwordHash");

        if (
            !user ||
            !(await bcrypt.compare(password, user.passwordHash))
        ) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
                id: user._id.toString(),
                role: user.role
            },
            JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.log("Login Error:", error);

        res.status(500).json({
            message: "Login failed."
        });
    }
});


// ==========================================
// 8. ADMIN LOGIN
// ==========================================

app.post("/api/auth/admin-login", async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();
        const password = req.body.password;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const admin = await User.findOne({
            email,
            role: "admin"
        }).select("+passwordHash");

        if (
            !admin ||
            !(await bcrypt.compare(password, admin.passwordHash))
        ) {
            return res.status(401).json({
                message: "Invalid admin email or password."
            });
        }

        const token = jwt.sign(
            {
                id: admin._id.toString(),
                role: admin.role
            },
            JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Admin login successful!",
            token,
            user: {
                id: admin._id,
                fullName: admin.fullName,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.log("Admin Login Error:", error);

        res.status(500).json({
            message: "Admin login failed."
        });
    }
});


// ==========================================
// 9. HOMEPAGE: APPROVED AND ACTIVE ITEMS
// ==========================================

app.get("/api/items", async (req, res) => {
    try {
        const items = await Item.find({
            approvalStatus: "Approved",
            resolutionStatus: { $ne: "Resolved" }
        }).sort({ createdAt: -1 });

        res.json(items);

    } catch (error) {
        console.log("Get Items Error:", error);

        res.status(500).json({
            message: "Failed to get items."
        });
    }
});


// ==========================================
// 10. SINGLE APPROVED ITEM DETAILS
// ==========================================

app.get("/api/items/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid item ID."
            });
        }

        const item = await Item.findOne({
            _id: req.params.id,
            approvalStatus: "Approved",
            resolutionStatus: { $ne: "Resolved" }
        });

        if (!item) {
            return res.status(404).json({
                message: "Item not found."
            });
        }

        res.json(item);

    } catch (error) {
        console.log("Item Details Error:", error);

        res.status(400).json({
            message: "Could not retrieve item."
        });
    }
});


// ==========================================
// 11. STUDENT SUBMITS NEW REPORT
// ==========================================

app.post(
    "/api/items",
    authenticateToken,
    studentOnly,
    async (req, res) => {
        try {
            const newItem = new Item({
                ...req.body,

                ownerId: req.user.id,
                approvalStatus: "Pending",
                resolutionStatus: "Active"
            });

            const savedItem = await newItem.save();

            res.status(201).json({
                message: "Item saved successfully!",
                item: savedItem
            });

        } catch (error) {
            console.log("Save Item Error:", error);

            res.status(400).json({
                message: "Failed to save item",
                error: error.message
            });
        }
    }
);


// ==========================================
// 12. MY REPORTS
// ONLY LOGGED-IN STUDENT'S ITEMS
// ==========================================

app.get(
    "/api/my-reports",
    authenticateToken,
    studentOnly,
    async (req, res) => {
        try {
            const reports = await Item.find({
                ownerId: req.user.id
            }).sort({ createdAt: -1 });

            res.json(reports);

        } catch (error) {
            console.log("My Reports Error:", error);

            res.status(500).json({
                message: "Failed to load your reports."
            });
        }
    }
);


// ==========================================
// 13. STUDENT MARKS OWN REPORT AS RESOLVED
// ==========================================

app.patch(
    "/api/items/:id/resolve",
    authenticateToken,
    studentOnly,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid item ID."
                });
            }

            const updatedItem = await Item.findOneAndUpdate(
                {
                    _id: req.params.id,
                    ownerId: req.user.id,
                    approvalStatus: "Approved",
                    resolutionStatus: {
                        $ne: "Resolved"
                    }
                },
                {
                    $set: {
                        resolutionStatus: "Resolved"
                    }
                },
                {
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!updatedItem) {
                return res.status(404).json({
                    message: "Report not found or already resolved."
                });
            }

            res.json({
                message: "Report marked as Resolved successfully!",
                item: updatedItem
            });

        } catch (error) {
            console.error("Resolve Report Error:", error);

            res.status(500).json({
                message: "Unable to update report status."
            });
        }
    }
);


// ==========================================
// 14. ADMIN: GET ALL REPORTS
// ==========================================

app.get(
    "/api/admin/items",
    authenticateToken,
    adminOnly,
    async (req, res) => {
        try {
            const items = await Item.find().sort({ createdAt: -1 });

            res.json(items);

        } catch (error) {
            console.log("Admin Get Items Error:", error);

            res.status(500).json({
                message: "Failed to get admin items."
            });
        }
    }
);


// ==========================================
// 15. ADMIN: APPROVE / UPDATE REPORT
// ==========================================

app.put(
    "/api/items/:id",
    authenticateToken,
    adminOnly,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid item ID."
                });
            }

            const allowedFields = [
                "name",
                "category",
                "description",
                "location",
                "date",
                "status",
                "ownerEmail",
                "ownerPhone",
                "image",
                "approvalStatus"
            ];

            const updates = {};

            allowedFields.forEach((field) => {
                if (
                    Object.prototype.hasOwnProperty.call(
                        req.body,
                        field
                    )
                ) {
                    updates[field] = req.body[field];
                }
            });

            if (Object.keys(updates).length === 0) {
                return res.status(400).json({
                    message: "No valid update fields provided."
                });
            }

            const updatedItem = await Item.findByIdAndUpdate(
                req.params.id,
                { $set: updates },
                {
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!updatedItem) {
                return res.status(404).json({
                    message: "Item not found."
                });
            }

            res.json({
                message: "Item updated successfully!",
                item: updatedItem
            });

        } catch (error) {
            console.log("Update Item Error:", error);

            res.status(400).json({
                message: "Failed to update item",
                error: error.message
            });
        }
    }
);


// ==========================================
// 16. ADMIN: DELETE REPORT
// ==========================================

app.delete(
    "/api/items/:id",
    authenticateToken,
    adminOnly,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid item ID."
                });
            }

            const deletedItem = await Item.findByIdAndDelete(
                req.params.id
            );

            if (!deletedItem) {
                return res.status(404).json({
                    message: "Item not found."
                });
            }

            res.json({
                message: "Item deleted successfully!"
            });

        } catch (error) {
            console.log("Delete Item Error:", error);

            res.status(500).json({
                message: "Failed to delete item."
            });
        }
    }
);


// ==========================================
// 17. START SERVER
// ==========================================

async function startServer() {
    try {
        if (!JWT_SECRET) {
            throw new Error("JWT_SECRET is missing from .env");
        }

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Host:", mongoose.connection.host);
        console.log("Database Name:", mongoose.connection.name);
        console.log("Total Items:", await Item.countDocuments());
        console.log("Total Users:", await User.countDocuments());

        console.log("MongoDB Connected Successfully!");

        await createDefaultAdmin();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(
                `Server running on http://localhost:${PORT}`
            );
        });

    } catch (error) {
        console.log("Server Startup Failed:", error.message);
        process.exit(1);
    }
}

startServer();
