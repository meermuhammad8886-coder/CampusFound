// ==========================================
// CAMPUSFIND - COMPLETE BACKEND SERVER
// ==========================================

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const Item = require("./models/Item");
const User = require("./models/User");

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
            message: "Student account required."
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
// ==========================================

app.post("/api/auth/signup", async (req, res) => {
    try {
        const {
            fullName,
            email,
            studentId,
            password
        } = req.body;

        if (!fullName || !email || !studentId || !password) {
            return res.status(400).json({
                message: "All signup fields are required."
            });
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters."
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const normalizedStudentId = String(studentId).trim();

        const existingUser = await User.findOne({
            $or: [
                { email: normalizedEmail },
                { studentId: normalizedStudentId }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email or Student ID already registered."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await User.create({
            fullName: String(fullName).trim(),
            email: normalizedEmail,
            studentId: normalizedStudentId,
            passwordHash,
            role: "user"
        });

        res.status(201).json({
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
            return res.status(409).json({
                message: "Email or Student ID already registered."
            });
        }

        res.status(500).json({
            message: "Signup failed."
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
// 9. HOMEPAGE: APPROVED ITEMS ONLY
// ==========================================

// HOMEPAGE: SHOW APPROVED AND ACTIVE ITEMS ONLY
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

                // Set owner from verified login token
                ownerId: req.user.id,

                // New reports always need admin approval
                approvalStatus: "Pending",

                // New reports start as Active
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

                    // Also allows older reports with no field yet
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