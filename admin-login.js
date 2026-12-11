/* ==========================================
   CAMPUSFIND - ADMIN LOGIN (JWT AUTH)
========================================== */

document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("adminLoginForm");
    const message = document.getElementById("message");

    if (!form) return;

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (message) {
            message.textContent = "Checking admin account...";
            message.style.color = "#64748b";
        }

        try {
            const response = await fetch("http://localhost:5000/api/auth/admin-login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            const result = await response.json().catch(function () {
                return {};
            });

            if (!response.ok) {
                throw new Error(result.message || "Invalid admin email or password.");
            }

            sessionStorage.setItem("campusAdminToken", result.token);
            sessionStorage.setItem("campusAdminLoggedIn", "true");
            sessionStorage.setItem("campusAdminUser", JSON.stringify(result.user));

            window.location.href = "admin.html";
        } catch (error) {
            if (message) {
                message.textContent = error.message || "Admin login failed.";
                message.style.color = "#dc2626";
            }
        }
    });
});
