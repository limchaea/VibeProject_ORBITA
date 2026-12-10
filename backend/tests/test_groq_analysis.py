import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import requests
from fastapi import HTTPException

from backend import groq_analysis as ai


class GroqAnalysisTests(unittest.TestCase):
    def test_redacts_member_contact_details(self):
        clean = ai._redact('sample@example.com 010-1234-5678 서울특별시 강남구 테헤란로 1')
        self.assertNotIn('sample@example.com', clean)
        self.assertNotIn('010-1234-5678', clean)
        self.assertNotIn('서울특별시 강남구', clean)

    @patch.dict(os.environ, {'GROQ_API_KEY': ''})
    @patch('backend.groq_analysis._user_records', return_value=({'data': {}}, {'roles': []}, []))
    @patch('backend.groq_analysis._owner', return_value='member-1')
    def test_missing_key_returns_setup_message(self, _owner, _records):
        request = SimpleNamespace(headers={'authorization': 'Bearer token'})
        body = {'recordId': 3, 'fingerprint': 'a' * 64, 'job': {'title': 'Designer'}}
        with self.assertRaises(HTTPException) as error:
            ai.analyze_job(3, body, request)
        self.assertEqual(error.exception.status_code, 503)
        self.assertIn('GROQ_API_KEY', error.exception.detail)

    @patch('backend.groq_analysis.time.sleep')
    @patch('backend.groq_analysis.requests.post')
    def test_transient_errors_make_at_most_three_attempts(self, post, sleep):
        post.return_value = SimpleNamespace(status_code=503)
        response = ai._groq_chat('test-only-key', 'openai/gpt-oss-120b', 'small prompt')
        self.assertEqual(response.status_code, 503)
        self.assertEqual(post.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    @patch('backend.groq_analysis.requests.post')
    def test_rate_limit_is_not_retried(self, post):
        post.return_value = SimpleNamespace(status_code=429)
        response = ai._groq_chat('test-only-key', 'openai/gpt-oss-120b', 'small prompt')
        self.assertEqual(response.status_code, 429)
        self.assertEqual(post.call_count, 1)

    @patch.dict(os.environ, {'GROQ_API_KEY': 'test-only-key', 'GROQ_MODEL': 'openai/gpt-oss-20b'})
    @patch('backend.groq_analysis._throttle')
    @patch('backend.groq_analysis._user_records', return_value=({'data': {}}, {'roles': ['Designer']}, []))
    @patch('backend.groq_analysis._owner', return_value='member-2')
    @patch('backend.groq_analysis._groq_chat')
    def test_one_structured_response_keeps_existing_contract(self, chat, _owner, _records, _throttle):
        analysis = ai.Analysis(summary='근거를 확인했습니다.').model_dump()
        response = requests.Response()
        response.status_code = 200
        response._content = json.dumps({'choices': [{'message': {'content': json.dumps(analysis, ensure_ascii=False)}}],
                                        'usage': {'prompt_tokens': 21, 'completion_tokens': 30}}).encode()
        chat.return_value = response
        request = SimpleNamespace(headers={'authorization': 'Bearer token'})
        body = {'recordId': 4, 'fingerprint': 'b' * 64, 'job': {'title': 'Designer'}}
        result = ai.analyze_job(4, body, request)
        self.assertEqual(result['model'], 'openai/gpt-oss-20b')
        self.assertEqual(result['inputTokens'], 21)
        self.assertEqual(result['outputTokens'], 30)
        self.assertIn('relatedExperiences', result['analysis'])
        chat.assert_called_once()


if __name__ == '__main__':
    unittest.main()
