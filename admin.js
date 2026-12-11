/* ==========================================
   CAMPUSFIND - ADMIN DASHBOARD (MONGODB API)
========================================== */

const ADMIN_API_URL = "http://localhost:5000/api/items";
const ADMIN_LIST_URL = "http://localhost:5000/api/admin/items";

const adminToken = sessionStorage.getItem("campusAdminToken");

const adminSessionIsValid =
    sessionStorage.getItem("campusAdminLoggedIn") === "true" &&
    Boolean(adminToken);

if (!adminSessionIsValid) {
    window.location.href = "admin-login.html";
}

let currentFilter = "All";
let adminReports = [];


// ==========================================
// 1. SEND REQUESTS TO BACKEND
// ==========================================

async function adminApiRequest(url, options = {}) {

    const headers = {
        ...(options.headers || {}),
        Authorization: "Bearer " + adminToken
    };

    const response = await fetch(url, {
        ...options,
        headers
    });

    const data = await response.json().catch(function () {
        return {};
    });

    if (response.status === 401 || response.status === 403) {

        sessionStorage.removeItem("campusAdminToken");
        sessionStorage.removeItem("campusAdminLoggedIn");
        sessionStorage.removeItem("campusAdminUser");

        alert(data.message || "Admin session expired. Please login again.");

        window.location.href = "admin-login.html";

        throw new Error(data.message || "Admin authentication required.");
    }

    if (!response.ok) {
        throw new Error(
            data.message || data.error || "Request failed. Please try again."
        );
    }

    return data;
}


// ==========================================
// 2. LOAD ITEMS FROM MONGODB
// ==========================================

async function loadAdminItems() {

    const container = document.getElementById("adminItems");

    if (!container) return;

    container.textContent = "Loading items...";

    try {

        const reports = await adminApiRequest(ADMIN_LIST_URL);

        adminReports = Array.isArray(reports) ? reports : [];

        renderAdminItems();

    } catch (error) {

        console.error("Could not load admin items:", error);

        container.textContent =
            error.message + " Make sure the CampusFind backend is running.";
    }
}


// ==========================================
// 3. UPDATE DASHBOARD STATISTICS
// ==========================================

function updateDashboardStatistics() {

    const total = adminReports.length;

    const pending = adminReports.filter(function (item) {
        return (item.approvalStatus || "Pending") !== "Approved";
    }).length;

    const approved = adminReports.filter(function (item) {
        return item.approvalStatus === "Approved";
    }).length;

    const lost = adminReports.filter(function (item) {
        return item.status === "Lost";
    }).length;

    const found = adminReports.filter(function (item) {
        return item.status === "Found";
    }).length;

    const resolved = adminReports.filter(function (item) {
        return item.resolutionStatus === "Resolved";
    }).length;

    const statistics = {
        totalCount: total,
        pendingCount: pending,
        approvedCount: approved,
        lostCount: lost,
        foundCount: found,
        resolvedCount: resolved
    };

    Object.keys(statistics).forEach(function (id) {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = statistics[id];
        }

    });
}


// ==========================================
// 4. DISPLAY AND FILTER ITEMS
// ==========================================

function renderAdminItems() {

    const container = document.getElementById("adminItems");

    if (!container) return;

    // Update all six statistics
    updateDashboardStatistics();

    const searchInput = document.getElementById("searchInput");

    const search = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const filtered = adminReports.filter(function (item) {

        const approval = item.approvalStatus || "Pending";

        const resolution = item.resolutionStatus || "Active";

        let matchesStatus = true;

        if (currentFilter === "Lost" || currentFilter === "Found") {

            matchesStatus = item.status === currentFilter;

        } else if (currentFilter === "Pending") {

            matchesStatus = approval !== "Approved";

        } else if (currentFilter === "Approved") {

            matchesStatus = approval === "Approved";

        } else if (currentFilter === "Resolved") {

            matchesStatus = resolution === "Resolved";
        }

        const matchesSearch = [
            item.name,
            item.category,
            item.location,
            item.description,
            item.ownerEmail,
            item.ownerPhone
        ].some(function (value) {

            return String(value || "")
                .toLowerCase()
                .includes(search);

        });

        return matchesStatus && matchesSearch;
    });


    container.innerHTML = "";

    if (filtered.length === 0) {

        container.innerHTML =
            '<div class="empty">No matching items found.</div>';

        return;
    }


    filtered.forEach(function (item) {

        const itemId = item._id || item.id;

        const isApproved = item.approvalStatus === "Approved";

        const resolutionStatus =
            item.resolutionStatus || "Active";


        // Main card
        const card = document.createElement("div");

        card.className = "admin-item";


        // Image
        const photo = document.createElement("div");

        photo.className = "item-photo";

        const img = document.createElement("img");

        img.src = item.image ||
            "https://placehold.co/400x250?text=No+Image";

        img.alt = item.name || "Reported item";

        photo.appendChild(img);


        // Information container
        const info = document.createElement("div");

        info.className = "item-info";


        // Item name
        const heading = document.createElement("h3");

        heading.textContent = item.name || "Untitled Item";


        // Lost / Found status
        const status = document.createElement("span");

        status.className = "status " +
            (item.status === "Lost" ? "lost" : "found");

        status.textContent = item.status || "Unknown";


        // Approval status
        const approval = document.createElement("div");

        approval.className = "approval-status " +
            (isApproved ? "approved" : "pending");

        approval.textContent = isApproved
            ? "Approved"
            : "Pending Approval";


        // Resolution status
        const resolution = document.createElement("p");

        resolution.textContent =
            "Item Status: " + resolutionStatus;

        resolution.style.fontWeight = "600";

        resolution.style.color =
            resolutionStatus === "Resolved"
                ? "#16a34a"
                : "#d97706";


        // Category
        const category = document.createElement("p");

        category.textContent =
            "Category: " + (item.category || "N/A");


        // Location
        const location = document.createElement("p");

        location.textContent =
            "Location: " + (item.location || "N/A");


        // Date
        const date = document.createElement("p");

        date.textContent =
            "Date: " + (item.date || "N/A");


        // Description
        const description = document.createElement("p");

        description.textContent =
            "Description: " + (item.description || "N/A");


        // Owner Email
        const ownerEmail = document.createElement("p");

        ownerEmail.textContent =
            "Owner Email: " + (item.ownerEmail || "N/A");


        // Owner Phone
        const ownerPhone = document.createElement("p");

        ownerPhone.textContent =
            "Owner Phone: " + (item.ownerPhone || "N/A");


        // Action buttons container
        const actions = document.createElement("div");

        actions.className = "admin-actions";


        // APPROVE ITEM
        const approveBtn = document.createElement("button");

        approveBtn.className = "action-btn approve-btn";

        approveBtn.textContent =
            isApproved ? "Already Approved" : "Approve Item";

        approveBtn.disabled = isApproved;

        approveBtn.addEventListener("click", function () {

            updateReport(
                itemId,
                { approvalStatus: "Approved" },
                "Item approved successfully!"
            );

        });


        // UPDATE ITEM
        const updateBtn = document.createElement("button");

        updateBtn.className = "action-btn update-btn";

        updateBtn.textContent = "Update Item";

        updateBtn.addEventListener("click", async function () {

            const name = prompt(
                "Enter item name:",
                item.name || ""
            );

            if (name === null) return;

            if (!name.trim()) {
                alert("Item name cannot be empty.");
                return;
            }


            const categoryValue = prompt(
                "Enter category:",
                item.category || ""
            );

            if (categoryValue === null) return;

            if (!categoryValue.trim()) {
                alert("Category cannot be empty.");
                return;
            }


            const locationValue = prompt(
                "Enter location:",
                item.location || ""
            );

            if (locationValue === null) return;

            if (!locationValue.trim()) {
                alert("Location cannot be empty.");
                return;
            }


            const dateValue = prompt(
                "Enter date:",
                item.date || ""
            );

            if (dateValue === null) return;

            if (!dateValue.trim()) {
                alert("Date cannot be empty.");
                return;
            }


            const descriptionValue = prompt(
                "Enter description:",
                item.description || ""
            );

            if (descriptionValue === null) return;

            if (!descriptionValue.trim()) {
                alert("Description cannot be empty.");
                return;
            }


            await updateReport(itemId, {

                name: name.trim(),

                category: categoryValue.trim(),

                location: locationValue.trim(),

                date: dateValue.trim(),

                description: descriptionValue.trim()

            }, "Item updated successfully!");

        });


        // DELETE ITEM
        const deleteBtn = document.createElement("button");

        deleteBtn.className = "delete-btn";

        deleteBtn.textContent = "Delete Item";

        deleteBtn.addEventListener("click", function () {

            if (confirm("Are you sure you want to delete this item?")) {

                deleteItem(itemId);

            }

        });


        // Add buttons and details
        actions.append(
            approveBtn,
            updateBtn,
            deleteBtn
        );

        info.append(
            heading,
            status,
            approval,
            resolution,
            category,
            location,
            date,
            description,
            ownerEmail,
            ownerPhone,
            actions
        );

        card.append(photo, info);

        container.appendChild(card);

    });
}


// ==========================================
// 5. UPDATE ITEM IN MONGODB
// ==========================================

async function updateReport(id, changes, successMessage) {

    try {

        await adminApiRequest(
            ADMIN_API_URL + "/" + encodeURIComponent(id),
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(changes)
            }
        );

        alert(successMessage || "Item updated successfully!");

        await loadAdminItems();

    } catch (error) {

        alert(error.message || "Unable to update item.");

    }
}


// ==========================================
// 6. DELETE ITEM FROM MONGODB
// ==========================================

async function deleteItem(id) {

    try {

        await adminApiRequest(
            ADMIN_API_URL + "/" + encodeURIComponent(id),
            {
                method: "DELETE"
            }
        );

        alert("Item deleted successfully!");

        await loadAdminItems();

    } catch (error) {

        alert(error.message || "Unable to delete item.");

    }
}


// ==========================================
// 7. START ADMIN DASHBOARD
// ==========================================

document.addEventListener("DOMContentLoaded", function () {

    if (!adminSessionIsValid) return;


    // Logout
    const logout = document.getElementById("adminLogout");

    if (logout) {

        logout.addEventListener("click", function () {

            sessionStorage.removeItem("campusAdminLoggedIn");

            sessionStorage.removeItem("campusAdminToken");

            sessionStorage.removeItem("campusAdminUser");

        });

    }


    // Filter buttons
    document.querySelectorAll(".filter-btn").forEach(function (button) {

        button.addEventListener("click", function () {

            document.querySelectorAll(".filter-btn").forEach(function (btn) {

                btn.classList.remove("active");

            });

            this.classList.add("active");

            currentFilter = this.dataset.filter || "All";

            renderAdminItems();

        });

    });


    // Search
    const searchInput = document.getElementById("searchInput");

    if (searchInput) {

        searchInput.addEventListener("input", renderAdminItems);

    }


    // Load all reports
    loadAdminItems();

});