import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import requests

import main


class CareerTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(main, "EMBEDDING_BACKEND", "hf"))
        self.profile = main.HybridAnalysisRequest(
            user_skills=["React"], user_interests=["Frontend"],
            careers=[{
                "id": 1, "career": "Frontend Developer",
                "skills": [{"name": "react", "importance": 3}, {"name": "css", "importance": 1}],
            }],
        )

    def test_keyword_boundaries(self):
        self.assertEqual(
            main.match_skills("JavaScript, PostgreSQL, C++, Node.js, REST\nAPI",
                              ["java", "javascript", "sql", "postgresql", "c++", "node.js", "rest api"]),
            ["javascript", "postgresql", "c++", "node.js", "rest api"],
        )

    def test_versioned_skills_keep_whole_name_boundaries(self):
        vocabulary = ["html", "css", "java", "javascript"]
        self.assertEqual(
            main.match_skills("HTML5, CSS3, JavaScript, HTML, css3", vocabulary),
            ["html", "css", "javascript"],
        )
        self.assertEqual(main.match_skills("XHTML5, CSS30, HTML5tools", vocabulary), [])

    def test_manual_aliases_do_not_duplicate_skills(self):
        self.profile.user_skills = ["React", " CSS3 ", "css", "CSS3"]
        with patch.object(main, "HF_TOKEN", ""):
            role = main.analyze_career(self.profile)["recommendations"][0]
        self.assertEqual(role["exactScore"], 100)
        self.assertEqual(role["matchedSkills"], ["react", "css"])
        self.assertEqual(role["skillGaps"], [])

    def test_hybrid_scoring(self):
        with patch.object(main, "HF_TOKEN", "test"), patch.object(main.requests, "post") as post:
            post.return_value.json.return_value = [[1, 0], [0, 1]]
            role = main.analyze_career(self.profile)["recommendations"][0]
        self.assertEqual(role["scoringMode"], "hybrid")
        self.assertEqual(role["exactScore"], 75)
        self.assertEqual(role["semanticScore"], 0)
        self.assertEqual(role["matchScore"], 50)  # 0.6 * 75 + 0.4 * 0 + 5

    def test_timeout_and_malformed_embeddings(self):
        with patch.object(main, "HF_TOKEN", "test"), patch.object(main.requests, "post") as post:
            for failure in (requests.Timeout(), None):
                post.side_effect = failure
                post.return_value.json.return_value = [[1, 0]]
                role = main.analyze_career(self.profile)["recommendations"][0]
                self.assertEqual(role["scoringMode"], "skills_only")
                self.assertIsNone(role["semanticScore"])
                self.assertEqual(role["matchScore"], 80)

    def test_local_model_without_token_and_no_hosted_calls(self):
        fake = Mock()
        fake.TextEmbedding.return_value.embed.side_effect = [
            iter([[1, 0], [1, 0]]), iter([[1, 0], [0, 1]]),
        ]
        with patch.object(main, "EMBEDDING_BACKEND", "local"), patch.object(main, "HF_TOKEN", ""), \
                patch.object(main, "_local_model", None), patch.dict("sys.modules", {"fastembed": fake}), \
                patch.object(main.requests, "post") as post:
            role = main.analyze_career(self.profile)["recommendations"][0]
            self.assertEqual(role["scoringMode"], "hybrid")
            self.assertEqual(role["semanticScore"], 100)
            self.assertEqual(role["matchScore"], 90)
            main.HF_TOKEN = "unused"
            self.assertEqual(main.get_embeddings(["a", "b"]).shape, (2, 2))
            fake.TextEmbedding.assert_called_once_with(model_name="sentence-transformers/all-MiniLM-L6-v2")
            post.assert_not_called()

    def test_local_failure_does_not_use_hosted_inference(self):
        with patch.object(main, "EMBEDDING_BACKEND", "local"), patch.object(main, "HF_TOKEN", "unused"), \
                patch.object(main, "local_embeddings", side_effect=RuntimeError), \
                patch.object(main.requests, "post") as post:
            role = main.analyze_career(self.profile)["recommendations"][0]
            self.assertEqual(role["scoringMode"], "skills_only")
            self.assertIsNone(role["semanticScore"])
            post.assert_not_called()

    def test_local_resume_without_token(self):
        page = SimpleNamespace(extract_text=lambda: "Built a user interface")
        with patch.object(main, "EMBEDDING_BACKEND", "local"), patch.object(main, "HF_TOKEN", ""), \
                patch.object(main.pdfplumber, "open") as pdf, \
                patch.object(main, "local_embeddings", return_value=[[1, 0]]):
            pdf.return_value.__enter__.return_value.pages = [page]
            file = SimpleNamespace(filename="sample.pdf", file=main.io.BytesIO(b"%PDF-"))
            result = main.parse_resume(file, '["react"]')
            self.assertEqual(result["extraction_mode"], "hybrid")
            self.assertEqual(result["extracted_skills"], ["react"])

    def test_no_token(self):
        with patch.object(main, "HF_TOKEN", ""), patch.object(main.requests, "post") as post:
            role = main.analyze_career(self.profile)["recommendations"][0]
        post.assert_not_called()
        self.assertEqual(role["scoringMode"], "skills_only")
        self.assertIsNone(role["semanticScore"])


if __name__ == "__main__":
    unittest.main()
