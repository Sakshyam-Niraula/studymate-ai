document.addEventListener("DOMContentLoaded", () => {
    const root = document.documentElement;

    // Theme toggle
    const themeToggle = document.getElementById("theme-toggle");
    const savedTheme = localStorage.getItem("studymate-theme");

    if (savedTheme === "light" || savedTheme === "dark") {
        root.setAttribute("data-theme", savedTheme);
    }

    function updateThemeButton() {
        if (!themeToggle) return;
        const isDark = root.getAttribute("data-theme") === "dark";
        themeToggle.innerHTML = isDark
            ? '<i class="fa-regular fa-sun" aria-hidden="true"></i>'
            : '<i class="fa-regular fa-moon" aria-hidden="true"></i>';
        themeToggle.setAttribute(
            "aria-label",
            isDark ? "Switch to light mode" : "Switch to dark mode"
        );
    }

    updateThemeButton();

    themeToggle?.addEventListener("click", () => {
        const nextTheme =
            root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", nextTheme);
        localStorage.setItem("studymate-theme", nextTheme);
        updateThemeButton();
    });

    // Mobile sidebar — selectors match the recovered HTML and CSS.
    const menuToggle = document.getElementById("mobile-menu");
    const sidebar = document.getElementById("sidebar");

    function closeSidebar() {
        sidebar?.classList.remove("open");
        menuToggle?.setAttribute("aria-expanded", "false");
    }

    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.addEventListener("click", () => {
        const isOpen = sidebar?.classList.toggle("open") ?? false;
        menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    sidebar?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeSidebar();
    });

    // Smooth in-page navigation.
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener("click", event => {
            const target = document.querySelector(link.getAttribute("href"));
            if (!target) return;
            event.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    });

    // PDF upload feedback and client-side validation.
    const uploadInput = document.getElementById("pdf-file");
    const fileNameDisplay = document.getElementById("file-name");
    const uploadForm = document.getElementById("upload-form");
    const uploadButton = uploadForm?.querySelector('button[type="submit"]');

    uploadInput?.addEventListener("change", () => {
        const file = uploadInput.files?.[0];

        if (fileNameDisplay) {
            fileNameDisplay.textContent = file
                ? `Selected: ${file.name}`
                : "No file selected";
        }

        if (!file) return;

        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        if (!isPdf) {
            alert("Please select a PDF file.");
            uploadInput.value = "";
            if (fileNameDisplay) fileNameDisplay.textContent = "No file selected";
            return;
        }

        if (file.size > 20 * 1024 * 1024) {
            alert("Please choose a PDF smaller than 20 MB.");
            uploadInput.value = "";
            if (fileNameDisplay) fileNameDisplay.textContent = "No file selected";
        }
    });

    uploadForm?.addEventListener("submit", event => {
        const file = uploadInput?.files?.[0];
        if (!file) {
            event.preventDefault();
            alert("Please choose a PDF first.");
            return;
        }

        if (uploadButton) {
            uploadButton.disabled = true;
            uploadButton.innerHTML =
                '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Uploading…';
        }
    });

    // Submit the tutor question with Enter.
    const questionInput = document.getElementById("question");
    const chatForm = document.getElementById("chat-form");

    questionInput?.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            chatForm?.requestSubmit();
        }
    });

    // Quiz option selection and generation state.
    document.querySelectorAll(".question-options input[type='radio']").forEach(input => {
        input.addEventListener("change", () => {
            const group = input.closest(".question-options");
            group?.querySelectorAll(".option").forEach(option => {
                option.classList.remove("selected");
            });
            input.closest(".option")?.classList.add("selected");
        });
    });

    const quizForm = document.getElementById("quiz-form");
    const quizButton = quizForm?.querySelector('button[type="submit"]');

    quizForm?.addEventListener("submit", () => {
        if (quizButton) {
            quizButton.disabled = true;
            quizButton.textContent = "Generating quiz…";
        }
    });

    // Feedback API: use the field names and endpoint implemented by Flask.
    const feedbackMessage = document.getElementById("feedback-message");
    const reportBox = document.getElementById("report-box");
    const reportInput = document.getElementById("report-input");

    function showFeedbackMessage(message, isError = false) {
        if (!feedbackMessage) return;
        feedbackMessage.textContent = message;
        feedbackMessage.classList.toggle("error", isError);
        feedbackMessage.setAttribute("role", "status");
    }

    window.sendFeedback = async function (feedbackType, button) {
        const buttons = document.querySelectorAll(".feedback-btn");
        buttons.forEach(item => { item.disabled = true; });

        try {
            const response = await fetch("/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    feedback_type: feedbackType,
                    details: ""
                })
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Feedback could not be saved.");
            }

            showFeedbackMessage(data.message || "Thank you for your feedback.");
            if (button) button.classList.add("selected");
        } catch (error) {
            console.error("StudyMate feedback error:", error);
            showFeedbackMessage(
                error.message || "We couldn't submit your feedback. Please try again.",
                true
            );
            buttons.forEach(item => { item.disabled = false; });
        }
    };

    window.showReportBox = function () {
        if (!reportBox) return;
        const isOpen = reportBox.classList.toggle("is-open");
        if (isOpen) reportInput?.focus();
    };

    window.sendReport = async function () {
        const details = reportInput?.value.trim();
        if (!details) {
            showFeedbackMessage("Please describe the problem first.", true);
            reportInput?.focus();
            return;
        }

        const reportButton = reportBox?.querySelector("button");
        if (reportButton) reportButton.disabled = true;

        try {
            const response = await fetch("/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    feedback_type: "report",
                    details
                })
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Your report could not be saved.");
            }

            showFeedbackMessage(data.message || "Thank you for your report.");
            if (reportInput) reportInput.value = "";
            reportBox?.classList.remove("is-open");
        } catch (error) {
            console.error("StudyMate report error:", error);
            showFeedbackMessage(
                error.message || "We couldn't submit your report. Please try again.",
                true
            );
        } finally {
            if (reportButton) reportButton.disabled = false;
        }
    };

    // Site-wide feedback form.
    const siteFeedbackForm = document.getElementById("site-feedback-form");
    const siteFeedbackStatus = document.getElementById("site-feedback-status");
    const siteFeedbackSubmit = document.getElementById("site-feedback-submit");

    siteFeedbackForm?.addEventListener("submit", async event => {
        event.preventDefault();
        const feedbackType = document.getElementById("site-feedback-type")?.value;
        const details = document.getElementById("site-feedback-details")?.value.trim();

        if (!details) {
            if (siteFeedbackStatus) {
                siteFeedbackStatus.textContent = "Please enter a message.";
                siteFeedbackStatus.classList.add("error");
            }
            return;
        }

        if (siteFeedbackSubmit) {
            siteFeedbackSubmit.disabled = true;
            siteFeedbackSubmit.textContent = "Sending…";
        }

        try {
            const response = await fetch("/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    feedback_type: feedbackType,
                    details,
                    page: window.location.pathname
                })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || "Feedback could not be sent.");
            }

            if (siteFeedbackStatus) {
                siteFeedbackStatus.textContent = data.message;
                siteFeedbackStatus.classList.remove("error");
            }
            siteFeedbackForm.reset();
        } catch (error) {
            if (siteFeedbackStatus) {
                siteFeedbackStatus.textContent = error.message || "Please try again.";
                siteFeedbackStatus.classList.add("error");
            }
        } finally {
            if (siteFeedbackSubmit) {
                siteFeedbackSubmit.disabled = false;
                siteFeedbackSubmit.innerHTML =
                    'Send feedback <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
            }
        }
    });

    // Reveal elements as they enter the viewport.
    const revealElements = document.querySelectorAll(
        ".action-card, .tool-card, .upload-panel, .chat-panel"
    );

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
            });
        }, { threshold: 0.12 });

        revealElements.forEach(element => observer.observe(element));
    } else {
        revealElements.forEach(element => element.classList.add("visible"));
    }

    // Load the student's private activity summary.
    const progressRoot = document.getElementById("progress");
    if (progressRoot) {
        const progressSync = document.getElementById("progress-sync");
        const progressFields = {
            uploads: "progress-uploads",
            questions: "progress-questions",
            quizzes: "progress-quizzes",
            flashcards: "progress-flashcards"
        };
        const activityLabels = {
            pdf_uploaded: "Uploaded a PDF",
            tutor_question: "Asked the AI tutor a question",
            quiz_generated: "Generated a quiz",
            quiz_completed: "Completed a quiz",
            flashcards_generated: "Created flashcards",
            notes_generated: "Generated study notes",
            summary_generated: "Created a study summary"
        };
        fetch("/api/dashboard-summary")
            .then(response => {
                if (!response.ok) throw new Error("Progress could not be loaded.");
                return response.json();
            })
            .then(data => {
                Object.entries(progressFields).forEach(([key, id]) => {
                    const node = document.getElementById(id);
                    if (node) node.textContent = Number(data[key] || 0).toLocaleString();
                });
                if (progressSync) progressSync.textContent = data.synced
                    ? "Synced to your account"
                    : "Device session only";
                const list = document.getElementById("progress-recent");
                if (!list) return;
                list.replaceChildren();
                const recent = Array.isArray(data.recent) ? data.recent : [];
                if (!recent.length) {
                    const empty = document.createElement("p");
                    empty.className = "activity-empty";
                    empty.textContent = "No activity yet. Upload a PDF or start a focus session to begin.";
                    list.appendChild(empty);
                    return;
                }
                recent.forEach(item => {
                    const row = document.createElement("div");
                    row.className = "activity-row";
                    const icon = document.createElement("span");
                    icon.className = "activity-row-icon";
                    icon.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
                    const title = document.createElement("strong");
                    title.textContent = activityLabels[item.activity_type] || "Study activity";
                    const time = document.createElement("time");
                    const date = new Date(item.created_at);
                    time.textContent = Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
                    row.append(icon, title, time);
                    list.appendChild(row);
                });
            })
            .catch(error => {
                if (progressSync) progressSync.textContent = "Progress temporarily unavailable";
                console.warn("StudyMate progress:", error);
            });
    }

    console.info("StudyMate AI frontend initialized.");


    // Pomodoro focus timer. The countdown uses an absolute deadline so it
    // remains accurate when the tab is backgrounded or the device sleeps.
    const pomodoroRoot = document.getElementById("pomodoro-app");
    if (pomodoroRoot) {
        const $ = id => document.getElementById(id);
        const storeKey = "studymate-pomodoro-v1";
        const todayKey = new Date().toLocaleDateString("en-CA");
        const defaults = { focus: 25, short: 5, long: 15 };
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch (_) {}
        const settings = { ...defaults, ...(saved.settings || {}) };
        let mode = ["focus", "short", "long"].includes(saved.mode) ? saved.mode : "focus";
        let running = Boolean(saved.running);
        let deadline = running ? Number(saved.deadline) : null;
        let remaining = running && Number(deadline) > Date.now()
            ? Math.ceil((Number(deadline) - Date.now()) / 1000)
            : (Number.isFinite(saved.remaining) ? saved.remaining : settings[mode] * 60);
        let completedInCycle = Math.max(0, Math.min(3, Number(saved.completedInCycle) || 0));
        let history = Array.isArray(saved.history) ? saved.history.filter(item => item && item.date && Number.isFinite(item.minutes)) : [];

        const modeNames = { focus: "FOCUS SESSION", short: "SHORT BREAK", long: "LONG BREAK" };
        const modeSeconds = () => settings[mode] * 60;
        const persist = () => {
            try {
                localStorage.setItem(storeKey, JSON.stringify({
                    settings, mode, running, deadline, remaining, completedInCycle,
                    history: history.slice(-100)
                }));
            } catch (error) { console.warn("Pomodoro state could not be saved locally.", error); }
        };
        const todayHistory = () => history.filter(item => item.date === todayKey && item.type === "focus");
        const render = () => {
            const seconds = running ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : Math.max(0, remaining);
            const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
            const secs = (seconds % 60).toString().padStart(2, "0");
            $("pomodoro-time").textContent = mins + ":" + secs;
            $("pomodoro-mode-label").textContent = modeNames[mode];
            $("pomodoro-state").textContent = running ? "Stay in the zone" : (seconds === 0 ? "Interval complete" : "Ready when you are");
            $("pomodoro-start").innerHTML = running
                ? '<i class="fa-solid fa-pause"></i> Pause'
                : '<i class="fa-solid fa-play"></i> ' + (seconds < modeSeconds() ? "Resume" : (mode === "focus" ? "Start focus" : "Start break"));
            $("pomodoro-ring").style.setProperty("--progress", (1 - seconds / modeSeconds()) * 100 + "%");
            $("pomodoro-ring").classList.toggle("is-break", mode !== "focus");
            $("pomodoro-today-minutes").textContent = todayHistory().reduce((sum, item) => sum + item.minutes, 0);
            $("pomodoro-today-sessions").textContent = todayHistory().length;
            $("pomodoro-dots").querySelectorAll("span").forEach((dot, index) => {
                dot.classList.toggle("done", index < completedInCycle);
                dot.classList.toggle("active", index === completedInCycle && mode === "focus");
            });
            ["focus", "short", "long"].forEach(key => {
                const input = $("pomodoro-" + key + "-length");
                if (input && document.activeElement !== input) input.value = settings[key];
            });
            pomodoroRoot.classList.toggle("is-running", running);
            persist();
        };
        const status = message => { $("pomodoro-status").textContent = message; };
        const setMode = next => {
            mode = next;
            remaining = modeSeconds();
            deadline = null;
            running = false;
            render();
        };
        const start = () => {
            if (remaining <= 0) remaining = modeSeconds();
            deadline = Date.now() + remaining * 1000;
            running = true;
            status(mode === "focus" ? "Focus session in progress. You’ve got this." : "Break time. Step away for a moment.");
            render();
        };
        const pause = () => {
            remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            running = false;
            deadline = null;
            status("Timer paused. Resume whenever you're ready.");
            render();
        };
        const finishInterval = async () => {
            running = false;
            deadline = null;
            remaining = 0;
            if (mode === "focus") {
                const minutes = settings.focus;
                history.push({ type: "focus", minutes, date: todayKey, at: new Date().toISOString() });
                completedInCycle = (completedInCycle + 1) % 4;
                persist();
                status("Focus interval complete! Take a well-earned break.");
                try {
                    const response = await fetch("/api/focus-sessions", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ session_type: "focus", duration_minutes: minutes })
                    });
                    const data = await response.json();
                    if (!response.ok || !data.success) throw new Error(data.message || "Cloud sync unavailable.");
                    status(data.storage === "persistent" ? "Focus session completed and synced." : "Focus session completed. Saved on this device; cloud sync is not configured.");
                } catch (error) {
                    status("Focus session completed and counted here. Cloud sync will retry on a future session.");
                    console.warn("Pomodoro sync:", error);
                }
                setMode(completedInCycle === 0 ? "long" : "short");
            } else {
                status("Break complete. Ready for another focus interval?");
                setMode("focus");
            }
        };
        $("pomodoro-start").addEventListener("click", () => running ? pause() : start());
        $("pomodoro-reset").addEventListener("click", () => {
            running = false; deadline = null; remaining = modeSeconds();
            status("Timer reset.");
            render();
        });
        $("pomodoro-skip").addEventListener("click", () => {
            if (mode === "focus") setMode(completedInCycle === 3 ? "long" : "short");
            else setMode("focus");
            status("Switched to the next interval.");
        });
        ["focus", "short", "long"].forEach(key => {
            $("pomodoro-" + key + "-length").addEventListener("change", event => {
                const min = key === "focus" ? 5 : key === "short" ? 1 : 5;
                const max = key === "focus" ? 90 : key === "short" ? 30 : 60;
                const value = Math.max(min, Math.min(max, Number(event.target.value) || defaults[key]));
                settings[key] = value;
                event.target.value = value;
                if (!running && mode === key) remaining = value * 60;
                status("Timer settings updated.");
                render();
            });
        });
        const tick = () => {
            if (!running) return;
            remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            if (remaining <= 0) finishInterval();
            else render();
        };
        render();
        if (running) status("Timer restored. Your focus session is still running.");
        window.setInterval(tick, 500);
        if (running && Number(deadline) <= Date.now()) tick();
        document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
    }
});
