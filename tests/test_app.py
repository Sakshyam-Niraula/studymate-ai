import io
import json
import os
import tempfile
import unittest
import uuid
from unittest.mock import patch

import fitz

import Studymate as study_app


class StudyMateAppTests(unittest.TestCase):  # includes async tutor response coverage
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_upload_folder = study_app.UPLOAD_FOLDER
        study_app.UPLOAD_FOLDER = self.temp_dir.name
        study_app.app.config.update(TESTING=True)
        self.client = study_app.app.test_client()

        with self.client.session_transaction() as session:
            session["user_id"] = str(uuid.uuid4())

    def tearDown(self):
        study_app.UPLOAD_FOLDER = self.original_upload_folder
        self.temp_dir.cleanup()

    @staticmethod
    def make_pdf():
        document = fitz.open()
        page = document.new_page()
        page.insert_text((72, 72), "Photosynthesis converts light energy into chemical energy.")
        content = document.tobytes()
        document.close()
        return content

    def test_dashboard_loads(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"StudyMate", response.data)
        self.assertIn(b"Session limits", response.data)

    def test_pdf_upload_and_tutor_question(self):
        response = self.client.post(
            "/upload",
            data={"pdf": (io.BytesIO(self.make_pdf()), "biology.pdf")},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Study material uploaded", response.data)

        with patch.object(study_app, "ask_gemini", return_value="Photosynthesis stores energy in chemical bonds."):
            response = self.client.post("/ask", data={"question": "What is photosynthesis?"})

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Photosynthesis stores energy", response.data)

        with self.client.session_transaction() as session:
            self.assertEqual(session.get("chat_questions"), 1)

    def test_persisted_material_loads_when_temporary_file_is_missing(self):
        with patch.object(
            study_app,
            "load_persisted_study_text",
            return_value="Restored study material from Supabase.",
        ):
            material = study_app.get_study_material()

        self.assertEqual(material, "Restored study material from Supabase.")

    def test_ajax_tutor_returns_json_without_full_page_reload(self):
        with patch.object(study_app, "get_study_material", return_value="An electron carries a negative charge."), patch.object(
            study_app, "get_relevant_study_text", return_value="An electron carries a negative charge."
        ), patch.object(study_app, "ask_gemini", return_value="An electron has a negative charge of -1.6 × 10⁻¹⁹ C."):
            response = self.client.post(
                "/ask",
                data={"question": "What charge does an electron carry?"},
                headers={"X-Requested-With": "XMLHttpRequest"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/json")
        payload = response.get_json()
        self.assertTrue(payload["success"])
        self.assertIn("negative charge", payload["answer"])

    def test_failed_ai_request_does_not_consume_chat_limit(self):
        with patch.object(study_app, "get_study_material", return_value="Sample study material."), patch.object(
            study_app,
            "ask_gemini",
            return_value="StudyMate couldn't complete that AI request. Please try again.",
        ):
            response = self.client.post("/ask", data={"question": "Explain this"})

        self.assertEqual(response.status_code, 200)
        with self.client.session_transaction() as session:
            self.assertEqual(session.get("chat_questions", 0), 0)

    def test_chat_beta_limit_is_preserved(self):
        with self.client.session_transaction() as session:
            session["chat_questions"] = study_app.MAX_CHAT_QUESTIONS

        response = self.client.post("/ask", data={"question": "Explain this"})
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Student Beta limit", response.data)

    def test_quiz_generation_and_submission(self):
        questions = [
            {
                "question": f"Photosynthesis practice question {index + 1}: what does it convert?",
                "options": [
                    "Light energy into chemical energy",
                    "Chemical energy into sound",
                    "Water into oxygen only",
                    "Heat into matter",
                ],
                "answer": 0,
                "explanation": "The material states that photosynthesis converts light energy into chemical energy.",
            }
            for index in range(5)
        ]

        with patch.object(study_app, "get_study_material", return_value="Photosynthesis converts light energy into chemical energy."), patch.object(
            study_app, "ask_gemini", return_value=json.dumps(questions)
        ):
            response = self.client.post(
                "/quiz",
                data={"num_questions": "5", "difficulty": "medium"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Your generated quiz", response.data)

        with self.client.session_transaction() as session:
            self.assertEqual(session.get("quiz_generations"), 1)

        response = self.client.post("/submit_quiz", data={"question_0": "0"})
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Your quiz result", response.data)
        with self.client.session_transaction() as session:
            user_id = session["user_id"]
        self.assertFalse(os.path.exists(os.path.join(self.temp_dir.name, user_id, "quiz.json")))

    def test_admin_metrics_rejects_invalid_token(self):
        with patch.dict(os.environ, {"STUDYMATE_ADMIN_TOKEN": "test-admin-token"}):
            response = self.client.get(
                "/api/admin/metrics",
                headers={"Authorization": "Bearer wrong-token"},
            )
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.get_json()["success"])

    def test_admin_page_is_noindex_shell(self):
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"noindex,nofollow", response.data)
        self.assertIn(b"Workspace analytics", response.data)

    def test_dashboard_summary_api_returns_student_metrics(self):
        expected = {
            "uploads": 2,
            "questions": 7,
            "quizzes": 1,
            "flashcards": 3,
            "notes": 1,
            "summaries": 1,
            "recent": [],
            "synced": True,
        }
        with patch.object(study_app, "get_dashboard_summary", return_value=expected):
            response = self.client.get("/api/dashboard-summary")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["questions"], 7)
        self.assertTrue(response.get_json()["synced"])

    def test_pomodoro_session_endpoint_accepts_valid_focus_session(self):
        response = self.client.post(
            "/api/focus-sessions",
            json={"session_type": "focus", "duration_minutes": 25},
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["success"])

    def test_pomodoro_session_endpoint_rejects_invalid_values(self):
        invalid_payloads = [
            {"session_type": "unknown", "duration_minutes": 25},
            {"session_type": "focus", "duration_minutes": 0},
            {"session_type": "focus", "duration_minutes": 121},
        ]
        for payload in invalid_payloads:
            response = self.client.post("/api/focus-sessions", json=payload)
            self.assertEqual(response.status_code, 400)

    def test_dashboard_includes_pomodoro_workspace(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"pomodoro-app", response.data)
        self.assertIn(b"Focus minutes today", response.data)

    def test_local_activity_fallback_populates_progress_dashboard(self):
        with self.client:
            self.client.get("/")
            with patch.object(study_app, "supabase_configured", return_value=False):
                study_app.record_activity("tutor_question")
                study_app.record_activity("neb_resource_generated", {"grade": "11"})
                summary = study_app.get_dashboard_summary()
        self.assertEqual(summary["questions"], 1)
        self.assertEqual(summary["neb_resources"], 1)
        self.assertFalse(summary["synced"])

    def test_local_focus_fallback_is_saved_and_counted(self):
        with self.client:
            with patch.object(study_app, "supabase_configured", return_value=False):
                response = self.client.post(
                    "/api/focus-sessions",
                    json={"session_type": "focus", "duration_minutes": 25},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.get_json()["storage"], "local")
                summary = study_app.get_dashboard_summary()
        self.assertEqual(summary["focus_sessions"], 1)
        self.assertEqual(summary["focus_minutes"], 25)

    def test_neb_generation_rejects_invalid_grade(self):
        response = self.client.post(
            "/api/neb/generate",
            json={"grade": "10", "stream": "science", "subject": "Physics", "topic": "Motion"},
        )
        self.assertEqual(response.status_code, 400)

    def test_neb_generation_creates_and_saves_valid_mcqs(self):
        questions = [
            {
                "question": f"Which statement about motion is correct? Question {index + 1}",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "answer": 0,
                "explanation": "The first option is correct for this test.",
            }
            for index in range(5)
        ]
        with patch.object(study_app, "ask_gemini", return_value=json.dumps(questions)), patch.object(
            study_app, "save_study_resource", return_value={"id": str(uuid.uuid4()), "storage": "cloud"}
        ), patch.object(study_app, "record_activity") as activity:
            response = self.client.post(
                "/api/neb/generate",
                json={
                    "grade": "11",
                    "stream": "science",
                    "subject": "Physics",
                    "topic": "Laws of Motion",
                    "mode": "mcq",
                    "count": 5,
                },
            )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload["success"])
        self.assertEqual(len(payload["questions"]), 5)
        self.assertTrue(payload["saved"])
        activity.assert_called_once()

        with self.client.session_transaction() as session:
            self.assertEqual(session.get("neb_generations"), 1)

    def test_neb_generation_respects_session_limit(self):
        with self.client.session_transaction() as session:
            session["neb_generations"] = study_app.MAX_NEB_GENERATIONS
        with patch.object(study_app, "ask_gemini") as generate:
            response = self.client.post(
                "/api/neb/generate",
                json={
                    "grade": "12",
                    "stream": "management",
                    "subject": "Accountancy",
                    "topic": "Final Accounts",
                    "mode": "lesson",
                },
            )
        self.assertEqual(response.status_code, 429)
        generate.assert_not_called()

    def test_saved_resource_api_is_user_scoped(self):
        resource_id = str(uuid.uuid4())
        with patch.object(study_app, "get_saved_study_resources", return_value=[{"id": resource_id, "title": "My notes"}]):
            response = self.client.get("/api/resources")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["resources"][0]["id"], resource_id)

        with patch.object(study_app, "delete_study_resource", return_value=True):
            response = self.client.delete(f"/api/resources/{resource_id}")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["success"])

    def test_resource_api_rejects_invalid_resource_id(self):
        response = self.client.delete("/api/resources/not-a-uuid")
        self.assertEqual(response.status_code, 400)

    def test_successful_chat_is_saved_to_history(self):
        with patch.object(study_app, "get_study_material", return_value="Photosynthesis converts light energy into chemical energy."), patch.object(
            study_app, "ask_gemini", return_value="It converts light energy into chemical energy."
        ), patch.object(study_app, "save_study_resource", return_value={"id": str(uuid.uuid4()), "storage": "local"}) as save:
            response = self.client.post("/ask", data={"question": "Explain photosynthesis"})
        self.assertEqual(response.status_code, 200)
        save.assert_called_once_with(
            "chat",
            "Explain photosynthesis",
            {"question": "Explain photosynthesis", "answer": "It converts light energy into chemical energy."},
            {"source": "ai_tutor"},
        )

    def test_delete_my_data_removes_local_workspace(self):
        with self.client.session_transaction() as session:
            user_id = session["user_id"]
        folder = os.path.join(self.temp_dir.name, user_id)
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, "private.txt"), "w", encoding="utf-8") as file:
            file.write("private study material")
        with patch.object(study_app, "supabase_configured", return_value=False):
            response = self.client.post("/api/account/delete-data")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["success"])
        self.assertFalse(os.path.exists(folder))

    def test_feedback_endpoint(self):
        response = self.client.post(
            "/feedback",
            json={"feedback_type": "helpful", "details": ""},
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["success"])

    def test_rejects_fake_pdf_content(self):
        response = self.client.post(
            "/upload",
            data={"pdf": (io.BytesIO(b"not really a PDF"), "notes.pdf")},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"does not appear to be a valid PDF", response.data)

    def test_rejects_non_pdf_upload(self):
        response = self.client.post(
            "/upload",
            data={"pdf": (io.BytesIO(b"not a PDF"), "notes.txt")},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Only PDF files are allowed", response.data)


    def test_study_tools_require_uploaded_material(self):
        for tool in ("summary", "notes", "flashcards"):
            response = self.client.post(f"/study-tools/{tool}")
            self.assertEqual(response.status_code, 400)
            self.assertIn(b"Upload a PDF first", response.data)

    def test_summary_and_notes_tools(self):
        with patch.object(study_app, "get_study_material", return_value="Cell theory explains that all living organisms are made of cells."), patch.object(
            study_app, "ask_gemini", return_value="## Cell theory\\nAll living organisms are made of cells."
        ):
            for tool in ("summary", "notes"):
                response = self.client.post(f"/study-tools/{tool}")
                self.assertEqual(response.status_code, 200)
                self.assertIn(b"All living organisms", response.data)

    def test_flashcards_tool_parses_cards(self):
        raw = '[{"front":"What is a cell?","back":"The basic unit of life."}]'
        with patch.object(study_app, "get_study_material", return_value="Cells are the basic units of life."), patch.object(
            study_app, "ask_gemini", return_value=raw
        ):
            response = self.client.post("/study-tools/flashcards")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"What is a cell?", response.data)
        self.assertIn(b"The basic unit of life.", response.data)

    def test_relevant_document_retrieval_limits_context(self):
        material = ("Photosynthesis converts light energy into chemical energy.\\n\\n" + "Unrelated material.\\n\\n") * 500
        with patch.object(study_app, "get_study_material", return_value=material):
            relevant = study_app.get_relevant_study_text("Explain photosynthesis", max_chars=1200)
        self.assertLessEqual(len(relevant), 1200)
        self.assertIn("Photosynthesis", relevant)


if __name__ == "__main__":
    unittest.main()
