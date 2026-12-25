"""Vercel serverless entrypoint for the StudyMate Flask application."""

import os
import sys

# The repository root contains Studymate.py and the templates/static folders.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from Studymate import app  # noqa: E402

# Vercel discovers the Flask WSGI application as the app variable.
