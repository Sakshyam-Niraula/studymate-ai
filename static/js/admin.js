document.addEventListener("DOMContentLoaded", () => {
    const tokenInput = document.getElementById("admin-token");
    const status = document.getElementById("admin-status");
    const results = document.getElementById("admin-results");
    const loadButton = document.getElementById("load-metrics");
    const refreshButton = document.getElementById("refresh-metrics");

    async function loadMetrics() {
        const token = tokenInput.value.trim();
        if (!token) {
            status.textContent = "Enter the admin access token.";
            tokenInput.focus();
            return;
        }
        loadButton.disabled = true;
        refreshButton.disabled = true;
        status.textContent = "Loading private aggregate metrics…";
        try {
            const response = await fetch("/api/admin/metrics", {
                headers: { "Authorization": "Bearer " + token }
            });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || "Could not load analytics.");
            const values = {
                active: "active_workspaces_7d",
                total: "total_workspaces_seen",
                uploads: "pdf_uploads",
                questions: "tutor_questions",
                quizzes: "quizzes",
                neb: "neb_resources",
                flashcards: "flashcard_sets",
                notes: "notes",
                summaries: "summaries",
                "focus-sessions": "focus_sessions",
                "focus-minutes": "focus_minutes",
                feedback: "feedback_received",
                "ai-success": "ai_requests_succeeded",
                "ai-failed": "ai_requests_failed",
                "ai-latency": "average_ai_response_ms"
            };
            Object.entries(values).forEach(([id, key]) => {
                const node = document.getElementById("m-" + id);
                if (node) node.textContent = Number(data[key] || 0).toLocaleString();
            });
            document.getElementById("data-note").textContent = data.sampled
                ? "At least one metric reached the 10,000-row query cap; counts may be partial."
                : "Metrics are aggregate counts from the private StudyMate database.";
            results.hidden = false;
            status.textContent = "Metrics updated.";
        } catch (error) {
            status.textContent = error.message || "Could not load analytics.";
            results.hidden = true;
        } finally {
            loadButton.disabled = false;
            refreshButton.disabled = false;
        }
    }

    loadButton.addEventListener("click", loadMetrics);
    refreshButton.addEventListener("click", loadMetrics);
    tokenInput.addEventListener("keydown", event => {
        if (event.key === "Enter") loadMetrics();
    });
});
