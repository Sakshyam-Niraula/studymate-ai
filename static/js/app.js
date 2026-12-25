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


    const restoreY = sessionStorage.getItem("studymate-restore-scroll");
    if (restoreY !== null) { sessionStorage.removeItem("studymate-restore-scroll"); requestAnimationFrame(() => window.scrollTo(0, Number(restoreY) || 0)); }

    function renderStudyMarkdown(target, source) {
        if (!target) return;
        target.replaceChildren();
        const lines = String(source || "").replace(/&#x20;/gi, " ").replace(/\r/g, "").split("\n");
        let list = null;
        const inline = (node, text) => {
            const re = /\*\*(.+?)\*\*|\*(.+?)\*|\$([^$]+)\$/g;
            let last = 0, match;
            while ((match = re.exec(text))) {
                node.append(document.createTextNode(text.slice(last, match.index)));
                const el = document.createElement(match[1] ? "strong" : match[2] ? "em" : "span");
                const value = match[1] || match[2] || match[3];
                el.textContent = match[3]
                    ? value.replace(/\\times/g, "×").replace(/\\text\{([^}]+)\}/g, "$1").replace(/\\mathrm\{([^}]+)\}/g, "$1").replace(/\\cdot/g, "·").replace(/\\,/g, " ")
                    : value;
                node.appendChild(el); last = re.lastIndex;
            }
            node.append(document.createTextNode(text.slice(last)));
        };
        lines.forEach(raw => {
            const value = raw.trim(); if (!value) { list = null; return; }
            if (/^---+$/.test(value)) { list = null; target.appendChild(document.createElement("hr")); return; }
            const heading = /^(#{1,3})\s+(.+)$/.exec(value);
            if (heading) { list = null; const el = document.createElement(heading[1].length === 1 ? "h3" : "h4"); inline(el, heading[2]); target.appendChild(el); return; }
            const bullet = /^(?:[-*•])\s+(.+)$/.exec(value);
            if (bullet) { if (!list || list.tagName !== "UL") { list = document.createElement("ul"); target.appendChild(list); } const li = document.createElement("li"); inline(li, bullet[1]); list.appendChild(li); return; }
            list = null; const p = document.createElement("p"); inline(p, value); target.appendChild(p);
        });
    }
    function showStudyLoading(form, message) {
        let node = form && form.parentElement.querySelector(":scope > .study-loading");
        if (!node && form) { node = document.createElement("div"); node.className = "study-loading"; node.setAttribute("role", "status"); node.setAttribute("aria-live", "polite"); form.insertAdjacentElement("afterend", node); }
        if (node) { node.replaceChildren(); const spinner = document.createElement("span"); spinner.className = "study-spinner"; const label = document.createElement("span"); label.textContent = message; node.append(spinner, label); }
        return node;
    }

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

    uploadForm?.addEventListener("submit", async event => {
        event.preventDefault();
        const file = uploadInput?.files?.[0];
        if (!file) { alert("Please choose a PDF first."); return; }
        if (uploadButton) { uploadButton.disabled = true; uploadButton.textContent = "Uploading…"; }
        const loading = showStudyLoading(uploadForm, "Uploading and extracting your PDF…");
        try {
            const response = await fetch("/upload", { method: "POST", body: new FormData(uploadForm) });
            const page = new DOMParser().parseFromString(await response.text(), "text/html");
            const success = page.querySelector(".alert-success span")?.textContent?.trim();
            const error = page.querySelector(".alert-error span")?.textContent?.trim();
            if (!response.ok || error || !success) throw new Error(error || "The PDF could not be uploaded.");
            let status = uploadForm.parentElement.querySelector(".study-form-status");
            if (!status) { status = document.createElement("p"); status.className = "study-form-status"; uploadForm.insertAdjacentElement("afterend", status); }
            status.textContent = success; status.classList.remove("study-inline-alert");
            let current = uploadForm.parentElement.querySelector(".loaded-document");
            if (!current) { current = document.createElement("div"); current.className = "loaded-document"; uploadForm.parentElement.appendChild(current); }
            current.textContent = "Currently loaded: " + file.name;
            uploadForm.reset(); if (fileNameDisplay) fileNameDisplay.textContent = "No file selected";
        } catch (error) {
            let status = uploadForm.parentElement.querySelector(".study-form-status");
            if (!status) { status = document.createElement("p"); status.className = "study-form-status"; uploadForm.insertAdjacentElement("afterend", status); }
            status.textContent = error.message || "Upload failed."; status.classList.add("study-inline-alert");
        } finally {
            loading?.remove();
            if (uploadButton) { uploadButton.disabled = false; uploadButton.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Upload Material'; }
        }
    });

    // Submit the tutor question with Enter.
    const questionInput = document.getElementById("question");
    const chatForm = document.getElementById("chat-form");

    questionInput?.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); chatForm?.requestSubmit(); } });
    chatForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (!questionInput?.value.trim()) return;
        const button = chatForm.querySelector('button[type="submit"]');
        const original = button?.innerHTML;
        if (button) { button.disabled = true; button.textContent = "Thinking…"; }
        const loading = showStudyLoading(chatForm, "StudyMate is reading your material and preparing an answer…");
        try {
            const response = await fetch("/ask", { method: "POST", body: new FormData(chatForm), headers: { "X-Requested-With": "XMLHttpRequest" } });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || "The answer could not be generated.");
            let box = document.querySelector(".answer-box");
            if (!box) {
                box = document.createElement("div"); box.className = "answer-box";
                const heading = document.createElement("div"); heading.className = "answer-heading";
                const strong = document.createElement("strong"); strong.textContent = "StudyMate’s answer"; heading.appendChild(strong);
                const content = document.createElement("div"); content.className = "answer-content"; content.id = "answer-content"; content.setAttribute("aria-live", "polite");
                box.append(heading, content); chatForm.insertAdjacentElement("beforebegin", box);
            }
            renderStudyMarkdown(box.querySelector(".answer-content"), data.answer);
            questionInput.value = ""; box.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch (error) {
            let status = chatForm.parentElement.querySelector(".study-form-status");
            if (!status) { status = document.createElement("p"); status.className = "study-form-status"; chatForm.insertAdjacentElement("afterend", status); }
            status.textContent = error.message || "Something went wrong. Please try again."; status.classList.add("study-inline-alert");
        } finally {
            loading?.remove(); if (button) { button.disabled = false; button.innerHTML = original || "Ask AI"; }
        }
    });
    const initialAnswer = document.getElementById("answer-content"); if (initialAnswer) renderStudyMarkdown(initialAnswer, initialAnswer.textContent);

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
        sessionStorage.setItem("studymate-restore-scroll", String(window.scrollY));
        if (quizButton) { quizButton.disabled = true; quizButton.textContent = "Checking answers…"; }
        showStudyLoading(quizForm, "Checking your answers and preparing the results…");
    });
    const classicQuizForm = document.getElementById("classic-quiz-generator");
    classicQuizForm?.addEventListener("submit", () => {
        sessionStorage.setItem("studymate-restore-scroll", String(window.scrollY));
        const button = classicQuizForm.querySelector('button[type="submit"]');
        if (button) { button.disabled = true; button.textContent = "Generating quiz…"; }
        showStudyLoading(classicQuizForm, "Generating questions from your uploaded material…");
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
            flashcards: "progress-flashcards",
            neb_resources: "progress-neb"
        };
        const activityLabels = {
            pdf_uploaded: "Uploaded a PDF",
            tutor_question: "Asked the AI tutor a question",
            quiz_generated: "Generated a quiz",
            quiz_completed: "Completed a quiz",
            flashcards_generated: "Created flashcards",
            notes_generated: "Generated study notes",
            summary_generated: "Created a study summary",
            neb_resource_generated: "Generated NEB practice material"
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
                    status(data.storage === "persistent" ? "Focus session completed and synced." : "Focus session completed. Saved temporarily; cloud storage is not configured.");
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

    // NEB study studio
    const nebForm = document.getElementById("neb-form");
    const nebMode = document.getElementById("neb-mode");
    const nebCountLabel = document.getElementById("neb-count-label");
    const nebResult = document.getElementById("neb-result");
    const nebGenerate = document.getElementById("neb-generate");
    const createText = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = String(text);
        return node;
    };
    const updateNebMode = () => {
        if (nebCountLabel && nebMode) {
            nebCountLabel.hidden = !["mcq", "short_answer"].includes(nebMode.value);
        }
    };
    nebMode?.addEventListener("change", updateNebMode);
    updateNebMode();

    const renderNebResource = data => {
        if (!nebResult) return;
        nebResult.replaceChildren();
        nebResult.appendChild(createText("h3", "neb-result-title", data.title || "Study session"));
        nebResult.appendChild(createText("p", "neb-result-notice", data.notice || ""));
        if (Array.isArray(data.questions)) {
            const form = createText("form", "neb-question-form");
            data.questions.forEach((question, index) => {
                const card = createText("article", "neb-question-card");
                card.appendChild(createText("span", "neb-question-number", "QUESTION " + (index + 1)));
                card.appendChild(createText("h4", "", question.question));
                if (Array.isArray(question.options)) {
                    question.options.forEach((option, optionIndex) => {
                        const label = createText("label", "neb-option");
                        const radio = document.createElement("input");
                        radio.type = "radio";
                        radio.name = "neb-question-" + index;
                        radio.value = String(optionIndex);
                        radio.required = true;
                        label.append(radio, createText("span", "", option));
                        card.appendChild(label);
                    });
                } else {
                    card.appendChild(createText("p", "neb-model-answer", question.answer));
                    if (question.explanation) card.appendChild(createText("p", "neb-explanation", question.explanation));
                }
                form.appendChild(card);
            });
            if (data.mode === "mcq") {
                const submit = createText("button", "primary-button", "Check my answers");
                submit.type = "submit";
                form.appendChild(submit);
                form.addEventListener("submit", event => {
                    event.preventDefault();
                    let score = 0;
                    data.questions.forEach((question, index) => {
                        const selected = form.querySelector('input[name="neb-question-' + index + '"]:checked');
                        const card = form.children[index];
                        card.querySelectorAll(".neb-option").forEach((option, optionIndex) => {
                            option.classList.toggle("is-correct", optionIndex === question.answer);
                            option.classList.toggle("is-selected-wrong", selected && Number(selected.value) === optionIndex && optionIndex !== question.answer);
                        });
                        if (selected && Number(selected.value) === question.answer) score += 1;
                        card.appendChild(createText("p", "neb-explanation", "Answer: " + question.options[question.answer] + (question.explanation ? " — " + question.explanation : "")));
                    });
                    form.querySelectorAll("input").forEach(input => { input.disabled = true; });
                    submit.disabled = true;
                    submit.textContent = "Score: " + score + " / " + data.questions.length;
                    const scorePanel = createText("div", "neb-score", "You scored " + score + " out of " + data.questions.length + ".");
                    form.prepend(scorePanel);
                });
            }
            nebResult.appendChild(form);
        } else {
            const output = createText("div", "neb-text-output", typeof data.content === "string" ? data.content : JSON.stringify(data.content, null, 2));
            nebResult.appendChild(output);
        }
        const savedMessage = data.storage === "cloud"
            ? "Saved to your StudyMate library."
            : (data.storage === "local"
                ? "Saved temporarily for this session. It may disappear after a server restart because cloud storage is unavailable."
                : "Generated for this session; saving is unavailable.");
        const saved = createText("p", "neb-saved-status", savedMessage);
        nebResult.appendChild(saved);
    };

    nebForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (nebGenerate) {
            nebGenerate.disabled = true;
            nebGenerate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing your study session…';
        }
        if (nebResult) nebResult.replaceChildren(createText("p", "neb-loading", "StudyMate is preparing your material. This may take a little while…"));
        try {
            const payload = Object.fromEntries(new FormData(nebForm).entries());
            const response = await fetch("/api/neb/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || "Could not generate this study session.");
            renderNebResource(data);
            loadSavedResources();
            loadProgress();
        } catch (error) {
            if (nebResult) nebResult.replaceChildren(createText("p", "neb-error", error.message || "Something went wrong. Please try again."));
        } finally {
            if (nebGenerate) {
                nebGenerate.disabled = false;
                nebGenerate.innerHTML = 'Generate study material <i class="fa-solid fa-arrow-right"></i>';
            }
        }
    });

    // Persistent study history (chats, summaries, flashcards, notes and practice).
    const resourceList = document.getElementById("saved-resource-list");
    const historyFilter = document.getElementById("history-filter");
    let savedResources = [];

    const loadSavedResources = async () => {
        if (!resourceList) return;
        try {
            const response = await fetch("/api/resources");
            if (!response.ok) throw new Error("Study history could not be loaded.");
            const data = await response.json();
            savedResources = Array.isArray(data.resources) ? data.resources : [];
            renderSavedResources();
        } catch (error) {
            resourceList.replaceChildren(createText("p", "neb-error", error.message));
        }
    };

    const renderSavedResources = () => {
        if (!resourceList) return;
        const selectedType = historyFilter?.value || "all";
        const resources = savedResources.filter(resource => {
            if (selectedType === "all") return true;
            if (selectedType === "neb") return String(resource.resource_type || "").startsWith("neb");
            return resource.resource_type === selectedType;
        });
        resourceList.replaceChildren();
        if (!resources.length) {
            resourceList.appendChild(createText("p", "activity-empty", "Nothing here yet. Your generated study material and AI chats will appear here."));
            return;
        }
        resources.forEach(resource => {
            const card = createText("article", "saved-resource-card");
            const heading = createText("div", "saved-resource-heading");
            const info = createText("div", "saved-resource-info");
            const type = String(resource.resource_type || "study resource").replaceAll("_", " ");
            info.appendChild(createText("span", "saved-resource-type", type));
            info.appendChild(createText("strong", "", resource.title || "Saved study resource"));
            info.appendChild(createText("time", "", resource.created_at ? new Date(resource.created_at).toLocaleString() : ""));
            const actions = createText("div", "saved-resource-actions");
            const openButton = createText("button", "secondary-button", "Open");
            openButton.type = "button";
            const deleteButton = createText("button", "text-danger-button", "Delete");
            deleteButton.type = "button";
            actions.append(openButton, deleteButton);
            heading.append(info, actions);
            const preview = createText("pre", "saved-resource-preview");
            preview.hidden = true;
            const content = resource.content;
            if (content && typeof content === "object" && !Array.isArray(content) && content.question && content.answer) {
                preview.textContent = "You asked:\n" + content.question + "\n\nStudyMate answered:\n" + content.answer;
            } else if (typeof content === "string") {
                preview.textContent = content;
            } else {
                preview.textContent = JSON.stringify(content, null, 2);
            }
            openButton.addEventListener("click", () => {
                preview.hidden = !preview.hidden;
                openButton.textContent = preview.hidden ? "Open" : "Close";
            });
            deleteButton.addEventListener("click", async () => {
                if (!window.confirm("Delete this saved history item?")) return;
                deleteButton.disabled = true;
                try {
                    const result = await fetch("/api/resources/" + encodeURIComponent(resource.id), { method: "DELETE" });
                    const body = await result.json();
                    if (!result.ok || !body.success) throw new Error(body.message || "Could not delete this item.");
                    savedResources = savedResources.filter(item => item.id !== resource.id);
                    renderSavedResources();
                } catch (error) {
                    window.alert(error.message);
                    deleteButton.disabled = false;
                }
            });
            card.append(heading, preview);
            resourceList.appendChild(card);
        });
    };
    historyFilter?.addEventListener("change", renderSavedResources);
    document.getElementById("refresh-resources")?.addEventListener("click", loadSavedResources);
    loadSavedResources();

    // Progress summary refreshes after new resources are generated.
    const loadProgress = async () => {
        const sync = document.getElementById("progress-sync");
        try {
            const response = await fetch("/api/dashboard-summary");
            if (!response.ok) throw new Error("Progress unavailable");
            const data = await response.json();
            const fields = {
                uploads: "progress-uploads",
                questions: "progress-questions",
                quizzes: "progress-quizzes",
                flashcards: "progress-flashcards",
                neb_resources: "progress-neb"
            };
            Object.entries(fields).forEach(([key, id]) => {
                const node = document.getElementById(id);
                if (node) node.textContent = Number(data[key] || 0).toLocaleString();
            });
            const focusMinutes = document.getElementById("progress-focus-minutes");
            const focusSessions = document.getElementById("progress-focus-sessions");
            if (focusMinutes) focusMinutes.textContent = Number(data.focus_minutes || 0).toLocaleString();
            if (focusSessions) focusSessions.textContent = Number(data.focus_sessions || 0).toLocaleString();
            if (sync) sync.textContent = data.synced ? "Cloud history synced" : "Temporary session storage";
        } catch (error) {
            if (sync) sync.textContent = "Progress temporarily unavailable";
        }
    };
    loadProgress();

    // Clear all data owned by this anonymous browser session.
    document.getElementById("delete-my-data")?.addEventListener("click", async event => {
        if (!window.confirm("Permanently delete this browser session's StudyMate data? This cannot be undone.")) return;
        const button = event.currentTarget;
        const status = document.getElementById("privacy-status");
        button.disabled = true;
        if (status) status.textContent = "Deleting your data…";
        try {
            const response = await fetch("/api/account/delete-data", { method: "POST" });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || "Data deletion failed.");
            if (status) status.textContent = data.message;
            window.setTimeout(() => window.location.reload(), 900);
        } catch (error) {
            if (status) status.textContent = error.message;
            button.disabled = false;
        }
    });


    // Honest service readiness indicator; never exposes configuration secrets.
    fetch("/api/status")
        .then(response => response.ok ? response.json() : Promise.reject(new Error("Status unavailable")))
        .then(status => {
            const label = document.getElementById("system-status-label");
            const indicator = document.getElementById("system-status-indicator");
            if (!label || !indicator) return;
            const ready = Boolean(status.ai_ready);
            label.textContent = ready ? (status.cloud_storage_ready ? "AI & cloud storage ready" : "AI ready · temporary storage") : "AI setup required";
            indicator.classList.toggle("status-warning", !ready || !status.cloud_storage_ready);
            indicator.title = status.cloud_storage_ready ? "Private cloud storage configured" : "Cloud persistence is not configured in this environment";
        })
        .catch(() => {
            const label = document.getElementById("system-status-label");
            if (label) label.textContent = "Service status unavailable";
        });

    document.getElementById("open-feedback")?.addEventListener("click", () => {
        const panel = document.getElementById("site-feedback");
        if (panel) {
            panel.open = true;
            panel.scrollIntoView({ behavior: "smooth", block: "end" });
            document.getElementById("site-feedback-type")?.focus();
        }
    });

});
