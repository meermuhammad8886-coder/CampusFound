const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    category: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        required: true,
        trim: true
    },

    location: {
        type: String,
        required: true,
        trim: true
    },

    date: {
        type: String,
        required: true
    },

    status: {
        type: String,
        enum: ["Lost", "Found"],
        required: true
    },

    ownerEmail: {
        type: String,
        required: true,
        trim: true
    },

    ownerPhone: {
        type: String,
        required: true,
        trim: true
    },

    image: {
        type: String,
        default: ""
    },

    // Admin Approval Status
    approvalStatus: {
        type: String,
        enum: ["Pending", "Approved"],
        default: "Pending"
    },

    // Item Resolution Status
    resolutionStatus: {
        type: String,
        enum: ["Active", "Resolved"],
        default: "Active"
    },

    // Student Account
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Item", itemSchema);