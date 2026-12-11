/* ==========================================
   CAMPUSFIND - JAVASCRIPT (MONGODB API)
========================================== */

// Backend address. Keep this as localhost while testing on your laptop.
const API_BASE_URL = "http://localhost:5000";

/* 1. SEND / GET DATA FROM BACKEND */

async function apiRequest(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    const userToken = sessionStorage.getItem("campusUserToken");

    // Send the student's JWT when one exists. Public GET requests also work without it.
    if (userToken && !headers.Authorization) {
        headers.Authorization = "Bearer " + userToken;
    }

    const response = await fetch(API_BASE_URL + endpoint, {
        ...options,
        headers
    });
    const data = await response.json().catch(function() {
        return {};
    });

    if (!response.ok) {
        if (response.status === 401 && endpoint === "/api/items") {
            sessionStorage.removeItem("campusUserToken");
            sessionStorage.removeItem("campusUser");
        }
        throw new Error(
            data.error || data.message || "Request failed. Please try again."
        );
    }

    return data;
}

function requireUserLogin() {
    const token = sessionStorage.getItem("campusUserToken");

    if (!token) {
        alert("Please login with your student account before submitting a report.");
        window.location.href = "login.html";
        return false;
    }

    return true;
}

async function getReports() {
    return await apiRequest("/api/items");
}

/* 2. CONVERT UPLOADED IMAGE */

function readImage(file) {
    return new Promise(function(resolve, reject) {
        if (!file) {
            resolve("");
            return;
        }

        if (!file.type.startsWith("image/")) {
            reject(new Error("Please select a valid image."));
            return;
        }

        if (file.size > 1024 * 1024) {
            reject(new Error("Image must be smaller than 1 MB."));
            return;
        }

        const reader = new FileReader();

        reader.onload = function() {
            resolve(reader.result);
        };

        reader.onerror = function() {
            reject(new Error("Image could not be read."));
        };

        reader.readAsDataURL(file);
    });
}

/* 3. SEARCH ITEMS */

function searchItems() {
    const searchInput = document.getElementById("searchInput");
    if (!searchInput) return;

    const input = searchInput.value.toLowerCase().trim();
    const cards = document.querySelectorAll(".item-card");

    cards.forEach(function(card) {
        const name = card.querySelector("h3");
        if (!name) return;

        card.style.display = name.textContent.toLowerCase().includes(input)
            ? ""
            : "none";
    });
}

/* 4. LOGIN FORM */

async function loginUser(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
        const result = await apiRequest("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        sessionStorage.setItem("campusUserToken", result.token);
        sessionStorage.setItem("campusUser", JSON.stringify(result.user));

        alert("Login successful!");
        window.location.href = "index.html";
    } catch (error) {
        alert(error.message || "Login failed. Check your email and password.");
    }
}

/* 5. SIGN UP FORM */

async function signupUser(event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const studentId = document.getElementById("studentId").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("confirmPassword").value;

    if (password !== confirm) {
        alert("Passwords do not match!");
        return;
    }

    try {
        const result = await apiRequest("/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fullName, email, studentId, password })
        });

        alert(result.message || "Account created successfully! Please login.");
        window.location.href = "login.html";
    } catch (error) {
        alert(error.message || "Account could not be created.");
    }
}

/* 6. SUBMIT LOST ITEM TO MONGODB */

async function submitLostItem(event) {
    event.preventDefault();

    if (!requireUserLogin()) return;

    const fileInput = document.getElementById("lostImage");
    const file = fileInput ? fileInput.files[0] : null;

    try {
        const image = await readImage(file);

        const report = {
            name: document.getElementById("lostName").value.trim(),
            category: document.getElementById("lostCategory").value,
            description: document.getElementById("lostDescription").value.trim(),
            location: document.getElementById("lostLocation").value.trim(),
            date: document.getElementById("lostDate").value,
            ownerEmail: document.getElementById("lostOwnerEmail").value.trim(),
            ownerPhone: document.getElementById("lostOwnerPhone").value.trim(),
            status: "Lost",
            approvalStatus: "Pending",
            image: image
        };

        await apiRequest("/api/items", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(report)
        });

        alert("Lost item submitted! Waiting for admin approval.");
        window.location.href = "index.html";

    } catch (error) {
        alert(error.message || "Lost item could not be submitted.");
    }
}

/* 7. SUBMIT FOUND ITEM TO MONGODB */

async function submitFoundItem(event) {
    event.preventDefault();

    if (!requireUserLogin()) return;

    const fileInput = document.getElementById("foundImage");
    const file = fileInput ? fileInput.files[0] : null;

    try {
        const image = await readImage(file);

        const report = {
            name: document.getElementById("foundName").value.trim(),
            category: document.getElementById("foundCategory").value,
            description: document.getElementById("foundDescription").value.trim(),
            location: document.getElementById("foundLocation").value.trim(),
            date: document.getElementById("foundDate").value,
            ownerEmail: document.getElementById("foundOwnerEmail").value.trim(),
            ownerPhone: document.getElementById("foundOwnerPhone").value.trim(),
            status: "Found",
            approvalStatus: "Pending",
            image: image
        };

        await apiRequest("/api/items", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(report)
        });

        alert("Found item submitted! Waiting for admin approval.");
        window.location.href = "index.html";

    } catch (error) {
        alert(error.message || "Found item could not be submitted.");
    }
}

/* 8. DISPLAY APPROVED REPORTS ON HOME PAGE */

async function displayReports() {
    const container = document.getElementById("itemsContainer");
    if (!container) return;

    container.querySelectorAll(".dynamic-report").forEach(function(card) {
        card.remove();
    });

    try {
        const reports = await getReports();

        const approvedReports = reports.filter(function(report) {
            return report.approvalStatus === "Approved";
        });

        approvedReports.forEach(function(report) {
            const card = document.createElement("div");
            card.className = "item-card dynamic-report";

            const imageBox = document.createElement("div");
            imageBox.className = "item-image";

            const img = document.createElement("img");
            img.src = report.image || "https://placehold.co/300x200?text=No+Image";
            img.alt = report.name || "Reported item";
            imageBox.appendChild(img);

            const info = document.createElement("div");
            info.className = "item-info";

            const label = document.createElement("span");
            label.className = report.status === "Lost" ? "lost-label" : "found-label";
            label.textContent = report.status;

            const heading = document.createElement("h3");
            heading.textContent = report.name || "Unnamed item";

            const description = document.createElement("p");
            description.textContent = report.description || "";

            const location = document.createElement("p");
            location.textContent = "Location: " + (report.location || "Not specified");

            const category = document.createElement("p");
            category.textContent = "Category: " + (report.category || "Not specified");

            const date = document.createElement("p");
            date.textContent = "Date: " + (report.date || "Not specified");

            const detailsButton = document.createElement("a");
            detailsButton.className = "details-btn";
            detailsButton.href = "item-details.html?id=" + encodeURIComponent(report._id);
            detailsButton.textContent = "View Details →";

            info.append(
                label,
                heading,
                description,
                location,
                category,
                date,
                detailsButton
            );

            card.append(imageBox, info);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("Could not load reports:", error);
    }
}

/* 9. DISPLAY SELECTED ITEM DETAILS FROM MONGODB */

async function displayItemDetails() {
    const detailsContent = document.getElementById("itemDetailsContent");
    if (!detailsContent) return;

    const params = new URLSearchParams(window.location.search);
    const itemId = params.get("id");

    if (!itemId) {
        document.getElementById("detailsName").textContent = "Item not found";
        return;
    }

    try {
        const report = await apiRequest("/api/items/" + encodeURIComponent(itemId));

        document.getElementById("detailsImage").src =
            report.image || "https://placehold.co/500x250?text=No+Image";

        document.getElementById("detailsName").textContent = report.name || "";
        document.getElementById("detailsCategory").textContent = report.category || "";
        document.getElementById("detailsStatus").textContent = report.status || "";
        document.getElementById("detailsLocation").textContent = report.location || "";
        document.getElementById("detailsDate").textContent = report.date || "";
        document.getElementById("detailsDescription").textContent = report.description || "";

        // Show owner email
        const email = document.createElement("p");
        const emailLabel = document.createElement("strong");
        emailLabel.textContent = "Owner Email: ";
        email.appendChild(emailLabel);

        if (report.ownerEmail) {
            const emailLink = document.createElement("a");
            emailLink.href = "mailto:" + report.ownerEmail;
            emailLink.textContent = report.ownerEmail;
            email.appendChild(emailLink);
        } else {
            email.appendChild(document.createTextNode("Not available"));
        }

        detailsContent.appendChild(email);

        // Show owner phone
        const phone = document.createElement("p");
        const phoneLabel = document.createElement("strong");
        phoneLabel.textContent = "Owner Phone: ";
        phone.appendChild(phoneLabel);

        if (report.ownerPhone) {
            const phoneLink = document.createElement("a");
            phoneLink.href = "tel:" + report.ownerPhone;
            phoneLink.textContent = report.ownerPhone;
            phone.appendChild(phoneLink);
        } else {
            phone.appendChild(document.createTextNode("Not available"));
        }

        detailsContent.appendChild(phone);

        // Contact owner button
        const contactButton = document.getElementById("contactOwnerBtn");

        if (contactButton) {
            if (report.ownerEmail) {
                contactButton.onclick = function() {
                    window.location.href =
                        "mailto:" + report.ownerEmail +
                        "?subject=" + encodeURIComponent("Regarding your " + report.name);
                };
            } else {
                contactButton.disabled = true;
                contactButton.textContent = "Owner Email Not Available";
            }
        }

    } catch (error) {
        document.getElementById("detailsName").textContent = "Item not found";
        console.error("Could not load item details:", error);
    }
}

/* 10. RUN WHEN PAGE LOADS */

document.addEventListener("DOMContentLoaded", function() {

    displayReports();
    displayItemDetails();

    const searchButton = document.getElementById("searchButton");
    if (searchButton) {
        searchButton.addEventListener("click", searchItems);
    }

    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", loginUser);
    }

    const signupForm = document.getElementById("signupForm");
    if (signupForm) {
        signupForm.addEventListener("submit", signupUser);
    }

    const lostForm = document.getElementById("lostItemForm");
    if (lostForm) {
        lostForm.addEventListener("submit", submitLostItem);
    }

    const foundForm = document.getElementById("foundItemForm");
    if (foundForm) {
        foundForm.addEventListener("submit", submitFoundItem);
    }

    const forgotLink = document.getElementById("forgotPasswordLink");
    if (forgotLink) {
        forgotLink.addEventListener("click", function(event) {
            event.preventDefault();
            alert("Please contact admin to reset your password.");
        });
    }

});
