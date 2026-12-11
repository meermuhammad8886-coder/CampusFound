const API_URL = "http://localhost:5000";

document.addEventListener("DOMContentLoaded", function () {

    const container = document.getElementById("myReportsContainer");
    const welcomeMessage = document.getElementById("welcomeMessage");
    const logoutButton = document.getElementById("userLogoutButton");

    const token = sessionStorage.getItem("campusUserToken");
    const userData = sessionStorage.getItem("campusUser");

    if (!token) {
        alert("Please login first.");
        window.location.href = "login.html";
        return;
    }

    if (userData && welcomeMessage) {
        try {
            const user = JSON.parse(userData);
            welcomeMessage.textContent =
                "Welcome, " + (user.fullName || "Student") +
                "! Here are your reports.";
        } catch (error) {
            welcomeMessage.textContent = "Here are your reports.";
        }
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            sessionStorage.removeItem("campusUserToken");
            sessionStorage.removeItem("campusUser");
            window.location.href = "login.html";
        });
    }

    loadMyReports();

    // LOAD REPORTS
    async function loadMyReports() {
        try {
            const response = await fetch(
                API_URL + "/api/my-reports",
                {
                    headers: {
                        Authorization: "Bearer " + token
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not load reports.");
            }

            updateStatistics(data);
            displayMyReports(data);

        } catch (error) {
            console.error(error);
            container.innerHTML =
                '<div class="my-reports-message">' +
                error.message +
                '</div>';
        }
    }

    // STUDENT STATISTICS
    function updateStatistics(reports) {
        document.getElementById("studentTotalCount").textContent =
            reports.length;

        document.getElementById("studentPendingCount").textContent =
            reports.filter(item =>
                item.approvalStatus !== "Approved"
            ).length;

        document.getElementById("studentApprovedCount").textContent =
            reports.filter(item =>
                item.approvalStatus === "Approved"
            ).length;

        document.getElementById("studentResolvedCount").textContent =
            reports.filter(item =>
                item.resolutionStatus === "Resolved"
            ).length;
    }

    // MARK REPORT AS RESOLVED
    async function resolveReport(itemId, button) {

        if (!confirm("Have you recovered your item? Mark it as Resolved?")) {
            return;
        }

        button.disabled = true;
        button.textContent = "Updating...";

        try {
            // IMPORTANT: This URL matches the route in server.js
            const response = await fetch(
                API_URL + "/api/items/" +
                encodeURIComponent(itemId) + "/resolve",
                {
                    method: "PATCH",
                    headers: {
                        Authorization: "Bearer " + token
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not resolve report.");
            }

            alert("Report marked as Resolved successfully!");

            await loadMyReports();

        } catch (error) {
            alert(error.message);
            button.disabled = false;
            button.textContent = "Mark as Resolved";
        }
    }

    // DISPLAY REPORT CARDS
    function displayMyReports(reports) {

        container.innerHTML = "";

        if (!reports.length) {
            container.innerHTML =
                '<div class="my-reports-message">' +
                'You have not submitted any reports yet.' +
                '</div>';
            return;
        }

        reports.forEach(function (item) {

            const card = document.createElement("div");
            card.className = "my-report-card";

            const image = document.createElement("img");
            image.className = "my-report-image";
            image.src = item.image ||
                "https://placehold.co/400x250?text=No+Image";
            image.alt = item.name || "Reported item";

            image.onerror = function () {
                this.onerror = null;
                this.src = "https://placehold.co/400x250?text=No+Image";
            };

            const info = document.createElement("div");
            info.className = "my-report-info";

            const type = document.createElement("span");
            type.className =
                "my-report-status " +
                (item.status === "Lost" ? "status-lost" : "status-found");
            type.textContent = item.status;

            const isApproved = item.approvalStatus === "Approved";

            const approval = document.createElement("span");
            approval.className =
                "my-report-status " +
                (isApproved ? "approval-approved" : "approval-pending");
            approval.textContent = isApproved ? "Approved" : "Pending";

            const isResolved = item.resolutionStatus === "Resolved";

            const resolution = document.createElement("span");
            resolution.className =
                "my-report-status " +
                (isResolved ? "resolution-resolved" : "resolution-active");
            resolution.textContent = isResolved ? "Resolved" : "Active";

            const heading = document.createElement("h3");
            heading.textContent = item.name || "Untitled Item";

            const category = document.createElement("p");
            category.textContent = "Category: " + (item.category || "N/A");

            const location = document.createElement("p");
            location.textContent = "Location: " + (item.location || "N/A");

            const date = document.createElement("p");
            date.textContent = "Date: " + (item.date || "N/A");

            const description = document.createElement("p");
            description.textContent =
                "Description: " + (item.description || "N/A");

            info.append(
                type,
                approval,
                resolution,
                heading,
                category,
                location,
                date,
                description
            );

            // BUTTON ONLY FOR APPROVED ACTIVE REPORTS
            if (isApproved && !isResolved) {

                const resolveButton = document.createElement("button");

                resolveButton.type = "button";
                resolveButton.className = "resolve-report-btn";
                resolveButton.textContent = "Mark as Resolved";

                resolveButton.style.display = "block";
                resolveButton.style.width = "100%";
                resolveButton.style.marginTop = "18px";
                resolveButton.style.padding = "13px";
                resolveButton.style.background = "#16a34a";
                resolveButton.style.color = "#ffffff";
                resolveButton.style.border = "none";
                resolveButton.style.borderRadius = "8px";
                resolveButton.style.fontWeight = "700";
                resolveButton.style.cursor = "pointer";

                resolveButton.addEventListener("click", function () {
                    resolveReport(item._id, resolveButton);
                });

                info.appendChild(resolveButton);
            }

            card.append(image, info);
            container.appendChild(card);
        });
    }

});